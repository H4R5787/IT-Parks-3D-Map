import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  MessageSquareCode,
  XCircle,
} from 'lucide-react';
import { INTERVIEW_QUESTION_BANK, INTERVIEW_STAGE_META, SKILL_LABELS } from '../../data/careerData';
import type { ActiveRoundStageId, ApplicationRecord, EngineerProfile } from '../../types/career';
import { formatSimMonth, ROUND_SEQUENCE } from '../../utils/careerGame';

interface CareerInterviewsPanelProps {
  applications: ApplicationRecord[];
  profile: EngineerProfile;
  currentMonthIndex: number;
  onSubmitRound: (appId: string, answers: Record<string, string>) => {
    passed: boolean;
    score: number;
    feedback: string;
    offerReleased: boolean;
  };
  onWithdraw: (appId: string) => void;
  onViewParkOnMap: (parkId: string) => void;
  onGoToOffers: () => void;
  onGoToJobs: () => void;
}

const PIPELINE_STEPS: Array<{ id: string; label: string }> = [
  { id: 'resume_sent', label: 'Resume' },
  { id: 'hr_screen', label: 'HR Screen' },
  { id: 'oa_coding', label: 'Coding OA' },
  { id: 'tech_r1', label: 'Tech R1' },
  { id: 'tech_r2_system', label: 'System Design' },
  { id: 'hr_final', label: 'HM & HR' },
  { id: 'offer_released', label: 'Offer' },
];

function getStepState(
  app: ApplicationRecord,
  stepId: string
): 'done' | 'active' | 'failed' | 'upcoming' {
  if (stepId === 'resume_sent') {
    return app.rounds.length === 0 && app.stage === 'rejected' ? 'failed' : 'done';
  }
  if (stepId === 'offer_released') {
    return app.stage === 'offer_released' ? 'done' : 'upcoming';
  }
  const attempted = app.rounds.find((r) => r.stage === stepId);
  if (attempted) {
    return attempted.passed ? 'done' : 'failed';
  }
  if (app.stage === stepId) return 'active';
  return 'upcoming';
}

