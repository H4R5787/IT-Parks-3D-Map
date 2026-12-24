import React, { useState } from 'react';
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { SKILL_LABELS, STACK_OPTIONS } from '../../data/careerData';
import type { EngineerProfile, NoticePeriodDays, SkillKey } from '../../types/career';
import { computeResumeScore, formatExperience } from '../../utils/careerGame';

interface CareerResumePanelProps {
  profile: EngineerProfile;
  onUpdateProfile: (patch: Partial<EngineerProfile>) => void;
  onStudySkill: (skill: SkillKey) => void;
}

export const CareerResumePanel: React.FC<CareerResumePanelProps> = ({
  profile,
  onUpdateProfile,
  onStudySkill,
}) => {
  const [projTitle, setProjTitle] = useState('');
  const [projStack, setProjStack] = useState('');
  const [projImpact, setProjImpact] = useState('');

  const resumeScore = computeResumeScore(profile);
  const scoreTone =
    resumeScore >= 80
      ? 'text-emerald-700'
      : resumeScore >= 60
      ? 'text-sky-700'
      : 'text-amber-700';
  const barTone =
    resumeScore >= 80
      ? 'bg-emerald-500'
      : resumeScore >= 60
      ? 'bg-sky-600'
      : 'bg-amber-500';

  const handleToggleStack = (item: string) => {
    const exists = profile.primaryStack.includes(item);
    const next = exists
      ? profile.primaryStack.filter((s) => s !== item)
      : [...profile.primaryStack, item];
    onUpdateProfile({ primaryStack: next });
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim() || !projImpact.trim()) return;
    const nextProjects = [
      ...profile.projects,
      {
        id: `proj-${Date.now()}`,
        title: projTitle.trim(),
        stack: projStack.trim() || 'TypeScript, Node.js',
        impact: projImpact.trim(),
      },
    ];
    onUpdateProfile({ projects: nextProjects });
    setProjTitle('');
    setProjStack('');
    setProjImpact('');
  };

  const handleRemoveProject = (id: string) => {
    onUpdateProfile({ projects: profile.projects.filter((p) => p.id !== id) });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Resume Editor */}
      <div className="space-y-5 lg:col-span-7">
        {/* Profile Header & Summary */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-950">Resume Profile</h3>
              <p className="text-[11.5px] text-slate-500">
                Complete headline, summary, stack, and measurable projects to beat ATS screening.
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-slate-600">
              {formatExperience(profile.totalExperienceMonths)} exp
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-slate-700">Full Name</span>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-slate-700">
                Official Notice Period
              </span>
              <select
                value={profile.noticePeriodDays}
                disabled={profile.noticeStatus === 'Serving Notice'}
                onChange={(e) => {
                  const days = Number(e.target.value) as NoticePeriodDays;
                  onUpdateProfile({
                    noticePeriodDays: days,
                    noticeStatus: days === 0 ? 'Immediate Joiner' : 'Employed',
                  });
                }}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15 disabled:bg-slate-100"
              >
                <option value={0}>Immediate Joiner (0 days)</option>
                <option value={30}>30 days notice</option>
                <option value={60}>60 days notice</option>
                <option value={90}>90 days notice</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-semibold text-slate-700">Resume Headline</span>
            <input
              type="text"
              value={profile.headline}
              onChange={(e) => onUpdateProfile({ headline: e.target.value })}
              placeholder="Software Engineer | React, TypeScript & Node.js"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-[11px] font-semibold text-slate-700">
              Professional Summary
            </span>
            <textarea
              rows={3}
              value={profile.summary}
              onChange={(e) => onUpdateProfile({ summary: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={profile.buyoutAvailable}
              onChange={(e) => onUpdateProfile({ buyoutAvailable: e.target.checked })}
              className="h-3.5 w-3.5 accent-sky-600"
            />
            <span>Notice buyout eligible (allows early release in 15 days)</span>
          </label>
        </section>

        {/* Tech Stack Selector */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-950">Core Tech Stack</h3>
            <p className="text-[11.5px] text-slate-500">
              Select technologies highlighted on your resume for recruiter keyword filters.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {STACK_OPTIONS.map((tech) => {
              const active = profile.primaryStack.includes(tech);
              return (
                <button
                  key={tech}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleStack(tech)}
                  className={`cursor-pointer rounded-md px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tech}
                </button>
              );
            })}
          </div>
        </section>

        {/* Resume Projects */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-950">
              Key Projects ({profile.projects.length})
            </h3>
            <p className="text-[11.5px] text-slate-500">
              Adding 3+ measurable projects maximizes your ATS resume score.
            </p>
          </div>

          <div className="space-y-2.5">
            {profile.projects.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">{p.title}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-sky-700">{p.stack}</div>
                  <p className="mt-1 text-[11.5px] text-slate-600">{p.impact}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveProject(p.id)}
                  aria-label={`Remove project ${p.title}`}
                  className="shrink-0 cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddProject} className="space-y-2.5 border-t border-slate-100 pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Add Project Highlight
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Project title (e.g. Payment Gateway API)"
                value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)}
                aria-label="Project title"
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Stack (e.g. Java, Kafka, AWS)"
                value={projStack}
                onChange={(e) => setProjStack(e.target.value)}
                aria-label="Project tech stack"
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Impact metric (e.g. Reduced p95 latency by 45%)"
                value={projImpact}
                onChange={(e) => setProjImpact(e.target.value)}
                aria-label="Project measurable impact"
                className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!projTitle.trim() || !projImpact.trim()}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Right Live Resume Strength & Skill Prep */}
      <div className="space-y-5 lg:col-span-5">
        {/* ATS Strength Meter */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-950">Resume Strength</h3>
            </div>
            <span className={`font-mono-tabular text-2xl font-bold ${scoreTone}`}>
              {resumeScore}
              <span className="text-xs font-medium text-slate-400">/100</span>
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barTone}`}
              style={{ width: `${resumeScore}%` }}
            />
          </div>
          <p className="text-[11.5px] leading-relaxed text-slate-600">
            {resumeScore >= 82
              ? 'Strong product-ready resume! Competitive & Big Tech recruiters are much more likely to shortlist you.'
              : resumeScore >= 62
              ? 'Solid mid-tier resume. Add projects, practice core skills, or reduce notice period to unlock FAANG shortlists.'
              : 'Needs polish before applying widely. Complete your summary, pick stack keywords, and upskill key areas.'}
          </p>
        </section>

        {/* Skill Practice Panel */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-950">Interview Skills</h3>
              <p className="text-[11.5px] text-slate-500">
                Practice costs <span className="font-mono-tabular font-semibold">20</span> energy /
                month ({profile.energy} left).
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {(Object.keys(SKILL_LABELS) as SkillKey[]).map((key) => {
              const val = profile.skills[key];
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">{SKILL_LABELS[key]}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {val}/100
                      </span>
                      <button
                        type="button"
                        disabled={profile.energy < 20 || val >= 98}
                        onClick={() => onStudySkill(key)}
                        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-sky-700 transition-colors hover:border-sky-300 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        Study
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-sky-600 transition-all duration-300"
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
