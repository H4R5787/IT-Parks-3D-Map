import {
  getCityLivingCost,
  INTERVIEW_QUESTION_BANK,
  INTERVIEW_STAGE_META,
  JOB_BOARD,
  ROLE_ORDER,
  SKILL_LABELS,
} from '../data/careerData';
import type {
  ActiveRoundStageId,
  ApplicationRecord,
  CareerEventLog,
  CareerGameState,
  CareerHistoryEntry,
  EngineerProfile,
  JobListing,
  NoticePeriodDays,
  OfferLetter,
  RoleTier,
  SalaryBreakdown,
  SkillKey,
} from '../types/career';

export const CAREER_STORAGE_KEY = 'campus3d_career_game_v1';
export const CAREER_GAME_VERSION = 1;

export const ROUND_SEQUENCE: ActiveRoundStageId[] = [
  'hr_screen',
  'oa_coding',
  'tech_r1',
  'tech_r2_system',
  'hr_final',
];

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatSimMonth(monthIndex: number): string {
  const safe = Math.max(0, Math.floor(monthIndex));
  const year = 2025 + Math.floor(safe / 12);
  const month = MONTH_NAMES[safe % 12];
  return `${month} ${year}`;
}

export function formatExperience(totalMonths: number): string {
  const m = Math.max(0, Math.floor(totalMonths));
  const years = Math.floor(m / 12);
  const rem = m % 12;
  if (years === 0) return `${rem} mo`;
  if (rem === 0) return `${years} yr`;
  return `${years} yr ${rem} mo`;
}

export function formatInr(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}₹${Math.abs(rounded).toLocaleString('en-IN')}`;
}

export function formatLpa(lpa: number): string {
  return `₹${lpa.toFixed(1)} LPA`;
}

export function formatSignedPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

let idCounter = 0;

function makeId(prefix: string, seed: number): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${seed}-${idCounter.toString(36)}-${rand}`;
}

function ensureUniqueIds<T extends { id: string }>(items: T[] | undefined, prefix: string): T[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  return items.map((item, idx) => {
    if (item.id && !seen.has(item.id)) {
      seen.add(item.id);
      return item;
    }
    const nextId = makeId(prefix, idx);
    seen.add(nextId);
    return { ...item, id: nextId };
  });
}

/**
 * Indian New Tax Regime (simplified FY 2025-26 with ₹75,000 standard deduction,
 * 4% health & education cess, rebate up to ₹12L taxable income).
 */
export function calculateAnnualIncomeTaxNewRegime(annualGrossInr: number): number {
  const taxable = Math.max(0, annualGrossInr - 75000);
  if (taxable <= 1200000) return 0; // Section 87A rebate under FY25-26 New Regime

  let tax = 0;
  const slabs: Array<[number, number, number]> = [
    [400000, 800000, 0.05],
    [800000, 1200000, 0.1],
    [1200000, 1600000, 0.15],
    [1600000, 2000000, 0.2],
    [2000000, 2400000, 0.25],
    [2400000, Infinity, 0.3],
  ];
  for (const [low, high, rate] of slabs) {
    if (taxable > low) {
      tax += (Math.min(taxable, high) - low) * rate;
    }
  }
  // Apply marginal relief above 12L so net income doesn't dip below 12L threshold
  const excessOverRebate = taxable - 1200000;
  if (tax > excessOverRebate) {
    tax = excessOverRebate;
  }
  return Math.round(tax * 1.04); // 4% cess
}

export function formatParkLocation(shortName: string, city: string): string {
  if (shortName.toLowerCase().includes(city.toLowerCase())) return shortName;
  return `${shortName}, ${city}`;
}

export function calculateSalaryBreakdown(
  fixedLpa: number,
  variablePct = 0,
  esopPerYearLpa = 0,
  joiningBonusLpa = 0,
  relocationLpa = 0
): SalaryBreakdown {
  const safeFixed = Math.max(0, fixedLpa);
  const variableLpa = Math.round(((safeFixed * variablePct) / 100) * 10) / 10;
  const annualBaseRecurringLpa = Math.round((safeFixed + variableLpa + esopPerYearLpa) * 10) / 10;
  const totalFirstYearLpa =
    Math.round((annualBaseRecurringLpa + joiningBonusLpa + relocationLpa) * 10) / 10;

  const annualGrossInr = Math.round(safeFixed * 100000);
  // Standard employee PF cap (₹1,800/mo = ₹21,600/yr) for salaried Indian IT employees
  const annualPfInr = Math.min(21600, Math.round(annualGrossInr * 0.06));
  const annualTaxInr = calculateAnnualIncomeTaxNewRegime(annualGrossInr);
  const annualInHandInr = Math.max(0, annualGrossInr - annualPfInr - annualTaxInr);

  return {
    fixedLpa: safeFixed,
    variablePct,
    variableLpa,
    esopPerYearLpa,
    joiningBonusLpa,
    relocationLpa,
    totalFirstYearLpa,
    annualBaseRecurringLpa,
    annualGrossInr,
    annualTaxInr,
    annualPfInr,
    annualInHandInr,
    monthlyGrossInr: Math.round(annualGrossInr / 12),
    monthlyTaxInr: Math.round(annualTaxInr / 12),
    monthlyPfInr: Math.round(annualPfInr / 12),
    monthlyInHandInr: Math.round(annualInHandInr / 12),
  };
}

export function calculateHikePct(oldLpa: number, newLpa: number): number {
  if (oldLpa <= 0) return 0;
  return Math.round(((newLpa - oldLpa) / oldLpa) * 1000) / 10;
}

export function getMonthlyExpenses(city: string, workMode: EngineerProfile['currentWorkMode']): {
  rentInr: number;
  livingInr: number;
  totalInr: number;
} {
  const cost = getCityLivingCost(city);
  const rentInr = workMode === 'Remote' ? Math.round(cost.monthlyRentInr * 0.6) : cost.monthlyRentInr;
  const livingInr =
    workMode === 'Remote' ? Math.round(cost.monthlyLivingInr * 0.8) : cost.monthlyLivingInr;
  return { rentInr, livingInr, totalInr: rentInr + livingInr };
}

