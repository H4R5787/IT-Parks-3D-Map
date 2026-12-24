import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  History,
  LayoutDashboard,
  MapPin,
  RotateCcw,
  Route,
  Search,
  Send,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { getCityLivingCost, JOB_BOARD, SKILL_LABELS } from '../data/careerData';
import { REAL_IT_PARKS } from '../data/osmParks';
import type { CareerGameState, CareerTab, SkillKey } from '../types/career';
import {
  acceptOfferAndStartNotice,
  advanceMonth,
  applyToJob,
  calculateSalaryBreakdown,
  completeInterviewRound,
  computeResumeScore,
  createInitialCareerState,
  declineOffer,
  formatExperience,
  formatInr,
  formatLpa,
  formatParkLocation,
  formatSignedPct,
  formatSimMonth,
  getEstimatedJobHike,
  getMonthlyExpenses,
  getNoticePenaltyNote,
  loadCareerState,
  negotiateOffer,
  performWorkSprint,
  respondToRetentionCounter,
  ROUND_SEQUENCE,
  saveCareerState,
  studySkill,
  triggerAnnualAppraisal,
  withdrawApplication,
} from '../utils/careerGame';
import { CareerInterviewsPanel } from './career/CareerInterviewsPanel';
import { CareerOffersPanel } from './career/CareerOffersPanel';
import { CareerResumePanel } from './career/CareerResumePanel';
import { SwitchJourneyMap } from './career/SwitchJourneyMap';
import type { JourneyEndpoints } from '../utils/switchJourney';

interface CareerSwitchGameProps {
  onViewParkOnMap: (parkId: string) => void;
}

