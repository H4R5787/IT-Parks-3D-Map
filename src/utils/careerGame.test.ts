import test from 'node:test';
import assert from 'node:assert/strict';
import { JOB_BOARD } from '../data/careerData';
import {
  acceptOfferAndStartNotice,
  advanceMonth,
  applyToJob,
  calculateAnnualIncomeTaxNewRegime,
  calculateHikePct,
  calculateSalaryBreakdown,
  completeInterviewRound,
  computeResumeScore,
  createInitialCareerState,
  evaluateApplicationScreening,
  formatInr,
  formatLpa,
  negotiateOffer,
  performWorkSprint,
  respondToRetentionCounter,
  studySkill,
  triggerAnnualAppraisal,
} from './careerGame';

test('New Tax Regime rebate makes ₹12L or lower fixed CTC zero income tax', () => {
  assert.equal(calculateAnnualIncomeTaxNewRegime(650000), 0);
  assert.equal(calculateAnnualIncomeTaxNewRegime(1275000), 0);
  assert.ok(calculateAnnualIncomeTaxNewRegime(2000000) > 100000);
});

test('calculateSalaryBreakdown computes monthly in-hand after PF and tax', () => {
  const junior = calculateSalaryBreakdown(6.5, 10, 0);
  assert.equal(junior.annualGrossInr, 650000);
  assert.equal(junior.annualTaxInr, 0);
  assert.equal(junior.monthlyPfInr, 1800);
  assert.equal(junior.monthlyInHandInr, Math.round((650000 - 21600) / 12));

  const senior = calculateSalaryBreakdown(30, 12, 5, 2, 1);
  assert.ok(senior.annualTaxInr > 0);
  assert.ok(senior.monthlyInHandInr < senior.monthlyGrossInr);
  assert.equal(senior.totalFirstYearLpa, 41.6);
});

test('calculateHikePct returns accurate percentage hikes', () => {
  assert.equal(calculateHikePct(6.5, 13.0), 100);
  assert.equal(calculateHikePct(10.0, 14.5), 45);
  assert.equal(calculateHikePct(0, 10), 0);
});

test('computeResumeScore stays in [10, 100] and rewards immediate/serving notice', () => {
  const state = createInitialCareerState();
  const base60 = computeResumeScore(state.profile);
  const immediate = computeResumeScore({
    ...state.profile,
    noticeStatus: 'Immediate Joiner',
    noticePeriodDays: 0,
  });
  const long90 = computeResumeScore({
    ...state.profile,
    noticeStatus: 'Employed',
    noticePeriodDays: 90,
  });

  assert.ok(base60 >= 10 && base60 <= 100);
  assert.ok(immediate > base60);
  assert.ok(base60 > long90);
});

test('ATS screening rewards upskilling and penalizes under-experienced bar-raiser roles', () => {
  const state = createInitialCareerState();
  const moderateJob = JOB_BOARD.find((j) => j.difficulty === 'Moderate')!;
  const barRaiser = JOB_BOARD.find((j) => j.company === 'Google')!;

  const modScreen = evaluateApplicationScreening(state.profile, moderateJob, 0);
  const googleScreen = evaluateApplicationScreening(state.profile, barRaiser, 0);

  assert.ok(modScreen.matchScore > googleScreen.matchScore);
  assert.equal(googleScreen.shortlisted, false);
});

test('full career switch lifecycle: apply -> 5 rounds -> offer -> negotiate -> notice -> join', () => {
  let state = createInitialCareerState();
  // Prepare slightly so moderate job screening is reliably shortlisted
  const studied = studySkill(state, 'dsa');
  state = studied.nextState;
  const studied2 = studySkill(state, 'backend');
  state = studied2.nextState;

  const targetJob = JOB_BOARD.find((j) => j.id === 'job-techm-hinjewadi-sde2')!;
  const applyRes = applyToJob(state, targetJob.id);
  assert.equal(applyRes.ok, true);
  state = applyRes.nextState;

  const app = state.applications[0];
  assert.equal(app.stage, 'hr_screen', `expected hr_screen, got ${app.stage}: ${app.screeningNote}`);

  // Answer best option ('a') through all 5 interview stages
  for (let round = 0; round < 5; round++) {
    const currentApp = state.applications.find((a) => a.id === app.id)!;
    const answers: Record<string, string> = {};
    for (const qId of currentApp.activeQuestionIds) {
      answers[qId] = 'a';
    }
    const res = completeInterviewRound(state, app.id, answers);
    assert.equal(res.passed, true, `round ${round} (${currentApp.stage}) failed with score ${res.score}`);
    state = res.nextState;
  }

  assert.equal(state.offers.length, 1);
  const offer = state.offers[0];
  assert.equal(offer.company, 'Tech Mahindra');
  assert.ok(offer.hikeFixedPct > 20);

  // Negotiate politely (+8% fixed)
  const askFixed = Math.round(offer.offeredFixedLpa * 1.07 * 10) / 10;
  const neg = negotiateOffer(state, offer.id, askFixed, offer.offeredJoiningBonusLpa + 0.3);
  assert.equal(neg.accepted, true);
  state = neg.nextState;

  // Accept offer without buyout -> starts notice period + retention counter-offer
  const acc = acceptOfferAndStartNotice(state, offer.id, false);
  assert.equal(acc.ok, true);
  state = acc.nextState;
  assert.ok(state.activeNotice !== null);
  assert.equal(state.profile.noticeStatus, 'Serving Notice');

  // Decline retention counter-offer and serve remaining 60 days (2 months)
  if (state.activeNotice?.retentionOffer) {
    state = respondToRetentionCounter(state, false);
  }
  state = advanceMonth(state);
  assert.ok(state.activeNotice !== null);
  state = advanceMonth(state);

  // Relocated to Tech Mahindra, Hinjewadi Pune!
  assert.equal(state.activeNotice, null);
  assert.equal(state.profile.currentCompany, 'Tech Mahindra');
  assert.equal(state.profile.currentCity, 'Pune');
  assert.equal(state.profile.currentParkId, 'hinjewadi-pune');
  assert.equal(state.totalSwitches, 1);
  assert.ok(state.history.length >= 2);
});

test('work sprints reach appraisal readiness and grant internal hike', () => {
  let state = createInitialCareerState();
  const initialFixed = state.profile.currentFixedLpa;
  for (let i = 0; i < 3; i++) {
    const res = performWorkSprint(state);
    assert.equal(res.ok, true);
    state = res.nextState;
  }
  const appRes = triggerAnnualAppraisal(state);
  assert.equal(appRes.ok, true);
  state = appRes.nextState;
  assert.ok(state.profile.currentFixedLpa > initialFixed);
});

test('currency and LPA formatting match Indian conventions', () => {
  assert.equal(formatInr(145000), '₹1,45,000');
  assert.equal(formatLpa(14.5), '₹14.5 LPA');
});

test('eventLog IDs remain strictly unique across repeated actions in the same month', () => {
  let state = createInitialCareerState();
  for (let i = 0; i < 4; i++) {
    state = studySkill(state, 'dsa').nextState;
  }
  state = advanceMonth(state);
  for (let i = 0; i < 4; i++) {
    state = studySkill(state, 'dsa').nextState;
  }
  for (let i = 0; i < 4; i++) {
    state = performWorkSprint(state).nextState;
  }
  const ids = state.eventLog.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});