export function computeResumeScore(profile: EngineerProfile): number {
  let score = 18;
  // Summary & headline quality
  if (profile.headline.trim().length >= 16) score += 8;
  if (profile.summary.trim().length >= 45) score += 10;
  else if (profile.summary.trim().length >= 20) score += 5;

  // Stack & projects
  score += Math.min(12, profile.primaryStack.length * 2.5);
  score += Math.min(15, profile.projects.length * 5);

  // Average skill strength
  const vals = Object.values(profile.skills);
  const avgSkill = vals.reduce((a, b) => a + b, 0) / vals.length;
  score += Math.round((avgSkill / 100) * 24);

  // Notice period attractiveness (real Indian IT hiring reality!)
  if (profile.noticeStatus === 'Immediate Joiner' || profile.noticePeriodDays === 0) {
    score += 13;
  } else if (profile.noticeStatus === 'Serving Notice') {
    score += 10;
  } else if (profile.noticePeriodDays === 30) {
    score += 9;
  } else if (profile.noticePeriodDays === 60) {
    score += 6;
  } else {
    score += 2; // 90-day notice gets deprioritized by recruiters
  }

  return clamp(Math.round(score), 10, 100);
}

export function getEstimatedJobHike(profile: EngineerProfile, job: JobListing): {
  minHikePct: number;
  maxHikePct: number;
  midFixedLpa: number;
} {
  const midFixedLpa = Math.round(((job.fixedLpaMin + job.fixedLpaMax) / 2) * 10) / 10;
  return {
    minHikePct: calculateHikePct(profile.currentFixedLpa, job.fixedLpaMin),
    maxHikePct: calculateHikePct(profile.currentFixedLpa, job.fixedLpaMax),
    midFixedLpa,
  };
}

export function getNoticePenaltyNote(profile: EngineerProfile, job: JobListing): string | null {
  if (profile.noticeStatus === 'Immediate Joiner' || profile.noticeStatus === 'Serving Notice') {
    return null;
  }
  if (profile.noticePeriodDays > job.preferredNoticeMaxDays) {
    return `Recruiter prefers ≤${job.preferredNoticeMaxDays}d notice; your ${profile.noticePeriodDays}d notice lowers shortlisting odds.`;
  }
  return null;
}

export function createInitialCareerState(): CareerGameState {
  const initialSalary = calculateSalaryBreakdown(6.5, 10, 0);
  const initialProfile: EngineerProfile = {
    name: 'Aarav Nair',
    headline: 'Software Engineer | React, TypeScript & Node.js',
    summary:
      'Full-stack developer building enterprise web apps and REST APIs at TCS ITPL Whitefield. Strong fundamentals, eager to move into high-scale product engineering.',
    currentRole: 'SDE-1',
    currentCompany: 'TCS',
    currentParkId: 'itpl-bangalore',
    currentCity: 'Bengaluru',
    currentWorkMode: 'Hybrid',
    currentFixedLpa: 6.5,
    currentVariablePct: 10,
    currentEsopLpa: 0,
    monthsAtCurrentCompany: 18,
    totalExperienceMonths: 18,
    noticePeriodDays: 60,
    noticeStatus: 'Employed',
    buyoutAvailable: true,
    skills: {
      dsa: 52,
      systemDesign: 44,
      frontend: 64,
      backend: 58,
      cloud: 42,
      communication: 60,
    },
    primaryStack: ['TypeScript', 'React', 'Node.js', 'SQL / PostgreSQL'],
    projects: [
      {
        id: 'proj-1',
        title: 'Internal Billing Workflow Portal',
        stack: 'React, TypeScript, Node.js',
        impact: 'Cut invoice review time by 38% across 1,400 daily ops users.',
      },
      {
        id: 'proj-2',
        title: 'Order Sync Retry Service',
        stack: 'Node.js, PostgreSQL, Redis',
        impact: 'Eliminated duplicate nightly batch failures with idempotent queues.',
      },
    ],
    bankBalanceInr: 145000,
    appraisalPoints: 35,
    energy: 100,
  };

  const initialHistory: CareerHistoryEntry[] = [
    {
      id: 'hist-start',
      company: 'TCS',
      role: 'SDE-1',
      parkId: 'itpl-bangalore',
      parkShortName: 'ITPL Whitefield',
      city: 'Bengaluru',
      startMonth: 0,
      endMonth: null,
      startingFixedLpa: 6.5,
      endingFixedLpa: 6.5,
      totalCtcLpa: initialSalary.annualBaseRecurringLpa,
      hikePctFromPrev: null,
      eventType: 'Started Career',
    },
  ];

  const eventLog: CareerEventLog[] = [
    {
      id: 'evt-init',
      month: 0,
      kind: 'work',
      title: 'Career simulation started',
      detail: `Working as SDE-1 at TCS (ITPL Whitefield, Bengaluru) earning ${formatLpa(6.5)} fixed (${formatInr(initialSalary.monthlyInHandInr)}/mo in-hand). Update your resume, upskill, or apply to switch!`,
    },
  ];

  return {
    version: CAREER_GAME_VERSION,
    currentMonthIndex: 0,
    profile: initialProfile,
    applications: [],
    offers: [],
    activeNotice: null,
    history: initialHistory,
    eventLog,
    sprintsCompletedThisYear: 0,
    skillsStudiedCount: 0,
    totalInterviewsTaken: 0,
    totalOffersReceived: 0,
    totalSwitches: 0,
  };
}

export function loadCareerState(): CareerGameState {
  if (typeof window === 'undefined') return createInitialCareerState();
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return createInitialCareerState();
    const parsed = JSON.parse(raw) as Partial<CareerGameState>;
    if (!parsed || parsed.version !== CAREER_GAME_VERSION || !parsed.profile) {
      return createInitialCareerState();
    }
    const loaded = parsed as CareerGameState;
    return {
      ...loaded,
      applications: ensureUniqueIds(loaded.applications, 'app'),
      offers: ensureUniqueIds(loaded.offers, 'offer'),
      history: ensureUniqueIds(loaded.history, 'hist'),
      eventLog: ensureUniqueIds(loaded.eventLog, 'evt'),
    };
  } catch {
    return createInitialCareerState();
  }
}