export const CareerInterviewsPanel: React.FC<CareerInterviewsPanelProps> = ({
  applications,
  profile,
  currentMonthIndex,
  onSubmitRound,
  onWithdraw,
  onViewParkOnMap,
  onGoToOffers,
  onGoToJobs,
}) => {
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [roundResult, setRoundResult] = useState<{
    appId: string;
    passed: boolean;
    score: number;
    feedback: string;
    offerReleased: boolean;
  } | null>(null);

  const activeApp = useMemo(() => {
    if (selectedAppId) {
      return applications.find((a) => a.id === selectedAppId) ?? null;
    }
    return (
      applications.find((a) => ROUND_SEQUENCE.includes(a.stage as ActiveRoundStageId)) ??
      applications[0] ??
      null
    );
  }, [applications, selectedAppId]);

  const activeStageMeta =
    activeApp && ROUND_SEQUENCE.includes(activeApp.stage as ActiveRoundStageId)
      ? INTERVIEW_STAGE_META[activeApp.stage as ActiveRoundStageId]
      : null;

  const activeQuestions = useMemo(() => {
    if (!activeApp || !activeStageMeta) return [];
    return activeApp.activeQuestionIds
      .map((id) => INTERVIEW_QUESTION_BANK.find((q) => q.id === id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
  }, [activeApp, activeStageMeta]);

  const allAnswered =
    activeQuestions.length > 0 && activeQuestions.every((q) => Boolean(answers[q.id]));

  const handleSelectApp = (appId: string) => {
    setSelectedAppId(appId);
    setAnswers({});
    setRoundResult(null);
  };

  const handleSubmit = () => {
    if (!activeApp || !allAnswered) return;
    const res = onSubmitRound(activeApp.id, answers);
    setRoundResult({ appId: activeApp.id, ...res });
    setAnswers({});
  };

  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <MessageSquareCode className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">No active applications yet</h3>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          Send your resume to a company in the Job Board to start the real-life hiring loop: ATS
          screening, HR call, coding OA, technical rounds, system design, and offer letter.
        </p>
        <button
          type="button"
          onClick={onGoToJobs}
          className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          Browse Job Board
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left list of applications */}
      <div className="lg:col-span-4 space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pipeline ({applications.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
          {applications.map((app) => {
            const isSelected = activeApp?.id === app.id;
            const isActiveRound = ROUND_SEQUENCE.includes(app.stage as ActiveRoundStageId);
            const stageLabel =
              app.stage === 'offer_released'
                ? 'Offer Released'
                : app.stage === 'rejected'
                ? 'Not Selected'
                : app.stage === 'withdrawn'
                ? 'Withdrawn'
                : isActiveRound
                ? INTERVIEW_STAGE_META[app.stage as ActiveRoundStageId].shortLabel
                : 'Resume Sent';

            const statusColor =
              app.stage === 'offer_released'
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : app.stage === 'rejected'
                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                : app.stage === 'withdrawn'
                ? 'bg-slate-100 text-slate-600 ring-slate-200'
                : 'bg-sky-50 text-sky-700 ring-sky-200';

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => handleSelectApp(app.id)}
                className={`flex w-full cursor-pointer items-start justify-between gap-2 p-3.5 text-left transition-colors ${
                  isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-slate-900">
                    {app.company}
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-slate-600">{app.title}</div>
                  <div className="mt-1 flex items-center gap-2 text-[10.5px] text-slate-400">
                    <span>{app.city}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Applied {formatSimMonth(app.appliedMonth)}</span>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${statusColor}`}
                >
                  {stageLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Interview Stage / Room */}
      <div className="lg:col-span-8 space-y-4">
        {activeApp && (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold tracking-tight text-slate-950">
                    {activeApp.company}
                  </h3>
                  <span className="text-xs font-medium text-slate-500">· {activeApp.role}</span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-slate-700">{activeApp.title}</p>
                <button
                  type="button"
                  onClick={() => onViewParkOnMap(activeApp.parkId)}
                  className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-sky-700 hover:text-sky-800 hover:underline"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {activeApp.parkShortName}, {activeApp.city} — View campus in 3D
                </button>
              </div>
              <div className="flex items-center gap-2">
                {activeApp.stage === 'offer_released' && (
                  <button
                    type="button"
                    onClick={onGoToOffers}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Open Offer Letter
                  </button>
                )}
                {ROUND_SEQUENCE.includes(activeApp.stage as ActiveRoundStageId) && (
                  <button
                    type="button"
                    onClick={() => onWithdraw(activeApp.id)}
                    className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  >
                    Withdraw
                  </button>
                )}
              </div>
            </div>

            {/* Pipeline Stepper */}
            <div className="overflow-x-auto border-b border-slate-200/80 px-4 py-3 sm:px-5">
              <ol className="flex min-w-[520px] items-center justify-between gap-1">
                {PIPELINE_STEPS.map((step, idx) => {
                  const st = getStepState(activeApp, step.id);
                  return (
                    <li key={step.id} className="flex flex-1 items-center gap-1.5">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[10.5px] font-bold transition-colors ${
                            st === 'done'
                              ? 'bg-emerald-600 text-white'
                              : st === 'active'
                              ? 'bg-sky-600 text-white ring-4 ring-sky-100'
                              : st === 'failed'
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {st === 'done' ? '✓' : st === 'failed' ? '×' : idx + 1}
                        </span>
                        <span
                          className={`whitespace-nowrap text-[10.5px] font-medium ${
                            st === 'active'
                              ? 'text-sky-700 font-semibold'
                              : st === 'done'
                              ? 'text-slate-800'
                              : st === 'failed'
                              ? 'text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                      {idx < PIPELINE_STEPS.length - 1 && (
                        <div
                          className={`mb-4 h-px flex-1 ${
                            st === 'done' ? 'bg-emerald-400' : 'bg-slate-200'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Feedback Banner from previous round submit */}
            {roundResult && roundResult.appId === activeApp.id && (
              <div
                className={`border-b px-4 py-3 text-xs sm:px-5 ${
                  roundResult.passed
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/80 text-rose-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {roundResult.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                    )}
                    <span>
                      {roundResult.offerReleased
                        ? `Final panel cleared (${roundResult.score}/100) — Offer Letter released!`
                        : roundResult.passed
                        ? `Round cleared (${roundResult.score}/100) — Next round unlocked!`
                        : `Round not cleared (${roundResult.score}/100)`}
                    </span>
                  </div>
                  {roundResult.offerReleased && (
                    <button
                      type="button"
                      onClick={onGoToOffers}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-emerald-800 underline"
                    >
                      View Offer Letter
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11.5px] opacity-90">{roundResult.feedback}</p>
              </div>
            )}

            {/* ATS Screening Summary */}
            <div className="border-b border-slate-100 bg-slate-50/40 px-4 py-2.5 text-[11.5px] text-slate-600 sm:px-5">
              <span className="font-semibold text-slate-800">ATS Screening: </span>
              {activeApp.screeningNote}
              <span className="ml-2 font-mono-tabular text-slate-400">
                (Resume Score: {activeApp.resumeScoreAtApply}/100)
              </span>
            </div>

            {/* Active Interactive Interview Room */}
            {activeStageMeta && activeQuestions.length > 0 ? (
              <div className="space-y-5 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                      Live Interview Round
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-slate-950">
                      {activeStageMeta.label}
                    </h4>
                  </div>
                  <div className="flex items-center gap-3 text-[11.5px] text-slate-500">
                    <span>{activeStageMeta.interviewer}</span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeStageMeta.duration}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  {activeQuestions.map((q, qIdx) => {
                    const skillLevel = profile.skills[q.skillTag];
                    return (
                      <fieldset
                        key={q.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/40 p-4"
                      >
                        <legend className="sr-only">{q.prompt}</legend>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono-tabular font-semibold text-slate-500">
                            Question {qIdx + 1} of {activeQuestions.length}
                          </span>
                          <span className="font-mono-tabular text-slate-500">
                            {SKILL_LABELS[q.skillTag]} · Your level:{' '}
                            <strong className="text-slate-800">{skillLevel}/100</strong>
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13.5px] font-semibold text-slate-900">
                          {q.prompt}
                        </p>
                        {q.context && (
                          <p className="mt-0.5 text-[11.5px] text-slate-500">{q.context}</p>
                        )}
                        <div className="mt-3 space-y-2">
                          {q.options.map((opt) => {
                            const selected = answers[q.id] === opt.id;
                            return (
                              <label
                                key={opt.id}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors ${
                                  selected
                                    ? 'border-sky-600 bg-sky-50/70 text-slate-950'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${activeApp.id}-${q.id}`}
                                  value={opt.id}
                                  checked={selected}
                                  onChange={() =>
                                    setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                                  }
                                  className="mt-0.5 h-3.5 w-3.5 accent-sky-600"
                                />
                                <span className="leading-relaxed">{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11.5px] text-slate-500">
                    Pass bar:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      {activeStageMeta.passThreshold}/100
                    </span>{' '}
                    (78% answer quality + 22% skill preparation)
                  </p>
                  <button
                    type="button"
                    disabled={!allAnswered}
                    onClick={handleSubmit}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
                      allAnswered
                        ? 'cursor-pointer bg-slate-900 text-white hover:bg-slate-800'
                        : 'cursor-not-allowed bg-slate-200 text-slate-400'
                    }`}
                  >
                    Submit {activeStageMeta.shortLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-5 space-y-3">
                {activeApp.stage === 'offer_released' && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-sm font-bold text-emerald-900">
                      Congratulations! Official Offer Letter released by {activeApp.company}.
                    </p>
                    <p className="mt-1 text-xs text-emerald-800">
                      Review your fixed CTC, variable, ESOPs, exact hike %, monthly in-hand, and
                      salary negotiation options in the Offers tab.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToOffers}
                      className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Review &amp; Negotiate Offer
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {activeApp.stage === 'rejected' && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
                    <p className="text-xs font-semibold text-rose-900">Application Closed</p>
                    <p className="mt-1 text-xs text-rose-800">
                      {activeApp.cooldownUntilMonth &&
                      activeApp.cooldownUntilMonth > currentMonthIndex
                        ? `You can re-apply after cooldown in ${formatSimMonth(activeApp.cooldownUntilMonth)}. Upskill and improve your resume in the meantime.`
                        : 'Cooldown ended — you can re-apply from the Job Board whenever ready.'}
                    </p>
                  </div>
                )}

                {activeApp.rounds.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Completed Round History
                    </h4>
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {activeApp.rounds.map((r, i) => (
                        <div key={`${r.stage}-${i}`} className="p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {INTERVIEW_STAGE_META[r.stage].label}
                            </span>
                            <span
                              className={`font-mono-tabular font-semibold ${
                                r.passed ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {r.score}/100 · {r.passed ? 'Passed' : 'Failed'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] text-slate-600">{r.feedback}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
