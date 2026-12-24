import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileSignature,
  Handshake,
  MapPin,
  Route,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { getCityLivingCost } from '../../data/careerData';
import type { EngineerProfile, NoticePeriodState, OfferLetter } from '../../types/career';
import {
  calculateSalaryBreakdown,
  formatInr,
  formatLpa,
  formatParkLocation,
  formatSignedPct,
  formatSimMonth,
  getMonthlyExpenses,
} from '../../utils/careerGame';

interface CareerOffersPanelProps {
  offers: OfferLetter[];
  activeNotice: NoticePeriodState | null;
  profile: EngineerProfile;
  currentMonthIndex: number;
  onNegotiate: (offerId: string, requestedFixedLpa: number, requestedBonusLpa: number) => void;
  onAcceptOffer: (offerId: string, useBuyout: boolean) => void;
  onDeclineOffer: (offerId: string) => void;
  onRespondRetention: (stayAtCurrentCompany: boolean) => void;
  onViewParkOnMap: (parkId: string) => void;
  onPreviewJourney: (offer: OfferLetter) => void;
  onGoToJobs: () => void;
}

export const CareerOffersPanel: React.FC<CareerOffersPanelProps> = ({
  offers,
  activeNotice,
  profile,
  currentMonthIndex,
  onNegotiate,
  onAcceptOffer,
  onDeclineOffer,
  onRespondRetention,
  onViewParkOnMap,
  onPreviewJourney,
  onGoToJobs,
}) => {
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [useBuyout, setUseBuyout] = useState<boolean>(false);
  const [askFixed, setAskFixed] = useState<string>('');
  const [askBonus, setAskBonus] = useState<string>('');

  const selectedOffer = useMemo(() => {
    if (selectedOfferId) {
      return offers.find((o) => o.id === selectedOfferId) ?? null;
    }
    return offers.find((o) => o.status === 'Active') ?? offers[0] ?? null;
  }, [offers, selectedOfferId]);

  const currentSalary = useMemo(
    () =>
      calculateSalaryBreakdown(
        profile.currentFixedLpa,
        profile.currentVariablePct,
        profile.currentEsopLpa
      ),
    [profile.currentFixedLpa, profile.currentVariablePct, profile.currentEsopLpa]
  );

  const currentExpenses = useMemo(
    () => getMonthlyExpenses(profile.currentCity, profile.currentWorkMode),
    [profile.currentCity, profile.currentWorkMode]
  );

  const offerSalary = useMemo(() => {
    if (!selectedOffer) return null;
    return calculateSalaryBreakdown(
      selectedOffer.offeredFixedLpa,
      selectedOffer.offeredVariablePct,
      selectedOffer.offeredEsopPerYearLpa,
      selectedOffer.offeredJoiningBonusLpa,
      selectedOffer.relocationAllowanceLpa
    );
  }, [selectedOffer]);

  const offerExpenses = useMemo(() => {
    if (!selectedOffer) return null;
    return getMonthlyExpenses(selectedOffer.city, selectedOffer.workMode);
  }, [selectedOffer]);

  const buyoutCostInr = useMemo(() => {
    if (!selectedOffer || !profile.buyoutAvailable) return 0;
    if (selectedOffer.buyoutReimbursed) return 0;
    const monthlyGross = Math.round((profile.currentFixedLpa * 100000) / 12);
    return Math.round(monthlyGross * (Math.max(0, profile.noticePeriodDays - 15) / 30));
  }, [selectedOffer, profile.buyoutAvailable, profile.currentFixedLpa, profile.noticePeriodDays]);

  const handleOpenOffer = (offer: OfferLetter) => {
    setSelectedOfferId(offer.id);
    setUseBuyout(false);
    setAskFixed((offer.offeredFixedLpa * 1.08).toFixed(1));
    setAskBonus((offer.offeredJoiningBonusLpa + 0.5).toFixed(1));
  };

  const defaultAskFixed = selectedOffer
    ? askFixed !== ''
      ? askFixed
      : (selectedOffer.offeredFixedLpa * 1.08).toFixed(1)
    : '';
  const defaultAskBonus = selectedOffer
    ? askBonus !== ''
      ? askBonus
      : (selectedOffer.offeredJoiningBonusLpa + 0.5).toFixed(1)
    : '';

  const relocating = selectedOffer ? selectedOffer.city !== profile.currentCity : false;
  const reloCost = selectedOffer && relocating ? getCityLivingCost(selectedOffer.city).relocationBaseInr : 0;

  return (
    <div className="space-y-5">
      {/* Retention Counter-Offer Banner during Notice Period */}
      {activeNotice?.retentionOffer && !activeNotice.retentionOffer.resolved && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/85 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                Retention Counter-Offer from {activeNotice.retentionOffer.company}!
              </div>
              <p className="max-w-2xl text-xs text-amber-800">
                {activeNotice.retentionOffer.message} They offered{' '}
                <strong className="font-mono-tabular">
                  {formatLpa(activeNotice.retentionOffer.offeredFixedLpa)}
                </strong>{' '}
                ({formatSignedPct(activeNotice.retentionOffer.hikePct)} hike) as{' '}
                <strong>{activeNotice.retentionOffer.offeredRole}</strong> if you withdraw your
                resignation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onRespondRetention(true)}
                className="h-8 cursor-pointer rounded-lg border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Stay &amp; Take Counter-Offer
              </button>
              <button
                type="button"
                onClick={() => onRespondRetention(false)}
                className="h-8 cursor-pointer rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Decline &amp; Continue Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {offers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Award className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">No offer letters yet</h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Clear all 5 hiring rounds (HR Screen, Coding OA, Tech R1, System Design, and HM &amp; HR)
            to receive an official Offer Letter with complete CTC breakdown, hike %, and negotiation.
          </p>
          <button
            type="button"
            onClick={onGoToJobs}
            className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Find Roles to Apply
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left offer list */}
          <div className="space-y-2.5 lg:col-span-4">
            <h3 className="px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Offers ({offers.length})
            </h3>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
              {offers.map((offer) => {
                const isSelected = selectedOffer?.id === offer.id;
                const badgeClass =
                  offer.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : offer.status === 'Accepted'
                    ? 'bg-sky-50 text-sky-700 ring-sky-200'
                    : 'bg-slate-100 text-slate-600 ring-slate-200';
                return (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => handleOpenOffer(offer)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-2 p-3.5 text-left transition-colors ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-slate-900">
                        {offer.company}
                      </div>
                      <div className="truncate text-[11.5px] text-slate-600">{offer.role}</div>
                      <div className="mt-1 flex items-center gap-2 font-mono-tabular text-[11px]">
                        <span className="font-semibold text-slate-900">
                          {formatLpa(offer.offeredFixedLpa)}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {formatSignedPct(offer.hikeFixedPct)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${badgeClass}`}
                    >
                      {offer.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Official Offer Letter Document */}
          {selectedOffer && offerSalary && offerExpenses && (
            <div className="space-y-4 lg:col-span-8">
              <div className="overflow-hidden rounded-xl border border-slate-300/80 bg-white shadow-sm">
                {/* Letterhead */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-950 p-5 text-white">
                  <div>
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-sky-400">
                      Official Offer of Employment
                    </div>
                    <h3 className="mt-1 text-xl font-bold tracking-tight">
                      {selectedOffer.company}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {selectedOffer.title} · {selectedOffer.role} ({selectedOffer.workMode})
                    </p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-[10.5px] uppercase tracking-wider text-slate-400">
                      Issued {formatSimMonth(selectedOffer.issuedMonth)}
                    </div>
                    <div className="mt-1 text-lg font-bold text-emerald-400">
                      {formatSignedPct(selectedOffer.hikeFixedPct)} Fixed Hike
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Expires {formatSimMonth(selectedOffer.expiresMonth)}
                    </div>
                  </div>
                </div>

                {/* Offer Body */}
                <div className="space-y-5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div>
                      Dear <strong className="text-slate-900">{profile.name}</strong>, we are
                      delighted to offer you the position of{' '}
                      <strong className="text-slate-900">{selectedOffer.title}</strong> based at:
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPreviewJourney(selectedOffer)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                      >
                        <Route className="h-3 w-3" aria-hidden="true" />
                        Preview Move on Map
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewParkOnMap(selectedOffer.parkId)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-sky-700 hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatParkLocation(selectedOffer.parkShortName, selectedOffer.city)}
                      </button>
                    </div>
                  </div>

                  {/* CTC Breakdown Table */}
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Compensation Component</th>
                          <th className="px-4 py-2.5 text-right">Annual</th>
                          <th className="px-4 py-2.5 text-right">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr>
                          <td className="px-4 py-2.5 font-medium text-slate-900">Fixed Base CTC</td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular font-semibold text-slate-950">
                            {formatLpa(selectedOffer.offeredFixedLpa)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">
                            vs {formatLpa(profile.currentFixedLpa)} current
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-slate-700">
                            Performance Variable ({selectedOffer.offeredVariablePct}%)
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800">
                            {formatLpa(offerSalary.variableLpa)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">Annual payout</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-slate-700">ESOPs / RSUs (Per Year)</td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800">
                            {formatLpa(selectedOffer.offeredEsopPerYearLpa)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">4-yr standard vest</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-slate-700">Joining / Sign-on Bonus</td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800">
                            {formatLpa(selectedOffer.offeredJoiningBonusLpa)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">First-month payout</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-slate-700">Relocation Allowance</td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800">
                            {formatLpa(selectedOffer.relocationAllowanceLpa)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">
                            {relocating ? `Est. move ${formatInr(reloCost)}` : 'Same city'}
                          </td>
                        </tr>
                        <tr className="bg-slate-50 font-semibold">
                          <td className="px-4 py-3 text-slate-950">Total First-Year Package</td>
                          <td className="px-4 py-3 text-right font-mono-tabular text-sm text-slate-950">
                            {formatLpa(offerSalary.totalFirstYearLpa)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-tabular text-emerald-700">
                            {formatSignedPct(selectedOffer.hikeTotalPct)} total
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Monthly In-Hand & Real Savings Comparison */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <div className="text-[11px] text-slate-500">Monthly In-Hand</div>
                      <div className="mt-0.5 font-mono-tabular text-base font-bold text-slate-950">
                        {formatInr(offerSalary.monthlyInHandInr)}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[11px] font-medium text-emerald-700">
                        {offerSalary.monthlyInHandInr >= currentSalary.monthlyInHandInr ? '+' : ''}
                        {formatInr(offerSalary.monthlyInHandInr - currentSalary.monthlyInHandInr)}/mo
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <div className="text-[11px] text-slate-500">
                        {selectedOffer.city} Rent &amp; Living
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-base font-bold text-slate-950">
                        {formatInr(offerExpenses.totalInr)}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                        vs {formatInr(currentExpenses.totalInr)} in {profile.currentCity}
                      </div>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                        Net Monthly Savings
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-base font-bold text-emerald-950">
                        {formatInr(offerSalary.monthlyInHandInr - offerExpenses.totalInr)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-emerald-800">
                        After New Tax Regime &amp; PF
                      </div>
                    </div>
                  </div>

                  {/* HR Negotiation Status & Controls */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-xs">
                    <div className="flex items-start gap-2">
                      <Handshake className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            Salary Negotiation ({selectedOffer.negotiationAttempts}/
                            {selectedOffer.maxNegotiations} used)
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {selectedOffer.bondSummary}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-slate-600">
                          {selectedOffer.negotiationNote}
                        </p>

                        {selectedOffer.status === 'Active' &&
                          selectedOffer.negotiationAttempts < selectedOffer.maxNegotiations && (
                            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                              <label className="space-y-1">
                                <span className="block text-[11px] font-medium text-slate-700">
                                  Requested Fixed (LPA)
                                </span>
                                <input
                                  type="number"
                                  step="0.5"
                                  min={selectedOffer.offeredFixedLpa}
                                  value={defaultAskFixed}
                                  onChange={(e) => setAskFixed(e.target.value)}
                                  className="h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 font-mono-tabular text-xs text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="block text-[11px] font-medium text-slate-700">
                                  Joining Bonus (LPA)
                                </span>
                                <input
                                  type="number"
                                  step="0.2"
                                  min={selectedOffer.offeredJoiningBonusLpa}
                                  value={defaultAskBonus}
                                  onChange={(e) => setAskBonus(e.target.value)}
                                  className="h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 font-mono-tabular text-xs text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                                />
                              </label>
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const rf = parseFloat(defaultAskFixed) || selectedOffer.offeredFixedLpa;
                                    const rb = parseFloat(defaultAskBonus) || selectedOffer.offeredJoiningBonusLpa;
                                    onNegotiate(selectedOffer.id, rf, rb);
                                    setAskFixed('');
                                    setAskBonus('');
                                  }}
                                  className="h-8 w-full cursor-pointer rounded-md border border-sky-600 bg-white px-3 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50"
                                >
                                  Send Counter-Ask
                                </button>
                              </div>
                            </div>
                          )}
                      </div>
                    </div>
                  </div>

                  {/* Accept / Buyout / Decline Actions */}
                  {selectedOffer.status === 'Active' ? (
                    <div className="space-y-3 border-t border-slate-200 pt-4">
                      {profile.noticePeriodDays > 15 && profile.buyoutAvailable && (
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={useBuyout}
                            onChange={(e) => setUseBuyout(e.target.checked)}
                            className="mt-0.5 h-3.5 w-3.5 accent-sky-600"
                          />
                          <div>
                            <div className="font-semibold text-slate-900">
                              Request Notice Period Buyout (Join in 15 days instead of{' '}
                              {profile.noticePeriodDays} days)
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {selectedOffer.buyoutReimbursed
                                ? `Reimbursed 100% by ${selectedOffer.company}!`
                                : `Estimated buyout cost from savings: ${formatInr(buyoutCostInr)}.`}
                            </div>
                          </div>
                        </label>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onDeclineOffer(selectedOffer.id)}
                          className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Decline Offer
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcceptOffer(selectedOffer.id, useBuyout)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                        >
                          <FileSignature className="h-4 w-4" aria-hidden="true" />
                          Accept Offer &amp; Resign ({useBuyout ? '15d' : `${profile.noticePeriodDays}d`} Notice)
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Accepting submits your resignation at {profile.currentCompany}, declines
                        other pending offers, and begins your notice period (valid until{' '}
                        {formatSimMonth(currentMonthIndex + 2)}).
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                      Status: <strong className="text-slate-950">{selectedOffer.status}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