export function saveCareerState(state: CareerGameState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function appendLog(
  logs: CareerEventLog[],
  month: number,
  kind: CareerEventLog['kind'],
  title: string,
  detail: string
): CareerEventLog[] {
  const entry: CareerEventLog = {
    id: makeId('evt', month * 97 + logs.length + title.length),
    month,
    kind,
    title,
    detail,
  };
  return [entry, ...logs].slice(0, 60);
}

/**
 * Compute ATS Screening score & shortlist decision deterministically given profile & job.
 */
export function evaluateApplicationScreening(
  profile: EngineerProfile,
  job: JobListing,
  monthIndex: number
): {
  shortlisted: boolean;
  matchScore: number;
  feedback: string;
} {
  const resumeScore = computeResumeScore(profile);
  const reqSkillAvg =
    job.requiredSkills.reduce((sum, k) => sum + profile.skills[k], 0) /
    Math.max(1, job.requiredSkills.length);

  const expDelta = profile.totalExperienceMonths - job.minExperienceMonths;
  const expBonus = expDelta >= 0 ? Math.min(10, 4 + Math.floor(expDelta / 12) * 2) : Math.max(-22, expDelta * 0.9);

  let noticeAdj = 0;
  if (profile.noticeStatus === 'Immediate Joiner' || profile.noticeStatus === 'Serving Notice') {
    noticeAdj = 8;
  } else if (profile.noticePeriodDays > job.preferredNoticeMaxDays) {
    noticeAdj = -10;
  }

  const diffPenalty =
    job.difficulty === 'Bar-Raiser' ? 14 : job.difficulty === 'Competitive' ? 7 : 0;

  // Mild deterministic jitter so identical profiles feel realistic across months
  const seed = Math.abs(Math.sin(monthIndex * 11 + job.id.length * 7 + profile.currentFixedLpa));
  const jitter = Math.round((seed - 0.5) * 6);

  const matchScore = clamp(
    Math.round(resumeScore * 0.42 + reqSkillAvg * 0.52 + expBonus + noticeAdj - diffPenalty + jitter),
    15,
    99
  );

  const cutoff =
    job.difficulty === 'Bar-Raiser' ? 68 : job.difficulty === 'Competitive' ? 56 : 44;

  if (matchScore >= cutoff) {
    const noticeMsg =
      profile.noticePeriodDays > job.preferredNoticeMaxDays && profile.noticeStatus === 'Employed'
        ? ` Note: HR will discuss early release from your ${profile.noticePeriodDays}d notice.`
        : '';
    return {
      shortlisted: true,
      matchScore,
      feedback: `ATS shortlisted (${matchScore}% match). Recruiter liked your ${job.requiredSkills
        .slice(0, 2)
        .map((s) => SKILL_LABELS[s])
        .join(' & ')} profile.${noticeMsg}`,
    };
  }

  const reasons: string[] = [];
  if (profile.totalExperienceMonths < job.minExperienceMonths) {
    reasons.push(`needs ~${formatExperience(job.minExperienceMonths)}+ experience`);
  }
  if (reqSkillAvg < 60) {
    reasons.push(`upskill ${job.requiredSkills.map((s) => SKILL_LABELS[s]).join(', ')}`);
  }
  if (profile.noticePeriodDays > job.preferredNoticeMaxDays && profile.noticeStatus === 'Employed') {
    reasons.push(`${profile.noticePeriodDays}d notice exceeded ${job.preferredNoticeMaxDays}d preference`);
  }
  if (resumeScore < 68) {
    reasons.push('strengthen resume summary & projects');
  }

  return {
    shortlisted: false,
    matchScore,
    feedback: `Not shortlisted (${matchScore}% vs ${cutoff}% bar). Feedback: ${
      reasons.length > 0 ? reasons.join('; ') : 'high applicant volume — retry after upskilling.'
    }`,
  };
}

export function pickQuestionsForStage(stage: ActiveRoundStageId, seed: number): string[] {
  const pool = INTERVIEW_QUESTION_BANK.filter((q) => q.stage === stage);
  if (pool.length <= 2) return pool.map((q) => q.id);
  const start = Math.abs(seed) % pool.length;
  const first = pool[start];
  const second = pool[(start + 1) % pool.length];
  return [first.id, second.id];
}

export function applyToJob(state: CareerGameState, jobId: string): {
  nextState: CareerGameState;
  ok: boolean;
  message: string;
} {
  const job = JOB_BOARD.find((j) => j.id === jobId);
  if (!job) {
    return { nextState: state, ok: false, message: 'Role is no longer available.' };
  }
  if (state.profile.currentCompany === job.company && state.profile.currentParkId === job.parkId) {
    return { nextState: state, ok: false, message: 'You already work at this company & campus.' };
  }

  const existing = state.applications.find(
    (a) =>
      a.jobId === jobId &&
      (a.stage !== 'rejected' || (a.cooldownUntilMonth ?? 0) > state.currentMonthIndex) &&
      a.stage !== 'withdrawn'
  );
  if (existing) {
    if (existing.stage === 'rejected') {
      return {
        nextState: state,
        ok: false,
        message: `Cooldown active until ${formatSimMonth(existing.cooldownUntilMonth ?? state.currentMonthIndex + 2)}.`,
      };
    }
    return { nextState: state, ok: false, message: 'You already have an active application for this role.' };
  }

  if (state.profile.energy < 15) {
    return {
      nextState: state,
      ok: false,
      message: 'Low energy this month. Advance 1 month to recharge before applying again.',
    };
  }

  const screening = evaluateApplicationScreening(state.profile, job, state.currentMonthIndex);
  const resumeScore = computeResumeScore(state.profile);
  const appId = makeId('app', state.currentMonthIndex * 31 + state.applications.length + jobId.length);

  const newApp: ApplicationRecord = {
    id: appId,
    jobId: job.id,
    company: job.company,
    role: job.role,
    title: job.title,
    parkId: job.parkId,
    parkShortName: job.parkShortName,
    city: job.city,
    stage: screening.shortlisted ? 'hr_screen' : 'rejected',
    appliedMonth: state.currentMonthIndex,
    resumeScoreAtApply: resumeScore,
    screeningNote: screening.feedback,
    rounds: [],
    activeQuestionIds: screening.shortlisted
      ? pickQuestionsForStage('hr_screen', state.applications.length + state.currentMonthIndex)
      : [],
    cooldownUntilMonth: screening.shortlisted ? undefined : state.currentMonthIndex + 2,
  };

  const nextState: CareerGameState = {
    ...state,
    profile: {
      ...state.profile,
      energy: Math.max(0, state.profile.energy - 15),
    },
    applications: [newApp, ...state.applications],
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'application',
      screening.shortlisted
        ? `Shortlisted by ${job.company}`
        : `Resume rejected by ${job.company}`,
      `${job.title} @ ${job.parkShortName}, ${job.city} — ${screening.feedback}`
    ),
  };

  return {
    nextState,
    ok: true,
    message: screening.shortlisted
      ? `Shortlisted by ${job.company}! Open Applications & Interviews for HR Screen.`
      : `Not shortlisted by ${job.company}. Check feedback in Applications & Interviews.`,
  };
}

