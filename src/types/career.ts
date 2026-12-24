export type SkillKey =
  | 'dsa'
  | 'systemDesign'
  | 'frontend'
  | 'backend'
  | 'cloud'
  | 'communication';

export type RoleTier =
  | 'SDE-1'
  | 'SDE-2'
  | 'Senior SDE'
  | 'Tech Lead'
  | 'Staff Engineer'
  | 'Principal Architect';

export type WorkMode = 'WFO' | 'Hybrid' | 'Remote';

export type NoticePeriodDays = 0 | 30 | 60 | 90;

export type NoticeStatus = 'Employed' | 'Serving Notice' | 'Immediate Joiner';

export type CompanyCategory = 'IT Services' | 'Product / SaaS' | 'Big Tech / FAANG' | 'FinTech / GCC';

export type InterviewStageId =
  | 'resume_sent'
  | 'hr_screen'
  | 'oa_coding'
  | 'tech_r1'
  | 'tech_r2_system'
  | 'hr_final'
  | 'offer_released'
  | 'rejected'
  | 'withdrawn';

export type ActiveRoundStageId =
  | 'hr_screen'
  | 'oa_coding'
  | 'tech_r1'
  | 'tech_r2_system'
  | 'hr_final';

export type CareerTab =
  | 'overview'
  | 'resume'
  | 'jobs'
  | 'applications'
  | 'offers'
  | 'history';

export interface SkillSet {
  dsa: number; // 0..100
  systemDesign: number; // 0..100
  frontend: number; // 0..100
  backend: number; // 0..100
  cloud: number; // 0..100
  communication: number; // 0..100
}

export interface SalaryBreakdown {
  fixedLpa: number;
  variablePct: number;
  variableLpa: number;
  esopPerYearLpa: number;
  joiningBonusLpa: number;
  relocationLpa: number;
  totalFirstYearLpa: number;
  annualBaseRecurringLpa: number;
  annualGrossInr: number;
  annualTaxInr: number;
  annualPfInr: number;
  annualInHandInr: number;
  monthlyGrossInr: number;
  monthlyTaxInr: number;
  monthlyPfInr: number;
  monthlyInHandInr: number;
}

export interface CityLivingCost {
  city: string;
  state: string;
  monthlyRentInr: number;
  monthlyLivingInr: number; // food, commute, utilities, misc
  relocationBaseInr: number; // moving from another city
  tierLabel: 'Metro Tier 1' | 'Emerging Hub' | 'Tier 2 Tech City';
}

export interface ResumeProject {
  id: string;
  title: string;
  stack: string;
  impact: string;
}

export interface EngineerProfile {
  name: string;
  headline: string;
  summary: string;
  currentRole: RoleTier;
  currentCompany: string;
  currentParkId: string;
  currentCity: string;
  currentWorkMode: WorkMode;
  currentFixedLpa: number;
  currentVariablePct: number;
  currentEsopLpa: number;
  monthsAtCurrentCompany: number;
  totalExperienceMonths: number;
  noticePeriodDays: NoticePeriodDays;
  noticeStatus: NoticeStatus;
  buyoutAvailable: boolean;
  skills: SkillSet;
  primaryStack: string[];
  projects: ResumeProject[];
  bankBalanceInr: number;
  appraisalPoints: number; // 0..100 progress toward annual hike / promo
  energy: number; // 0..100 monthly stamina (actions spend energy, advancing month restores it)
}

export interface JobListing {
  id: string;
  company: string;
  companyCategory: CompanyCategory;
  role: RoleTier;
  title: string;
  parkId: string;
  parkShortName: string;
  city: string;
  state: string;
  workMode: WorkMode;
  minExperienceMonths: number;
  fixedLpaMin: number;
  fixedLpaMax: number;
  variablePct: number;
  esopPerYearLpa: number;
  joiningBonusLpa: number;
  relocationAllowanceLpa: number;
  difficulty: 'Moderate' | 'Competitive' | 'Bar-Raiser';
  requiredSkills: SkillKey[];
  preferredNoticeMaxDays: NoticePeriodDays;
  highlights: string[];
}