export const CareerSwitchGame: React.FC<CareerSwitchGameProps> = ({ onViewParkOnMap }) => {
  const [state, setState] = useState<CareerGameState>(() => loadCareerState());
  const [activeTab, setActiveTab] = useState<CareerTab>('overview');
  const [toast, setToast] = useState<{ kind: 'info' | 'success' | 'warn'; text: string } | null>(
    null
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeJourney, setActiveJourney] = useState<JourneyEndpoints | null>(null);

  // Job board filters
  const [jobSearch, setJobSearch] = useState('');
  const [jobCity, setJobCity] = useState('All');
  const [jobMode, setJobMode] = useState('All');
  const [jobSort, setJobSort] = useState<'hike' | 'ctc' | 'easy'>('easy');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveCareerState(state);
  }, [state]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const { profile } = state;

  const currentPark = useMemo(
    () => REAL_IT_PARKS.find((p) => p.id === profile.currentParkId) ?? REAL_IT_PARKS[0],
    [profile.currentParkId]
  );

  const salary = useMemo(
    () =>
      calculateSalaryBreakdown(
        profile.currentFixedLpa,
        profile.currentVariablePct,
        profile.currentEsopLpa
      ),
    [profile.currentFixedLpa, profile.currentVariablePct, profile.currentEsopLpa]
  );

  const expenses = useMemo(
    () => getMonthlyExpenses(profile.currentCity, profile.currentWorkMode),
    [profile.currentCity, profile.currentWorkMode]
  );

  const monthlyNetSavings = salary.monthlyInHandInr - expenses.totalInr;
  const resumeScore = useMemo(() => computeResumeScore(profile), [profile]);

  const activeInterviewsCount = state.applications.filter((a) =>
    ROUND_SEQUENCE.includes(a.stage as (typeof ROUND_SEQUENCE)[number])
  ).length;
  const activeOffersCount = state.offers.filter((o) => o.status === 'Active').length;

  const jobCities = useMemo(
    () => Array.from(new Set(JOB_BOARD.map((j) => j.city))).sort((a, b) => a.localeCompare(b)),
    []
  );

  const filteredJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    const list = JOB_BOARD.filter((job) => {
      if (jobCity !== 'All' && job.city !== jobCity) return false;
      if (jobMode !== 'All' && job.workMode !== jobMode) return false;
      if (!q) return true;
      return `${job.company} ${job.title} ${job.parkShortName} ${job.city} ${job.role} ${job.companyCategory}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      if (jobSort === 'ctc') return b.fixedLpaMax - a.fixedLpaMax;
      if (jobSort === 'easy') {
        const rank = { Moderate: 0, Competitive: 1, 'Bar-Raiser': 2 };
        return rank[a.difficulty] - rank[b.difficulty];
      }
      return getEstimatedJobHike(profile, b).maxHikePct - getEstimatedJobHike(profile, a).maxHikePct;
    });
  }, [jobSearch, jobCity, jobMode, jobSort, profile]);

  const notify = (kind: 'info' | 'success' | 'warn', text: string) => setToast({ kind, text });

  const buildJourney = (opts: {
    fromCompany: string;
    fromParkId: string;
    fromCity: string;
    fromFixedLpa?: number;
    toCompany: string;
    toParkId: string;
    toCity: string;
    toFixedLpa?: number;
    hikePct?: number;
  }): JourneyEndpoints | null => {
    const fromPark = REAL_IT_PARKS.find((p) => p.id === opts.fromParkId);
    const toPark = REAL_IT_PARKS.find((p) => p.id === opts.toParkId);
    if (!fromPark || !toPark) return null;
    return {
      fromCompany: opts.fromCompany,
      fromParkId: fromPark.id,
      fromParkName: fromPark.shortName,
      fromCity: opts.fromCity,
      fromLngLat: [fromPark.lng, fromPark.lat],
      toCompany: opts.toCompany,
      toParkId: toPark.id,
      toParkName: toPark.shortName,
      toCity: opts.toCity,
      toLngLat: [toPark.lng, toPark.lat],
      fromFixedLpa: opts.fromFixedLpa,
      toFixedLpa: opts.toFixedLpa,
      hikePct: opts.hikePct,
    };
  };

  const handleAdvanceMonth = () => {
    const prevSwitches = state.totalSwitches;
    const prevCompany = state.profile.currentCompany;
    const prevParkId = state.profile.currentParkId;
    const prevCity = state.profile.currentCity;
    const prevFixed = state.profile.currentFixedLpa;
    const next = advanceMonth(state);
    setState(next);
    if (next.totalSwitches > prevSwitches) {
      const latestHist = next.history[0];
      const journey = buildJourney({
        fromCompany: prevCompany,
        fromParkId: prevParkId,
        fromCity: prevCity,
        fromFixedLpa: prevFixed,
        toCompany: next.profile.currentCompany,
        toParkId: next.profile.currentParkId,
        toCity: next.profile.currentCity,
        toFixedLpa: next.profile.currentFixedLpa,
        hikePct: latestHist?.hikePctFromPrev ?? undefined,
      });
      notify(
        'success',
        `Joined ${next.profile.currentCompany} at ${next.profile.currentCity}! New paycheck & office unlocked.`
      );
      setActiveTab('history');
      if (journey) setActiveJourney(journey);
    } else {
      notify(
        'info',
        `${formatSimMonth(next.currentMonthIndex)} salary credited (${
          monthlyNetSavings >= 0 ? '+' : ''
        }${formatInr(monthlyNetSavings)} net saved). Energy recharged!`
      );
    }
  };

  const handleWorkSprint = () => {
    const res = performWorkSprint(state);
    setState(res.nextState);
    notify(res.ok ? 'success' : 'warn', res.message);
  };

  const handleAppraisal = () => {
    const res = triggerAnnualAppraisal(state);
    setState(res.nextState);
    notify(res.ok ? 'success' : 'warn', res.message);
  };

  const handleStudySkill = (skill: SkillKey) => {
    const res = studySkill(state, skill);
    setState(res.nextState);
    notify(res.ok ? 'success' : 'warn', res.message);
  };

  const handleApply = (jobId: string) => {
    const res = applyToJob(state, jobId);
    setState(res.nextState);
    if (!res.ok) {
      notify('warn', res.message);
      return;
    }
    const shortlisted = res.nextState.applications[0]?.stage === 'hr_screen';
    notify(shortlisted ? 'success' : 'warn', res.message);
  };

  const handleReset = () => {
    const fresh = createInitialCareerState();
    setState(fresh);
    setConfirmReset(false);
    setActiveTab('overview');
    notify('info', 'Started a fresh software engineering career at TCS, ITPL Whitefield.');
  };

  // Career History CTC chart geometry (simple, crisp inline SVG)
  const historyChrono = useMemo(() => [...state.history].reverse(), [state.history]);
  const maxChartLpa = Math.max(
    12,
    ...historyChrono.map((h) => Math.max(h.startingFixedLpa, h.endingFixedLpa))
  );

  const tabs: Array<{ id: CareerTab; label: string; badge?: number; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview & Work', icon: <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'resume', label: 'Resume & Skills', icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'jobs', label: 'Job Board', icon: <Briefcase className="h-3.5 w-3.5" aria-hidden="true" /> },
    {
      id: 'applications',
      label: 'Interviews',
      badge: activeInterviewsCount || undefined,
      icon: <Send className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'offers',
      label: 'Offers',
      badge: activeOffersCount || undefined,
      icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    { id: 'history', label: 'Career History', icon: <History className="h-3.5 w-3.5" aria-hidden="true" /> },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50">
      {/* Compact Sticky Simulation Status Strip */}
      <div className="shrink-0 border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Current Role & Office */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-sky-400 font-mono-tabular text-xs font-bold">
                {profile.currentRole.replace(/[^A-Z0-9]/g, '').slice(0, 3)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h1 className="truncate text-sm font-bold tracking-tight text-slate-950 sm:text-[15px]">
                    {profile.currentRole} @ {profile.currentCompany}
                  </h1>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span
                    className={`text-[11.5px] font-medium whitespace-nowrap ${
                      profile.noticeStatus === 'Serving Notice'
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {profile.noticeStatus === 'Serving Notice' && state.activeNotice
                      ? `Serving notice (${state.activeNotice.daysRemaining}d left)`
                      : profile.noticePeriodDays === 0
                      ? 'Immediate joiner'
                      : `${profile.noticePeriodDays}d notice`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onViewParkOnMap(profile.currentParkId)}
                  className="mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-sky-700 hover:underline"
                >
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {formatParkLocation(currentPark.shortName, profile.currentCity)}
                  </span>
                </button>
              </div>
            </div>

            {/* Key Live KPIs + Advance Month */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <div className="hidden sm:block">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Fixed CTC
                </div>
                <div className="font-mono-tabular text-sm font-bold text-slate-950">
                  {formatLpa(profile.currentFixedLpa)}
                </div>
              </div>
              <div className="hidden md:block">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  In-Hand / mo
                </div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900">
                  {formatInr(salary.monthlyInHandInr)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Savings
                </div>
                <div className="font-mono-tabular text-sm font-bold text-emerald-700">
                  {formatInr(profile.bankBalanceInr)}
                </div>
              </div>
              <div className="hidden xl:block">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Energy
                </div>
                <div className="flex items-center gap-1 font-mono-tabular text-sm font-bold text-sky-700">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.energy}/100
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAdvanceMonth}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <CalendarClock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Advance 1 Month</span>
                  <span className="hidden font-mono-tabular text-[11px] font-normal text-slate-300 sm:inline">
                    ({formatSimMonth(state.currentMonthIndex)})
                  </span>
                </button>

                {confirmReset ? (
                  <div className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px]">
                    <span className="font-medium text-rose-800">Reset?</span>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="cursor-pointer rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="cursor-pointer rounded bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    aria-label="Reset career simulation"
                    title="Start a new career"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div
            role="tablist"
            aria-label="Career Switch sections"
            className="mt-3 -mb-3 flex gap-5 overflow-x-auto border-t border-slate-100 pt-1 text-xs font-medium text-slate-500"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap pb-2.5 pt-1.5 transition-colors ${
                    isActive
                      ? 'font-semibold text-slate-950'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-600 px-1 font-mono-tabular text-[10px] font-bold text-white">
                      {tab.badge}
                    </span>
                  ) : null}
                  {isActive && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-600"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Stage */}
      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto studio-scroll">
        <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
          {/* Feedback Toast Banner */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : toast.kind === 'warn'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-sky-200 bg-sky-50 text-sky-900'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="cursor-pointer text-xs font-semibold opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Active Notice Period Banner */}
          {state.activeNotice && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50/90 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <Clock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  Serving Notice Period: {state.activeNotice.fromCompany} →{' '}
                  {state.activeNotice.toCompany} ({state.activeNotice.toCity})
                </div>
                <p className="text-xs text-amber-900">
                  <span className="font-mono-tabular font-semibold">
                    {state.activeNotice.daysRemaining} days
                  </span>{' '}
                  remaining · Knowledge Transfer (KT):{' '}
                  <span className="font-mono-tabular font-semibold">
                    {state.activeNotice.ktProgress}%
                  </span>
                  {state.activeNotice.retentionOffer && !state.activeNotice.retentionOffer.resolved
                    ? ' · Counter-offer waiting in Offers tab!'
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {state.activeNotice.retentionOffer && !state.activeNotice.retentionOffer.resolved && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('offers')}
                    className="h-8 cursor-pointer rounded-lg border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    View Counter-Offer
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAdvanceMonth}
                  className="h-8 cursor-pointer rounded-lg bg-amber-900 px-3 text-xs font-semibold text-white hover:bg-amber-950"
                >
                  Advance Notice (+30d)
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW & WORK */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Top 4 KPI summary cards (mobile-friendly complement to sticky bar) */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Current Fixed CTC</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-950">
                    {formatLpa(profile.currentFixedLpa)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    +{profile.currentVariablePct}% variable · {formatExperience(profile.totalExperienceMonths)} exp
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Monthly Take-Home</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-950">
                    {formatInr(salary.monthlyInHandInr)}
                  </div>
                  <div className="mt-1 font-mono-tabular text-[11px] text-slate-500">
                    Saves {monthlyNetSavings >= 0 ? '+' : ''}
                    {formatInr(monthlyNetSavings)}/mo
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Resume Strength</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-sky-700">
                    {resumeScore}/100
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {profile.projects.length} projects · {profile.primaryStack.length} stack tags
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Career Switches</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700">
                    {state.totalSwitches}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {state.totalInterviewsTaken} {state.totalInterviewsTaken === 1 ? 'round' : 'rounds'} ·{' '}
                    {state.totalOffersReceived} {state.totalOffersReceived === 1 ? 'offer' : 'offers'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left: Paycheck Waterfall + Daily Work Actions */}
                <div className="space-y-5 lg:col-span-7">
                  {/* Monthly Paycheck Waterfall */}
                  <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-sky-600" aria-hidden="true" />
                        <h2 className="text-sm font-bold text-slate-950">
                          Monthly Paycheck Breakdown
                        </h2>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        New Tax Regime (FY25–26)
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 text-xs">
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-600">Monthly Gross (Fixed / 12)</span>
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          {formatInr(salary.monthlyGrossInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-600">Income Tax (TDS / month)</span>
                        <span className="font-mono-tabular text-rose-600">
                          −{formatInr(salary.monthlyTaxInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-600">Employee Provident Fund (PF)</span>
                        <span className="font-mono-tabular text-rose-600">
                          −{formatInr(salary.monthlyPfInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 font-semibold">
                        <span className="text-slate-900">In-Hand Salary Credited</span>
                        <span className="font-mono-tabular text-slate-950">
                          {formatInr(salary.monthlyInHandInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-600">
                          {profile.currentCity} Rent ({profile.currentWorkMode})
                        </span>
                        <span className="font-mono-tabular text-slate-700">
                          −{formatInr(expenses.rentInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-600">Food, Commute &amp; Utilities</span>
                        <span className="font-mono-tabular text-slate-700">
                          −{formatInr(expenses.livingInr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-emerald-50/70 px-4 py-3 font-bold">
                        <span className="text-emerald-900">Net Monthly Savings</span>
                        <span className="font-mono-tabular text-sm text-emerald-800">
                          {monthlyNetSavings >= 0 ? '+' : ''}
                          {formatInr(monthlyNetSavings)}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* Work & Growth Actions */}
                  <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-slate-950">
                          What do you want to do this month?
                        </h2>
                        <p className="text-[11.5px] text-slate-500">
                          Balance daily sprint work, upskilling, and sending applications.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11.5px] font-semibold text-sky-700">
                        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                        {profile.energy}/100 energy
                      </span>
                    </div>

                    {/* Appraisal Meter */}
                    <div className="space-y-1.5 rounded-lg border border-slate-200/80 bg-slate-50/60 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          Internal Appraisal Readiness
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {profile.appraisalPoints}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className="h-full rounded-full bg-slate-900 transition-all duration-300"
                          style={{ width: `${profile.appraisalPoints}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Typical internal hike: 9–14% vs switching: 30–70%</span>
                        {profile.appraisalPoints >= 100 && !state.activeNotice && (
                          <button
                            type="button"
                            onClick={handleAppraisal}
                            className="cursor-pointer font-semibold text-emerald-700 hover:underline"
                          >
                            Claim Appraisal →
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleWorkSprint}
                        disabled={profile.energy < 25}
                        className="flex cursor-pointer flex-col items-start gap-1 rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-sky-400 hover:bg-sky-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            {state.activeNotice ? 'Complete KT Handover' : 'Ship Work Sprint'}
                          </span>
                          <span className="font-mono-tabular text-[10.5px] font-semibold text-slate-500">
                            −25 energy
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {state.activeNotice
                            ? 'KT progress +35% for clean relieving letter.'
                            : 'Appraisal +22%, Backend/Frontend +2, Comm +1.'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStudySkill('dsa')}
                        disabled={profile.energy < 20}
                        className="flex cursor-pointer flex-col items-start gap-1 rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-sky-400 hover:bg-sky-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Practice DSA / LeetCode
                          </span>
                          <span className="font-mono-tabular text-[10.5px] font-semibold text-slate-500">
                            −20 energy
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Current: {profile.skills.dsa}/100 · Boosts OA &amp; Tech R1 odds.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStudySkill('systemDesign')}
                        disabled={profile.energy < 20}
                        className="flex cursor-pointer flex-col items-start gap-1 rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-sky-400 hover:bg-sky-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Study System Design
                          </span>
                          <span className="font-mono-tabular text-[10.5px] font-semibold text-slate-500">
                            −20 energy
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Current: {profile.skills.systemDesign}/100 · Crucial for Senior roles.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('jobs')}
                        className="flex cursor-pointer flex-col items-start gap-1 rounded-lg border border-slate-900 bg-slate-900 p-3.5 text-left text-white transition-colors hover:bg-slate-800"
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-bold">Browse Job Board &amp; Switch</span>
                          <ArrowRight className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        </div>
                        <span className="text-[11px] text-slate-300">
                          {JOB_BOARD.length} roles across verified Indian IT parks.
                        </span>
                      </button>
                    </div>
                  </section>
                </div>

                {/* Right: Current Office Card + Activity Log */}
                <div className="space-y-5 lg:col-span-5">
                  <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
                    <div className="border-b border-slate-200/80 bg-slate-950 p-4 text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-sky-400">
                          Current Office Campus
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-300">
                          {profile.monthsAtCurrentCompany} mo tenure
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-bold">{currentPark.shortName}</h3>
                      <p className="text-xs text-slate-300">
                        {profile.currentCompany} · {currentPark.area}, {currentPark.city}
                      </p>
                    </div>
                    <div className="space-y-3 p-4 text-xs">
                      <p className="leading-relaxed text-slate-600">{currentPark.address}</p>
                      <button
                        type="button"
                        onClick={() => onViewParkOnMap(currentPark.id)}
                        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
                      >
                        <Building2 className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                        Explore My Office in 3D Map
                      </button>
                    </div>
                  </section>

                  <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3">
                    <h2 className="text-sm font-bold text-slate-950">Recent Activity</h2>
                    <div className="divide-y divide-slate-100">
                      {state.eventLog.slice(0, 7).map((evt) => (
                        <div key={evt.id} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {evt.title}
                            </span>
                            <span className="shrink-0 font-mono-tabular text-[10.5px] text-slate-400">
                              {formatSimMonth(evt.month)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">
                            {evt.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESUME & SKILLS */}
          {activeTab === 'resume' && (
            <CareerResumePanel
              profile={profile}
              onUpdateProfile={(patch) =>
                setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
              }
              onStudySkill={handleStudySkill}
            />
          )}

          {/* TAB 3: JOB BOARD */}
          {activeTab === 'jobs' && (
            <div className="space-y-4">
              {/* Filter bar */}
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white p-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    placeholder="Search Flipkart, Microsoft, Pune, React..."
                    aria-label="Search open jobs"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={jobCity}
                  onChange={(e) => setJobCity(e.target.value)}
                  aria-label="Filter jobs by city"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                >
                  <option value="All">All Cities ({jobCities.length})</option>
                  {jobCities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={jobMode}
                  onChange={(e) => setJobMode(e.target.value)}
                  aria-label="Filter jobs by work mode"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                >
                  <option value="All">Any Mode</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="WFO">WFO</option>
                  <option value="Remote">Remote</option>
                </select>
                <select
                  value={jobSort}
                  onChange={(e) => setJobSort(e.target.value as 'hike' | 'ctc' | 'easy')}
                  aria-label="Sort jobs"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                >
                  <option value="hike">Sort: Highest Hike %</option>
                  <option value="ctc">Sort: Highest Fixed CTC</option>
                  <option value="easy">Sort: Easiest to Crack</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11.5px] text-slate-500">
                <span>
                  Showing <strong className="font-mono-tabular text-slate-900">{filteredJobs.length}</strong>{' '}
                  openings anchored to real IT parks · Applying costs{' '}
                  <strong className="font-mono-tabular text-slate-900">15</strong> energy
                </span>
                <span>
                  Your Resume Score:{' '}
                  <strong className="font-mono-tabular text-sky-700">{resumeScore}/100</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredJobs.map((job) => {
                  const hike = getEstimatedJobHike(profile, job);
                  const noticeNote = getNoticePenaltyNote(profile, job);
                  const cityCost = getCityLivingCost(job.city);
                  const rentDelta = cityCost.monthlyRentInr - expenses.rentInr;
                  const existingApp = state.applications.find(
                    (a) =>
                      a.jobId === job.id &&
                      a.stage !== 'withdrawn' &&
                      (a.stage !== 'rejected' ||
                        (a.cooldownUntilMonth ?? 0) > state.currentMonthIndex)
                  );
                  const isCurrentEmployer =
                    profile.currentCompany === job.company &&
                    profile.currentParkId === job.parkId;

                  const diffTone =
                    job.difficulty === 'Bar-Raiser'
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : job.difficulty === 'Competitive'
                      ? 'bg-amber-50 text-amber-800 ring-amber-200'
                      : 'bg-emerald-50 text-emerald-700 ring-emerald-200';

                  return (
                    <article
                      key={job.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 transition-colors hover:border-slate-300"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="text-[14.5px] font-bold tracking-tight text-slate-950">
                                {job.company}
                              </h3>
                              <span className="text-[11px] font-medium text-slate-500">
                                · {job.companyCategory}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-semibold text-slate-700">
                              {job.title}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${diffTone}`}
                          >
                            {job.difficulty}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-600">
                          <button
                            type="button"
                            onClick={() => onViewParkOnMap(job.parkId)}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-sky-700 hover:underline"
                          >
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {formatParkLocation(job.parkShortName, job.city)}
                          </button>
                          <span>{job.workMode}</span>
                          <span className="font-mono-tabular">
                            {formatExperience(job.minExperienceMonths)}+ exp
                          </span>
                        </div>

                        {/* Compensation & Hike Box */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Fixed CTC Band
                            </div>
                            <div className="font-mono-tabular text-xs font-bold text-slate-950">
                              {formatLpa(job.fixedLpaMin)} – {formatLpa(job.fixedLpaMax)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Est. Hike
                            </div>
                            <div className="font-mono-tabular text-xs font-bold text-emerald-700">
                              {formatSignedPct(hike.minHikePct)} to {formatSignedPct(hike.maxHikePct)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          <span>
                            Skills: {job.requiredSkills.map((s) => SKILL_LABELS[s].split(' ')[0]).join(', ')}
                          </span>
                          {job.esopPerYearLpa > 0 && (
                            <span className="font-mono-tabular text-slate-700">
                              +{formatLpa(job.esopPerYearLpa)}/yr ESOP
                            </span>
                          )}
                          {job.city !== profile.currentCity && (
                            <span className="font-mono-tabular">
                              Rent {rentDelta > 0 ? `+${formatInr(rentDelta)}` : formatInr(rentDelta)}/mo
                            </span>
                          )}
                        </div>

                        {noticeNote && (
                          <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                            {noticeNote}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        {!isCurrentEmployer ? (
                          <button
                            type="button"
                            onClick={() => {
                              const j = buildJourney({
                                fromCompany: profile.currentCompany,
                                fromParkId: profile.currentParkId,
                                fromCity: profile.currentCity,
                                fromFixedLpa: profile.currentFixedLpa,
                                toCompany: job.company,
                                toParkId: job.parkId,
                                toCity: job.city,
                                toFixedLpa: hike.midFixedLpa,
                                hikePct: Math.round(((hike.midFixedLpa - profile.currentFixedLpa) / profile.currentFixedLpa) * 1000) / 10,
                              });
                              if (j) setActiveJourney(j);
                            }}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 text-[11px] font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                          >
                            <Route className="h-3 w-3" aria-hidden="true" />
                            Preview Move
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 truncate">
                            {job.highlights[0]}
                          </span>
                        )}

                        {isCurrentEmployer ? (
                          <span className="shrink-0 rounded-md bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-500">
                            Current Office
                          </span>
                        ) : existingApp ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('applications')}
                            className="shrink-0 cursor-pointer rounded-md bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-100"
                          >
                            {existingApp.stage === 'rejected'
                              ? 'Cooldown Active'
                              : existingApp.stage === 'offer_released'
                              ? 'Offer Released'
                              : 'In Pipeline →'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={profile.energy < 15}
                            onClick={() => handleApply(job.id)}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            Send Resume
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: APPLICATIONS & INTERVIEWS */}
          {activeTab === 'applications' && (
            <CareerInterviewsPanel
              applications={state.applications}
              profile={profile}
              currentMonthIndex={state.currentMonthIndex}
              onSubmitRound={(appId, answers) => {
                const res = completeInterviewRound(state, appId, answers);
                setState(res.nextState);
                notify(
                  res.offerReleased ? 'success' : res.passed ? 'success' : 'warn',
                  res.offerReleased
                    ? `Offer Letter released by ${res.offerReleased.company}!`
                    : res.passed
                    ? `Round cleared (${res.score}/100)! Next round unlocked.`
                    : `Round not cleared (${res.score}/100).`
                );
                return {
                  passed: res.passed,
                  score: res.score,
                  feedback: res.feedback,
                  offerReleased: Boolean(res.offerReleased),
                };
              }}
              onWithdraw={(appId) => {
                setState((prev) => withdrawApplication(prev, appId));
                notify('info', 'Withdrew application.');
              }}
              onViewParkOnMap={onViewParkOnMap}
              onGoToOffers={() => setActiveTab('offers')}
              onGoToJobs={() => setActiveTab('jobs')}
            />
          )}

          {/* TAB 5: OFFERS */}
          {activeTab === 'offers' && (
            <CareerOffersPanel
              offers={state.offers}
              activeNotice={state.activeNotice}
              profile={profile}
              currentMonthIndex={state.currentMonthIndex}
              onNegotiate={(offerId, rf, rb) => {
                const res = negotiateOffer(state, offerId, rf, rb);
                setState(res.nextState);
                notify(res.accepted ? 'success' : 'warn', res.message);
              }}
              onAcceptOffer={(offerId, useBuyout) => {
                const prevSwitches = state.totalSwitches;
                const prevCompany = state.profile.currentCompany;
                const prevParkId = state.profile.currentParkId;
                const prevCity = state.profile.currentCity;
                const prevFixed = state.profile.currentFixedLpa;
                const res = acceptOfferAndStartNotice(state, offerId, useBuyout);
                setState(res.nextState);
                notify(res.ok ? 'success' : 'warn', res.message);
                if (res.ok && res.nextState.totalSwitches > prevSwitches) {
                  const j = buildJourney({
                    fromCompany: prevCompany,
                    fromParkId: prevParkId,
                    fromCity: prevCity,
                    fromFixedLpa: prevFixed,
                    toCompany: res.nextState.profile.currentCompany,
                    toParkId: res.nextState.profile.currentParkId,
                    toCity: res.nextState.profile.currentCity,
                    toFixedLpa: res.nextState.profile.currentFixedLpa,
                    hikePct: res.nextState.history[0]?.hikePctFromPrev ?? undefined,
                  });
                  if (j) setActiveJourney(j);
                }
              }}
              onDeclineOffer={(offerId) => {
                setState((prev) => declineOffer(prev, offerId));
                notify('info', 'Offer declined.');
              }}
              onRespondRetention={(stay) => {
                setState((prev) => respondToRetentionCounter(prev, stay));
                notify(
                  'info',
                  stay
                    ? 'Accepted retention counter-offer and withdrew resignation!'
                    : 'Declined counter-offer. Continuing exit to your new company.'
                );
              }}
              onViewParkOnMap={onViewParkOnMap}
              onPreviewJourney={(offer) => {
                const j = buildJourney({
                  fromCompany: profile.currentCompany,
                  fromParkId: profile.currentParkId,
                  fromCity: profile.currentCity,
                  fromFixedLpa: profile.currentFixedLpa,
                  toCompany: offer.company,
                  toParkId: offer.parkId,
                  toCity: offer.city,
                  toFixedLpa: offer.offeredFixedLpa,
                  hikePct: offer.hikeFixedPct,
                });
                if (j) setActiveJourney(j);
              }}
              onGoToJobs={() => setActiveTab('jobs')}
            />
          )}

          {/* TAB 6: CAREER HISTORY & CTC PROGRESSION */}
          {activeTab === 'history' && (
            <div className="space-y-5">
              {/* Summary Row */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Current Fixed CTC</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-950">
                    {formatLpa(profile.currentFixedLpa)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Cumulative Growth</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700">
                    {formatSignedPct(
                      historyChrono.length > 0
                        ? ((profile.currentFixedLpa - historyChrono[0].startingFixedLpa) /
                            historyChrono[0].startingFixedLpa) *
                            100
                        : 0
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Total Switches</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-950">
                    {state.totalSwitches}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Total Bank Savings</div>
                  <div className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700">
                    {formatInr(profile.bankBalanceInr)}
                  </div>
                </div>
              </div>

              {/* Clean Fixed CTC Progression Chart */}
              <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-slate-950">Fixed CTC Progression</h2>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {historyChrono.length} {historyChrono.length === 1 ? 'milestone' : 'milestones'}
                  </span>
                </div>

                <div className="flex items-end gap-4 overflow-x-auto pb-2 pt-4">
                  {historyChrono.map((entry, idx) => {
                    const barPct = Math.max(14, Math.round((entry.startingFixedLpa / maxChartLpa) * 100));
                    return (
                      <div key={entry.id} className="flex min-w-[110px] flex-1 flex-col items-center gap-2">
                        <div className="font-mono-tabular text-xs font-bold text-slate-900">
                          {formatLpa(entry.startingFixedLpa)}
                        </div>
                        <div className="flex h-36 w-full max-w-[72px] items-end rounded-lg bg-slate-100 p-1">
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              idx === historyChrono.length - 1 ? 'bg-emerald-600' : 'bg-sky-600'
                            }`}
                            style={{ height: `${barPct}%` }}
                          />
                        </div>
                        <div className="text-center">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {entry.company}
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {entry.role} · {formatSimMonth(entry.startMonth)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Career Timeline Ledger */}
              <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/70 px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-sky-600" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-slate-950">Career Timeline</h2>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {state.history.map((entry, idx) => {
                    const prevEntry = state.history[idx + 1];
                    const canReplay = entry.eventType === 'Job Switch' && Boolean(prevEntry);
                    return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-950">{entry.company}</span>
                          <span className="text-xs font-medium text-slate-600">· {entry.role}</span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                            {entry.eventType}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-slate-500">
                          <button
                            type="button"
                            onClick={() => onViewParkOnMap(entry.parkId)}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-sky-700 hover:underline"
                          >
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {formatParkLocation(entry.parkShortName, entry.city)}
                          </button>
                          <span className="font-mono-tabular">
                            {formatSimMonth(entry.startMonth)} –{' '}
                            {entry.endMonth !== null ? formatSimMonth(entry.endMonth) : 'Present'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {canReplay && prevEntry && (
                          <button
                            type="button"
                            onClick={() => {
                              const j = buildJourney({
                                fromCompany: prevEntry.company,
                                fromParkId: prevEntry.parkId,
                                fromCity: prevEntry.city,
                                fromFixedLpa: prevEntry.endingFixedLpa,
                                toCompany: entry.company,
                                toParkId: entry.parkId,
                                toCity: entry.city,
                                toFixedLpa: entry.startingFixedLpa,
                                hikePct: entry.hikePctFromPrev ?? undefined,
                              });
                              if (j) setActiveJourney(j);
                            }}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            <Route className="h-3.5 w-3.5" aria-hidden="true" />
                            Watch Journey
                          </button>
                        )}
                        <div className="text-right font-mono-tabular">
                          <div className="text-sm font-bold text-slate-950">
                            {formatLpa(entry.startingFixedLpa)}
                          </div>
                          {entry.hikePctFromPrev !== null ? (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              {formatSignedPct(entry.hikePctFromPrev)} hike
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-400">Starting CTC</div>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {activeJourney && (
        <SwitchJourneyMap
          journey={activeJourney}
          onClose={() => setActiveJourney(null)}
          onExploreNewPark={(parkId) => {
            setActiveJourney(null);
            onViewParkOnMap(parkId);
          }}
        />
      )}
    </div>
  );
};