export function generateOfferLetter(
  profile: EngineerProfile,
  app: ApplicationRecord,
  job: JobListing,
  avgInterviewScore: number,
  currentMonthIndex: number
): OfferLetter {
  const perfFactor = clamp((avgInterviewScore - 55) / 45, 0, 1);
  // Real-life Indian IT offer: anchor on job band + gentle floor vs current CTC
  const bandFixed = job.fixedLpaMin + (job.fixedLpaMax - job.fixedLpaMin) * (0.25 + perfFactor * 0.65);
  const minimumReasonable = profile.currentFixedLpa * 1.18;
  const offeredFixedLpa =
    Math.round(Math.min(job.fixedLpaMax, Math.max(bandFixed, minimumReasonable)) * 10) / 10;

  const offeredJoiningBonusLpa =
    Math.round((job.joiningBonusLpa * (0.8 + perfFactor * 0.4)) * 10) / 10;

  const currentTotal = calculateSalaryBreakdown(
    profile.currentFixedLpa,
    profile.currentVariablePct,
    profile.currentEsopLpa
  ).annualBaseRecurringLpa;

  const offeredBreakdown = calculateSalaryBreakdown(
    offeredFixedLpa,
    job.variablePct,
    job.esopPerYearLpa,
    offeredJoiningBonusLpa,
    job.relocationAllowanceLpa
  );

  return {
    id: makeId('offer', currentMonthIndex * 53 + app.id.length + Math.round(offeredFixedLpa * 10)),
    applicationId: app.id,
    jobId: job.id,
    company: job.company,
    companyCategory: job.companyCategory,
    role: job.role,
    title: job.title,
    parkId: job.parkId,
    parkShortName: job.parkShortName,
    city: job.city,
    state: job.state,
    workMode: job.workMode,
    offeredFixedLpa,
    offeredVariablePct: job.variablePct,
    offeredEsopPerYearLpa: job.esopPerYearLpa,
    offeredJoiningBonusLpa,
    relocationAllowanceLpa: job.relocationAllowanceLpa,
    totalFirstYearLpa: offeredBreakdown.totalFirstYearLpa,
    hikeFixedPct: calculateHikePct(profile.currentFixedLpa, offeredFixedLpa),
    hikeTotalPct: calculateHikePct(currentTotal, offeredBreakdown.totalFirstYearLpa),
    interviewAvgScore: Math.round(avgInterviewScore),
    issuedMonth: currentMonthIndex,
    expiresMonth: currentMonthIndex + 2,
    negotiationAttempts: 0,
    maxNegotiations: 2,
    negotiationNote: 'Initial formal offer released by HR. You may negotiate once or twice before accepting.',
    status: 'Active',
    buyoutReimbursed: job.difficulty === 'Bar-Raiser',
    bondSummary: 'Zero service bond. Standard 60-day mutual notice post-probation.',
  };
}

export function completeInterviewRound(
  state: CareerGameState,
  applicationId: string,
  answersByQuestionId: Record<string, string>
): {
  nextState: CareerGameState;
  passed: boolean;
  score: number;
  feedback: string;
  offerReleased: OfferLetter | null;
} {
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app || !ROUND_SEQUENCE.includes(app.stage as ActiveRoundStageId)) {
    return {
      nextState: state,
      passed: false,
      score: 0,
      feedback: 'No active interview round found.',
      offerReleased: null,
    };
  }
  const job = JOB_BOARD.find((j) => j.id === app.jobId);
  if (!job) {
    return {
      nextState: state,
      passed: false,
      score: 0,
      feedback: 'Job listing not found.',
      offerReleased: null,
    };
  }

  const stage = app.stage as ActiveRoundStageId;
  const stageMeta = INTERVIEW_STAGE_META[stage];
  const questions = app.activeQuestionIds
    .map((id) => INTERVIEW_QUESTION_BANK.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  if (questions.length === 0) {
    return {
      nextState: state,
      passed: false,
      score: 0,
      feedback: 'Questions missing for this round.',
      offerReleased: null,
    };
  }

  let totalAnswerScore = 0;
  let skillSupportSum = 0;
  const notes: string[] = [];

  for (const q of questions) {
    const selectedOptId = answersByQuestionId[q.id];
    const opt = q.options.find((o) => o.id === selectedOptId) ?? q.options[q.options.length - 1];
    totalAnswerScore += opt.score;
    skillSupportSum += state.profile.skills[q.skillTag];
    notes.push(opt.feedback);
  }

  const avgAnswerScore = totalAnswerScore / questions.length;
  const avgSkillSupport = skillSupportSum / questions.length;
  const diffBias =
    job.difficulty === 'Bar-Raiser' ? -6 : job.difficulty === 'Competitive' ? -2 : 4;

  // Answer quality dominates (78%), skills give real preparation lift (22%)
  const finalScore = clamp(
    Math.round(avgAnswerScore * 0.78 + avgSkillSupport * 0.22 + diffBias),
    10,
    100
  );
  const passed = finalScore >= stageMeta.passThreshold;

  const roundRecord = {
    stage,
    score: finalScore,
    passed,
    feedback: notes.join(' '),
    completedMonth: state.currentMonthIndex,
  };

  const nextRounds = [...app.rounds, roundRecord];
  const stageIdx = ROUND_SEQUENCE.indexOf(stage);

  let updatedApp: ApplicationRecord;
  let releasedOffer: OfferLetter | null = null;
  let nextOffers = state.offers;
  let nextOffersCount = state.totalOffersReceived;
  let logKind: CareerEventLog['kind'] = 'interview';
  let logTitle = '';
  let logDetail = '';

  if (!passed) {
    updatedApp = {
      ...app,
      stage: 'rejected',
      rounds: nextRounds,
      activeQuestionIds: [],
      cooldownUntilMonth: state.currentMonthIndex + 2,
    };
    logTitle = `Did not clear ${stageMeta.shortLabel} at ${app.company}`;
    logDetail = `Scored ${finalScore}/100 (bar: ${stageMeta.passThreshold}). ${notes[0] ?? ''}`;
  } else if (stageIdx < ROUND_SEQUENCE.length - 1) {
    const nextStage = ROUND_SEQUENCE[stageIdx + 1];
    updatedApp = {
      ...app,
      stage: nextStage,
      rounds: nextRounds,
      activeQuestionIds: pickQuestionsForStage(
        nextStage,
        state.currentMonthIndex + nextRounds.length * 13 + app.company.length
      ),
    };
    logTitle = `Cleared ${stageMeta.shortLabel} at ${app.company}`;
    logDetail = `Scored ${finalScore}/100. Advanced to ${INTERVIEW_STAGE_META[nextStage].label}.`;
  } else {
    const avgOverall =
      nextRounds.reduce((sum, r) => sum + r.score, 0) / Math.max(1, nextRounds.length);
    releasedOffer = generateOfferLetter(
      state.profile,
      app,
      job,
      avgOverall,
      state.currentMonthIndex
    );
    updatedApp = {
      ...app,
      stage: 'offer_released',
      rounds: nextRounds,
      activeQuestionIds: [],
      offerId: releasedOffer.id,
    };
    nextOffers = [releasedOffer, ...state.offers];
    nextOffersCount += 1;
    logKind = 'offer';
    logTitle = `Offer Letter Released — ${job.company}!`;
    logDetail = `${job.title} @ ${job.parkShortName} for ${formatLpa(
      releasedOffer.offeredFixedLpa
    )} fixed (${formatSignedPct(releasedOffer.hikeFixedPct)} hike).`;
  }

  const nextState: CareerGameState = {
    ...state,
    applications: state.applications.map((a) => (a.id === app.id ? updatedApp : a)),
    offers: nextOffers,
    totalInterviewsTaken: state.totalInterviewsTaken + 1,
    totalOffersReceived: nextOffersCount,
    profile: {
      ...state.profile,
      // Real interviews give small XP boost to communication!
      skills: {
        ...state.profile.skills,
        communication: clamp(state.profile.skills.communication + (passed ? 2 : 1), 0, 100),
      },
    },
    eventLog: appendLog(state.eventLog, state.currentMonthIndex, logKind, logTitle, logDetail),
  };

  return {
    nextState,
    passed,
    score: finalScore,
    feedback: roundRecord.feedback,
    offerReleased: releasedOffer,
  };
}