export interface InterviewOption {
  id: string;
  label: string;
  score: number; // 0..100 quality
  feedback: string;
}

export interface InterviewQuestion {
  id: string;
  stage: ActiveRoundStageId;
  prompt: string;
  context?: string;
  skillTag: SkillKey;
  options: InterviewOption[];
}

export interface RoundAttemptRecord {
  stage: ActiveRoundStageId;
  score: number;
  passed: boolean;
  feedback: string;
  completedMonth: number;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  company: string;
  role: RoleTier;
  title: string;
  parkId: string;
  parkShortName: string;
  city: string;
  stage: InterviewStageId;
  appliedMonth: number;
  resumeScoreAtApply: number;
  screeningNote: string;
  rounds: RoundAttemptRecord[];
  activeQuestionIds: string[];
  offerId?: string;
  cooldownUntilMonth?: number;
}

export interface OfferLetter {
  id: string;
  applicationId: string;
  jobId: string;
  company: string;
  companyCategory: CompanyCategory;
  role: RoleTier;
  title: string;
  parkId: string;
  parkShortName: string;
  city: string;
  state: string;
  workMode: WorkMode;
  offeredFixedLpa: number;
  offeredVariablePct: number;
  offeredEsopPerYearLpa: number;
  offeredJoiningBonusLpa: number;
  relocationAllowanceLpa: number;
  totalFirstYearLpa: number;
  hikeFixedPct: number;
  hikeTotalPct: number;
  interviewAvgScore: number;
  issuedMonth: number;
  expiresMonth: number;
  negotiationAttempts: number;
  maxNegotiations: number;
  negotiationNote: string;
  status: 'Active' | 'Accepted' | 'Declined' | 'Expired';
  buyoutReimbursed: boolean;
  bondSummary: string;
}

export interface RetentionCounterOffer {
  company: string;
  offeredFixedLpa: number;
  offeredRole: RoleTier;
  hikePct: number;
  message: string;
  resolved: boolean;
}

export interface NoticePeriodState {
  offerId: string;
  fromCompany: string;
  fromParkId: string;
  fromCity: string;
  fromRole: RoleTier;
  fromFixedLpa: number;
  toCompany: string;
  toParkId: string;
  toCity: string;
  toRole: RoleTier;
  totalDays: number;
  daysRemaining: number;
  ktProgress: number; // 0..100
  buyoutUsed: boolean;
  buyoutCostInr: number;
  retentionOffer: RetentionCounterOffer | null;
}

export interface CareerHistoryEntry {
  id: string;
  company: string;
  role: RoleTier;
  parkId: string;
  parkShortName: string;
  city: string;
  startMonth: number;
  endMonth: number | null;
  startingFixedLpa: number;
  endingFixedLpa: number;
  totalCtcLpa: number;
  hikePctFromPrev: number | null;
  eventType: 'Started Career' | 'Job Switch' | 'Annual Appraisal' | 'Promotion' | 'Retention Counter';
}

export interface CareerEventLog {
  id: string;
  month: number;
  kind: 'salary' | 'work' | 'study' | 'application' | 'interview' | 'offer' | 'switch' | 'warning';
  title: string;
  detail: string;
}

export interface CareerGameState {
  version: number;
  currentMonthIndex: number; // 0 = Jan 2025, 1 = Feb 2025, ...
  profile: EngineerProfile;
  applications: ApplicationRecord[];
  offers: OfferLetter[];
  activeNotice: NoticePeriodState | null;
  history: CareerHistoryEntry[];
  eventLog: CareerEventLog[];
  sprintsCompletedThisYear: number;
  skillsStudiedCount: number;
  totalInterviewsTaken: number;
  totalOffersReceived: number;
  totalSwitches: number;
}