export function withdrawApplication(state: CareerGameState, applicationId: string): CareerGameState {
  const app = state.applications.find((a) => a.id === applicationId);
  if (!app) return state;
  return {
    ...state,
    applications: state.applications.map((a) =>
      a.id === applicationId ? { ...a, stage: 'withdrawn', activeQuestionIds: [] } : a
    ),
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'application',
      `Withdrew from ${app.company}`,
      `Withdrew application for ${app.title} at ${app.parkShortName}.`
    ),
  };
}

export function negotiateOffer(
  state: CareerGameState,
  offerId: string,
  requestedFixedLpa: number,
  requestedBonusLpa: number
): {
  nextState: CareerGameState;
  accepted: boolean;
  message: string;
} {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.status !== 'Active') {
    return { nextState: state, accepted: false, message: 'Offer is no longer active.' };
  }
  const job = JOB_BOARD.find((j) => j.id === offer.jobId);
  if (!job) {
    return { nextState: state, accepted: false, message: 'Role band not found.' };
  }
  if (offer.negotiationAttempts >= offer.maxNegotiations) {
    return {
      nextState: state,
      accepted: false,
      message: 'HR stated this is the best and final revised offer.',
    };
  }

  const competingActiveCount = state.offers.filter(
    (o) => o.status === 'Active' && o.id !== offer.id
  ).length;
  const maxStretch =
    job.fixedLpaMax * (1 + (competingActiveCount > 0 ? 0.08 : 0.02)) +
    (offer.interviewAvgScore >= 82 ? 0.8 : 0);

  const clampedRequest = Math.max(offer.offeredFixedLpa, requestedFixedLpa);
  const clampedBonusReq = Math.max(offer.offeredJoiningBonusLpa, requestedBonusLpa);
  const askRatio = clampedRequest / Math.max(0.1, offer.offeredFixedLpa);

  let newFixed = offer.offeredFixedLpa;
  let newBonus = offer.offeredJoiningBonusLpa;
  let message = '';
  let accepted = false;

  if (askRatio <= 1.12 && clampedRequest <= maxStretch) {
    // Full ask granted
    newFixed = Math.round(clampedRequest * 10) / 10;
    newBonus = Math.round(Math.min(job.joiningBonusLpa * 1.45, clampedBonusReq) * 10) / 10;
    accepted = true;
    message = `HR approved your revision! Updated fixed CTC to ${formatLpa(newFixed)} with ${formatLpa(newBonus)} joining bonus.`;
  } else if (askRatio <= 1.28) {
    // Realistic Indian HR counter-offer: meet partway within band
    const target = Math.min(maxStretch, (offer.offeredFixedLpa + clampedRequest) / 2);
    newFixed = Math.round(Math.max(offer.offeredFixedLpa, target) * 10) / 10;
    newBonus =
      Math.round(
        Math.min(job.joiningBonusLpa * 1.35, offer.offeredJoiningBonusLpa + 0.5) * 10
      ) / 10;
    accepted = newFixed > offer.offeredFixedLpa || newBonus > offer.offeredJoiningBonusLpa;
    message =
      competingActiveCount > 0
        ? `Leveraging your competing offer, HR countered at ${formatLpa(newFixed)} fixed + ${formatLpa(newBonus)} joining bonus.`
        : `HR could not match the full ask, but revised up to ${formatLpa(newFixed)} fixed + ${formatLpa(newBonus)} joining bonus.`;
  } else {
    // Too aggressive — modest joining bonus bump or hold firm
    newFixed = offer.offeredFixedLpa;
    newBonus = Math.round(Math.min(job.joiningBonusLpa * 1.25, offer.offeredJoiningBonusLpa + 0.3) * 10) / 10;
    message = `Your ask exceeded the ${offer.role} salary band ceiling. HR held fixed at ${formatLpa(newFixed)} and offered a slight bonus adjustment (${formatLpa(newBonus)}).`;
  }

  const currentTotal = calculateSalaryBreakdown(
    state.profile.currentFixedLpa,
    state.profile.currentVariablePct,
    state.profile.currentEsopLpa
  ).annualBaseRecurringLpa;

  const revisedBreakdown = calculateSalaryBreakdown(
    newFixed,
    offer.offeredVariablePct,
    offer.offeredEsopPerYearLpa,
    newBonus,
    offer.relocationAllowanceLpa
  );

  const updatedOffer: OfferLetter = {
    ...offer,
    offeredFixedLpa: newFixed,
    offeredJoiningBonusLpa: newBonus,
    totalFirstYearLpa: revisedBreakdown.totalFirstYearLpa,
    hikeFixedPct: calculateHikePct(state.profile.currentFixedLpa, newFixed),
    hikeTotalPct: calculateHikePct(currentTotal, revisedBreakdown.totalFirstYearLpa),
    negotiationAttempts: offer.negotiationAttempts + 1,
    negotiationNote: message,
  };

  const nextState: CareerGameState = {
    ...state,
    offers: state.offers.map((o) => (o.id === offerId ? updatedOffer : o)),
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'offer',
      `Negotiated offer with ${offer.company}`,
      message
    ),
  };

  return { nextState, accepted, message };
}

export function acceptOfferAndStartNotice(
  state: CareerGameState,
  offerId: string,
  useBuyout: boolean
): {
  nextState: CareerGameState;
  ok: boolean;
  message: string;
} {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.status !== 'Active') {
    return { nextState: state, ok: false, message: 'Offer is no longer active.' };
  }
  if (state.activeNotice) {
    return {
      nextState: state,
      ok: false,
      message: `Already serving notice for ${state.activeNotice.toCompany}. Complete or resolve that transition first.`,
    };
  }

  const monthlyBasicGross = Math.round((state.profile.currentFixedLpa * 100000) / 12);
  const effectiveBuyout = useBuyout && state.profile.buyoutAvailable;
  const rawBuyoutCost = effectiveBuyout
    ? Math.round(monthlyBasicGross * (Math.max(0, state.profile.noticePeriodDays - 15) / 30))
    : 0;
  const playerBuyoutCost = offer.buyoutReimbursed ? 0 : rawBuyoutCost;

  if (!offer.buyoutReimbursed && playerBuyoutCost > state.profile.bankBalanceInr) {
    return {
      nextState: state,
      ok: false,
      message: `Insufficient savings for notice buyout (${formatInr(playerBuyoutCost)} required). Serve normal notice instead.`,
    };
  }

  // Trigger realistic retention counter-offer if current hike is big (>= 22%)
  const shouldCounter = offer.hikeFixedPct >= 22;
  const counterFixed =
    Math.round(
      Math.min(
        offer.offeredFixedLpa * 0.94,
        state.profile.currentFixedLpa * (1 + Math.min(0.32, (offer.hikeFixedPct * 0.55) / 100))
      ) * 10
    ) / 10;

  const totalDays = effectiveBuyout ? 15 : state.profile.noticePeriodDays;

  const noticeState = {
    offerId: offer.id,
    fromCompany: state.profile.currentCompany,
    fromParkId: state.profile.currentParkId,
    fromCity: state.profile.currentCity,
    fromRole: state.profile.currentRole,
    fromFixedLpa: state.profile.currentFixedLpa,
    toCompany: offer.company,
    toParkId: offer.parkId,
    toCity: offer.city,
    toRole: offer.role,
    totalDays,
    daysRemaining: totalDays,
    ktProgress: effectiveBuyout ? 65 : 15,
    buyoutUsed: effectiveBuyout,
    buyoutCostInr: playerBuyoutCost,
    retentionOffer: shouldCounter
      ? {
          company: state.profile.currentCompany,
          offeredFixedLpa: counterFixed,
          offeredRole:
            state.profile.appraisalPoints >= 70
              ? (ROLE_ORDER[
                  Math.min(ROLE_ORDER.length - 1, ROLE_ORDER.indexOf(state.profile.currentRole) + 1)
                ] as RoleTier)
              : state.profile.currentRole,
          hikePct: calculateHikePct(state.profile.currentFixedLpa, counterFixed),
          message: `${state.profile.currentCompany} management wants to retain you with a counter-offer instead of letting you exit to ${offer.company}.`,
          resolved: false,
        }
      : null,
  };

  let nextState: CareerGameState = {
    ...state,
    offers: state.offers.map((o) =>
      o.id === offer.id
        ? { ...o, status: 'Accepted' }
        : o.status === 'Active'
        ? { ...o, status: 'Declined' }
        : o
    ),
    profile: {
      ...state.profile,
      noticeStatus: 'Serving Notice',
      bankBalanceInr: state.profile.bankBalanceInr - playerBuyoutCost,
    },
    activeNotice: noticeState,
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'switch',
      `Accepted ${offer.company} offer — Resignation submitted`,
      effectiveBuyout
        ? offer.buyoutReimbursed
          ? `Early release buyout covered by ${offer.company}. Joining in ${totalDays} days.`
          : `Paid ${formatInr(playerBuyoutCost)} buyout for early release. Joining in ${totalDays} days.`
        : `Serving ${totalDays}-day notice period at ${state.profile.currentCompany}.`
    ),
  };

  // If 0-day immediate joiner, join immediately!
  if (totalDays === 0) {
    nextState = finalizeSwitchToNewCompany(nextState);
  }

  return {
    nextState,
    ok: true,
    message:
      totalDays === 0
        ? `Joined ${offer.company} immediately!`
        : `Accepted ${offer.company}! Now serving notice (${totalDays} days left).`,
  };
}

export function declineOffer(state: CareerGameState, offerId: string): CareerGameState {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return state;
  return {
    ...state,
    offers: state.offers.map((o) => (o.id === offerId ? { ...o, status: 'Declined' } : o)),
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'offer',
      `Declined ${offer.company} offer`,
      `Turned down ${formatLpa(offer.offeredFixedLpa)} offer for ${offer.title}.`
    ),
  };
}

export function respondToRetentionCounter(
  state: CareerGameState,
  stayAtCurrentCompany: boolean
): CareerGameState {
  const notice = state.activeNotice;
  if (!notice || !notice.retentionOffer || notice.retentionOffer.resolved) return state;

  if (!stayAtCurrentCompany) {
    return {
      ...state,
      activeNotice: {
        ...notice,
        retentionOffer: { ...notice.retentionOffer, resolved: true },
      },
      eventLog: appendLog(
        state.eventLog,
        state.currentMonthIndex,
        'switch',
        `Declined ${notice.fromCompany} counter-offer`,
        `Staying committed to joining ${notice.toCompany} at ${notice.toCity}.`
      ),
    };
  }

  const counter = notice.retentionOffer;
  const salary = calculateSalaryBreakdown(
    counter.offeredFixedLpa,
    state.profile.currentVariablePct,
    state.profile.currentEsopLpa
  );

  const historyEntry: CareerHistoryEntry = {
    id: makeId('hist-ret', state.currentMonthIndex),
    company: state.profile.currentCompany,
    role: counter.offeredRole,
    parkId: state.profile.currentParkId,
    parkShortName: state.history[0]?.parkShortName ?? 'Current Campus',
    city: state.profile.currentCity,
    startMonth: state.currentMonthIndex,
    endMonth: null,
    startingFixedLpa: counter.offeredFixedLpa,
    endingFixedLpa: counter.offeredFixedLpa,
    totalCtcLpa: salary.annualBaseRecurringLpa,
    hikePctFromPrev: counter.hikePct,
    eventType: 'Retention Counter',
  };

  const closedHistory = state.history.map((h, i) =>
    i === 0 ? { ...h, endMonth: state.currentMonthIndex, endingFixedLpa: state.profile.currentFixedLpa } : h
  );

  return {
    ...state,
    activeNotice: null,
    profile: {
      ...state.profile,
      currentRole: counter.offeredRole,
      currentFixedLpa: counter.offeredFixedLpa,
      noticeStatus: 'Employed',
      appraisalPoints: 20,
    },
    history: [historyEntry, ...closedHistory],
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'work',
      `Accepted ${counter.company} retention hike!`,
      `Retained as ${counter.offeredRole} at ${formatLpa(counter.offeredFixedLpa)} (${formatSignedPct(counter.hikePct)}). Withdrew resignation.`
    ),
  };
}

export function finalizeSwitchToNewCompany(state: CareerGameState): CareerGameState {
  const notice = state.activeNotice;
  if (!notice) return state;
  const offer = state.offers.find((o) => o.id === notice.offerId);
  if (!offer) return { ...state, activeNotice: null };

  const relocating = state.profile.currentCity !== offer.city;
  const reloCostInr = relocating ? getCityLivingCost(offer.city).relocationBaseInr : 0;
  const reloReimbursementInr = Math.round(offer.relocationAllowanceLpa * 100000);
  const joiningBonusInr = Math.round(offer.offeredJoiningBonusLpa * 100000);
  const netJoiningCash = joiningBonusInr + (relocating ? reloReimbursementInr - reloCostInr : 0);

  const newBreakdown = calculateSalaryBreakdown(
    offer.offeredFixedLpa,
    offer.offeredVariablePct,
    offer.offeredEsopPerYearLpa,
    offer.offeredJoiningBonusLpa,
    offer.relocationAllowanceLpa
  );

  const closedHistory = state.history.map((h, i) =>
    i === 0
      ? {
          ...h,
          endMonth: state.currentMonthIndex,
          endingFixedLpa: state.profile.currentFixedLpa,
        }
      : h
  );

  const newHistoryEntry: CareerHistoryEntry = {
    id: makeId('hist-sw', state.currentMonthIndex + state.totalSwitches * 17),
    company: offer.company,
    role: offer.role,
    parkId: offer.parkId,
    parkShortName: offer.parkShortName,
    city: offer.city,
    startMonth: state.currentMonthIndex,
    endMonth: null,
    startingFixedLpa: offer.offeredFixedLpa,
    endingFixedLpa: offer.offeredFixedLpa,
    totalCtcLpa: newBreakdown.annualBaseRecurringLpa,
    hikePctFromPrev: offer.hikeFixedPct,
    eventType: 'Job Switch',
  };

  return {
    ...state,
    activeNotice: null,
    totalSwitches: state.totalSwitches + 1,
    profile: {
      ...state.profile,
      currentRole: offer.role,
      currentCompany: offer.company,
      currentParkId: offer.parkId,
      currentCity: offer.city,
      currentWorkMode: offer.workMode,
      currentFixedLpa: offer.offeredFixedLpa,
      currentVariablePct: offer.offeredVariablePct,
      currentEsopLpa: offer.offeredEsopPerYearLpa,
      monthsAtCurrentCompany: 0,
      noticeStatus: 'Employed',
      noticePeriodDays: 60,
      appraisalPoints: 10,
      bankBalanceInr: state.profile.bankBalanceInr + netJoiningCash,
      energy: 100,
    },
    history: [newHistoryEntry, ...closedHistory],
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'switch',
      `Joined ${offer.company} @ ${offer.parkShortName}!`,
      `Relocated to ${offer.city} as ${offer.role} earning ${formatLpa(offer.offeredFixedLpa)} (${formatSignedPct(offer.hikeFixedPct)} hike). Joining bonus + net relocation settled: ${formatInr(netJoiningCash)}.`
    ),
  };
}

export function performWorkSprint(state: CareerGameState): {
  nextState: CareerGameState;
  ok: boolean;
  message: string;
} {
  if (state.profile.energy < 25) {
    return {
      nextState: state,
      ok: false,
      message: 'Not enough energy this month. Advance 1 month to recharge.',
    };
  }
  const boost = state.activeNotice ? 0 : 22;
  const ktBoost = state.activeNotice ? 35 : 0;
  const nextAppraisal = clamp(state.profile.appraisalPoints + boost, 0, 100);
  const nextNotice = state.activeNotice
    ? {
        ...state.activeNotice,
        ktProgress: clamp(state.activeNotice.ktProgress + ktBoost, 0, 100),
      }
    : null;

  const skillKey: SkillKey = state.profile.skills.backend <= state.profile.skills.frontend ? 'backend' : 'frontend';

  const nextState: CareerGameState = {
    ...state,
    sprintsCompletedThisYear: state.sprintsCompletedThisYear + 1,
    activeNotice: nextNotice,
    profile: {
      ...state.profile,
      energy: state.profile.energy - 25,
      appraisalPoints: nextAppraisal,
      skills: {
        ...state.profile.skills,
        [skillKey]: clamp(state.profile.skills[skillKey] + 2, 0, 100),
        communication: clamp(state.profile.skills.communication + 1, 0, 100),
      },
    },
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'work',
      state.activeNotice ? 'Completed KT handover sprint' : 'Shipped production sprint',
      state.activeNotice
        ? `Knowledge transfer progress is now ${nextNotice?.ktProgress}%.`
        : `Appraisal meter +${boost}% (${nextAppraisal}%), ${SKILL_LABELS[skillKey]} +2, Communication +1.`
    ),
  };

  return {
    nextState,
    ok: true,
    message: state.activeNotice
      ? `Handover sprint done! KT progress: ${nextNotice?.ktProgress}%.`
      : `Sprint shipped! Appraisal progress: ${nextAppraisal}%.`,
  };
}

export function studySkill(state: CareerGameState, skill: SkillKey): {
  nextState: CareerGameState;
  ok: boolean;
  message: string;
} {
  if (state.profile.energy < 20) {
    return {
      nextState: state,
      ok: false,
      message: 'Low energy! Advance 1 month to recharge.',
    };
  }
  const current = state.profile.skills[skill];
  if (current >= 98) {
    return {
      nextState: state,
      ok: false,
      message: `${SKILL_LABELS[skill]} is already near mastery (${current}/100).`,
    };
  }
  const gain = current < 60 ? 7 : current < 80 ? 5 : 3;
  const updated = clamp(current + gain, 0, 100);
  const nextState: CareerGameState = {
    ...state,
    skillsStudiedCount: state.skillsStudiedCount + 1,
    profile: {
      ...state.profile,
      energy: state.profile.energy - 20,
      skills: {
        ...state.profile.skills,
        [skill]: updated,
      },
    },
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'study',
      `Practiced ${SKILL_LABELS[skill]}`,
      `Skill level rose from ${current} to ${updated} (+${gain}). Resume & interview odds improved.`
    ),
  };
  return {
    nextState,
    ok: true,
    message: `${SKILL_LABELS[skill]} improved to ${updated}/100 (+${gain}).`,
  };
}

export function triggerAnnualAppraisal(state: CareerGameState): {
  nextState: CareerGameState;
  ok: boolean;
  message: string;
} {
  if (state.activeNotice) {
    return {
      nextState: state,
      ok: false,
      message: 'Cannot request appraisal while serving notice period.',
    };
  }
  if (state.profile.appraisalPoints < 100) {
    return {
      nextState: state,
      ok: false,
      message: `Complete more work sprints to reach 100% appraisal readiness (currently ${state.profile.appraisalPoints}%).`,
    };
  }
  const hikePct = state.profile.monthsAtCurrentCompany >= 18 ? 14 : 9;
  const newFixed = Math.round(state.profile.currentFixedLpa * (1 + hikePct / 100) * 10) / 10;
  const promote = state.profile.monthsAtCurrentCompany >= 24;
  const currentIdx = ROLE_ORDER.indexOf(state.profile.currentRole);
  const newRole =
    promote && currentIdx < ROLE_ORDER.length - 1 ? ROLE_ORDER[currentIdx + 1] : state.profile.currentRole;

  const newBreakdown = calculateSalaryBreakdown(
    newFixed,
    state.profile.currentVariablePct,
    state.profile.currentEsopLpa
  );

  const histEntry: CareerHistoryEntry = {
    id: makeId('hist-app', state.currentMonthIndex),
    company: state.profile.currentCompany,
    role: newRole,
    parkId: state.profile.currentParkId,
    parkShortName: state.history[0]?.parkShortName ?? 'Current Campus',
    city: state.profile.currentCity,
    startMonth: state.currentMonthIndex,
    endMonth: null,
    startingFixedLpa: newFixed,
    endingFixedLpa: newFixed,
    totalCtcLpa: newBreakdown.annualBaseRecurringLpa,
    hikePctFromPrev: hikePct,
    eventType: newRole !== state.profile.currentRole ? 'Promotion' : 'Annual Appraisal',
  };

  const nextState: CareerGameState = {
    ...state,
    profile: {
      ...state.profile,
      currentRole: newRole,
      currentFixedLpa: newFixed,
      appraisalPoints: 0,
    },
    history: [
      histEntry,
      ...state.history.map((h, i) =>
        i === 0
          ? { ...h, endMonth: state.currentMonthIndex, endingFixedLpa: state.profile.currentFixedLpa }
          : h
      ),
    ],
    eventLog: appendLog(
      state.eventLog,
      state.currentMonthIndex,
      'work',
      newRole !== state.profile.currentRole
        ? `Promoted to ${newRole}!`
        : 'Annual appraisal hike credited',
      `Internal hike: +${hikePct}% → ${formatLpa(newFixed)} fixed CTC (vs typical 30–60% on external switches).`
    ),
  };

  return {
    nextState,
    ok: true,
    message:
      newRole !== state.profile.currentRole
        ? `Promoted to ${newRole} at ${formatLpa(newFixed)} (+${hikePct}%)!`
        : `Appraisal complete! Fixed CTC updated to ${formatLpa(newFixed)} (+${hikePct}%).`,
  };
}

export function advanceMonth(state: CareerGameState): CareerGameState {
  const nextMonth = state.currentMonthIndex + 1;
  const salary = calculateSalaryBreakdown(
    state.profile.currentFixedLpa,
    state.profile.currentVariablePct,
    state.profile.currentEsopLpa
  );
  const expenses = getMonthlyExpenses(state.profile.currentCity, state.profile.currentWorkMode);
  const netSavings = salary.monthlyInHandInr - expenses.totalInr;

  // Expire stale offers
  const updatedOffers = state.offers.map((o) =>
    o.status === 'Active' && o.expiresMonth <= nextMonth ? { ...o, status: 'Expired' as const } : o
  );

  let nextState: CareerGameState = {
    ...state,
    currentMonthIndex: nextMonth,
    offers: updatedOffers,
    profile: {
      ...state.profile,
      monthsAtCurrentCompany: state.profile.monthsAtCurrentCompany + 1,
      totalExperienceMonths: state.profile.totalExperienceMonths + 1,
      bankBalanceInr: state.profile.bankBalanceInr + netSavings,
      energy: 100,
    },
    eventLog: appendLog(
      state.eventLog,
      nextMonth,
      'salary',
      `${formatSimMonth(nextMonth)} salary credited`,
      `In-hand ${formatInr(salary.monthlyInHandInr)} − Expenses ${formatInr(
        expenses.totalInr
      )} = ${netSavings >= 0 ? '+' : ''}${formatInr(netSavings)} net saved.`
    ),
  };

  // Progress active notice period by 30 days
  if (nextState.activeNotice) {
    const daysLeft = Math.max(0, nextState.activeNotice.daysRemaining - 30);
    const ktProgress = clamp(nextState.activeNotice.ktProgress + 45, 0, 100);
    if (daysLeft === 0) {
      nextState = finalizeSwitchToNewCompany({
        ...nextState,
        activeNotice: {
          ...nextState.activeNotice,
          daysRemaining: 0,
          ktProgress: 100,
        },
      });
    } else {
      nextState = {
        ...nextState,
        activeNotice: {
          ...nextState.activeNotice,
          daysRemaining: daysLeft,
          ktProgress,
        },
        eventLog: appendLog(
          nextState.eventLog,
          nextMonth,
          'switch',
          `Notice period progress: ${daysLeft} days left`,
          `Handover at ${ktProgress}%. Complete KT or advance another month to join ${nextState.activeNotice.toCompany}.`
        ),
      };
    }
  }

  return nextState;
}
