import React, { useState, useEffect } from 'react';
import { Plus, ShieldAlert, Calendar, ExternalLink, Download } from 'lucide-react';
import { api, generateIdempotencyKey } from '../services/apiClient';
import { FixedDeposit, PrematureWithdrawalPreview, SavingsAccount } from '../types';
import { getGoogleCalendarUrl, downloadIcsFile } from '../utils/googleCalendar';

interface FixedDepositsPageProps {
  refreshKey: number;
  initialBookParams?: { amount: number; tenureMonths: number; rate: number } | null;
  onClearBookParams: () => void;
  onDataMutated: () => void;
}

export const FixedDepositsPage: React.FC<FixedDepositsPageProps> = ({
  refreshKey,
  initialBookParams,
  onClearBookParams,
  onDataMutated,
}) => {
  const [fds, setFds] = useState<FixedDeposit[]>([]);
  const [accounts, setAccounts] = useState<SavingsAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Create FD Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [createPrincipal, setCreatePrincipal] = useState(50000);
  const [createTenure, setCreateTenure] = useState(24);
  const [createRate, setCreateRate] = useState(7.25);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createKey, setCreateKey] = useState('');

  // Premature Liquidation Modal (backed by real /premature-preview endpoint)
  const [liquidateFd, setLiquidateFd] = useState<FixedDeposit | null>(null);
  const [liquidationPreview, setLiquidationPreview] = useState<PrematureWithdrawalPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [liquidateLoading, setLiquidateLoading] = useState(false);
  const [liquidateError, setLiquidateError] = useState<string | null>(null);
  const [liquidateKey, setLiquidateKey] = useState('');

  useEffect(() => {
    loadPortfolio();
  }, [refreshKey]);

  useEffect(() => {
    if (initialBookParams) {
      setCreatePrincipal(initialBookParams.amount);
      setCreateTenure(initialBookParams.tenureMonths);
      setCreateRate(initialBookParams.rate);
      setCreateKey(generateIdempotencyKey());
      setCreateModalOpen(true);
      onClearBookParams();
    }
  }, [initialBookParams]);

  async function loadPortfolio() {
    try {
      const [fdList, accList] = await Promise.all([
        api.get<FixedDeposit[]>('/fds'),
        api.get<SavingsAccount[]>('/accounts'),
      ]);
      setFds(fdList);
      setAccounts(accList);
      if (accList.length > 0 && !sourceAccountId) {
        setSourceAccountId(accList[0].id);
      }
    } catch (err) {
      console.error('Failed to load fixed deposits', err);
    } finally {
      setLoading(false);
    }
  }

  const openCreateModal = () => {
    setCreateError(null);
    setCreateKey(generateIdempotencyKey());
    if (accounts.length > 0 && !sourceAccountId) setSourceAccountId(accounts[0].id);
    setCreateModalOpen(true);
  };

  const handleCreateFD = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSubmitting) return;
    setCreateError(null);
    setCreateSubmitting(true);
    try {
      await api.post(
        '/fds',
        {
          sourceAccountId: sourceAccountId || accounts[0]?.id,
          principalAmount: createPrincipal,
          tenureMonths: createTenure,
          interestRate: createRate,
          compoundingFrequency: 'Quarterly',
        },
        createKey
      );
      setCreateModalOpen(false);
      await loadPortfolio();
      onDataMutated();
    } catch (err: any) {
      setCreateError(err.message || 'Failed to book term deposit.');
      setCreateKey(generateIdempotencyKey());
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openLiquidationModal = async (fd: FixedDeposit) => {
    setLiquidateFd(fd);
    setLiquidationPreview(null);
    setLiquidateError(null);
    setLiquidateKey(generateIdempotencyKey());
    setPreviewLoading(true);
    try {
      const preview = await api.get<PrematureWithdrawalPreview>(`/fds/${fd.id}/premature-preview`);
      setLiquidationPreview(preview);
    } catch (err: any) {
      setLiquidateError(err.message || 'Could not compute liquidation preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleExecuteLiquidation = async () => {
    if (!liquidateFd || liquidateLoading) return;
    setLiquidateLoading(true);
    setLiquidateError(null);
    try {
      await api.post(`/fds/${liquidateFd.id}/premature-withdraw`, undefined, liquidateKey);
      setLiquidateFd(null);
      setLiquidationPreview(null);
      await loadPortfolio();
      onDataMutated();
    } catch (err: any) {
      setLiquidateError(err.message || 'Premature liquidation failed.');
      setLiquidateKey(generateIdempotencyKey());
    } finally {
      setLiquidateLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-stone-muted">
        <div className="w-8 h-8 border-2 border-champagne border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-gold-subtle">
        <div>
          <span className="text-xs uppercase tracking-widest text-stone-muted">Fixed Income Portfolio</span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Fixed Deposits Portfolio</h1>
          <p className="text-sm text-stone-muted mt-1">Guaranteed quarterly compounding governed by institutional banking policies.</p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 rounded-xl btn-gold text-xs font-semibold flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Open Term Deposit
        </button>
      </div>

      {/* Portfolio Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 tabular-nums">
        {fds.map((fd) => {
          const isActive = fd.status === 'Active';
          const calendarPayload = {
            title: `VaultBank FD Maturity: ${fd.fdNumber} (₹${fd.expectedMaturityAmount.toLocaleString('en-IN')})`,
            description: `Maturity settlement for term deposit ${fd.fdNumber}. Principal ₹${fd.principalAmount.toLocaleString('en-IN')} with ₹${fd.expectedTotalInterest.toLocaleString('en-IN')} compound interest. Auto-credits to ${fd.sourceAccountNumber || 'linked reserve'}.`,
            startDate: fd.maturityDate,
          };

          return (
            <div
              key={fd.id}
              className={`glass-panel p-6 rounded-2xl relative space-y-4 ${!isActive ? 'opacity-75' : ''}`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-mono text-stone-muted">{fd.fdNumber}</span>
                  <div className="text-2xl font-serif font-bold text-champagne mt-0.5">
                    ₹{fd.principalAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${
                    isActive
                      ? 'bg-success/15 text-success border-success/30'
                      : 'bg-charcoal text-stone-muted border-gold-subtle'
                  }`}
                >
                  {fd.status}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-stone-muted">
                  <span>Progress to Maturity</span>
                  <span className="text-champagne font-semibold">{fd.progressPercentage}%</span>
                </div>
                <div className="w-full bg-[var(--progress-track)] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-champagne-light to-champagne h-full rounded-full transition-all duration-500"
                    style={{ width: `${fd.progressPercentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-stone-muted pt-1">
                  <span>Start: {new Date(fd.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  <span>Matures: {new Date(fd.maturityDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-charcoal border border-gold-subtle text-xs">
                <div>
                  <span className="text-stone-muted block">Contract Rate</span>
                  <span className="text-ivory font-semibold">{fd.interestRate}% {fd.compoundingFrequency}</span>
                </div>
                <div>
                  <span className="text-stone-muted block">Tenure</span>
                  <span className="text-ivory font-semibold">{(fd.tenureMonths / 12).toFixed(fd.tenureMonths % 12 === 0 ? 0 : 1)} Yrs ({fd.tenureMonths} Mo)</span>
                </div>
                <div>
                  <span className="text-stone-muted block">Accrued to Date</span>
                  <span className="text-success font-semibold">+₹{fd.accruedInterest.toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-stone-muted block">Maturity Payout</span>
                  <span className="text-champagne font-bold">₹{fd.expectedMaturityAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {isActive ? (
                <div className="space-y-2 pt-1">
                  <div className="flex gap-2">
                    <a
                      href={getGoogleCalendarUrl(calendarPayload)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-3 rounded-xl btn-gold-outline text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-champagne" />
                      <span>Google Calendar</span>
                      <ExternalLink className="w-3 h-3 text-stone-muted" />
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadIcsFile(calendarPayload)}
                      title="Download .ics file for Outlook or Apple Calendar"
                      className="px-3 py-2 rounded-xl btn-gold-outline text-xs font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.ICS</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openLiquidationModal(fd)}
                    className="w-full py-2 rounded-xl border border-burgundy/50 text-burgundy text-xs font-semibold hover:bg-burgundy/10 transition"
                  >
                    Premature Liquidation Preview
                  </button>
                </div>
              ) : (
                <div className="text-center text-xs text-stone-muted py-1 border-t border-gold-subtle pt-2">
                  Settled Amount: <strong className="text-ivory">₹{fd.actualSettledAmount.toLocaleString('en-IN')}</strong>
                  {fd.penaltyDeducted > 0 && ` (Penalty: ₹${fd.penaltyDeducted.toLocaleString('en-IN')})`}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Book New FD Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-2xl border-gold-bright space-y-5 shadow-2xl">
            <h3 className="text-2xl font-serif font-bold text-ivory">Book Fixed Deposit</h3>
            <p className="text-xs text-stone-muted">
              Principal is transferred atomically from your selected savings account. Quarterly compounding applies.
            </p>

            {createError && (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateFD} className="space-y-4">
              <div>
                <label className="text-xs text-stone-muted block mb-1">Funding Savings Account</label>
                <select
                  value={sourceAccountId}
                  onChange={(e) => setSourceAccountId(e.target.value)}
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} — {acc.accountType} (Avail: ₹{acc.availableBalance.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-stone-muted block mb-1">Principal Amount (₹)</label>
                <input
                  type="number"
                  min="5000"
                  max="10000000"
                  step="1000"
                  value={createPrincipal}
                  onChange={(e) => setCreatePrincipal(Number(e.target.value))}
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-stone-muted block mb-1">Tenure (Months)</label>
                  <select
                    value={createTenure}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setCreateTenure(m);
                      setCreateRate(m >= 60 ? 7.75 : m >= 36 ? 7.5 : m >= 24 ? 7.25 : 6.8);
                    }}
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  >
                    <option value={12}>12 Months (1 Year)</option>
                    <option value={24}>24 Months (2 Years)</option>
                    <option value={36}>36 Months (3 Years)</option>
                    <option value={60}>60 Months (5 Years)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-stone-muted block mb-1">Applicable Rate</label>
                  <input
                    type="text"
                    disabled
                    value={`${createRate}% Quarterly`}
                    className="w-full bg-charcoal border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-champagne font-semibold cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-charcoal border border-gold-subtle text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-stone-muted">Contract Duration:</span>
                  <span className="text-ivory font-medium">{(createTenure / 12).toFixed(1)} Years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-muted">Maturity Date:</span>
                  <span className="text-ivory font-medium">
                    {new Date(Date.now() + createTenure * 30.4375 * 24 * 3600 * 1000).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gold-subtle pt-1.5 text-sm font-serif">
                  <span className="text-ivory font-bold">Estimated Maturity Payout:</span>
                  <span className="text-champagne font-bold">
                    ₹{Math.round(createPrincipal * Math.pow(1 + (createRate / 100) / 4, 4 * (createTenure / 12))).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="flex-1 py-2.5 rounded-xl btn-gold text-xs font-semibold"
                >
                  {createSubmitting ? 'Booking...' : 'Confirm & Fund FD'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Premature Liquidation Modal */}
      {liquidateFd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl border-burgundy/60 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-burgundy">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="text-xl font-serif font-bold text-ivory">Premature Liquidation Preview</h3>
            </div>

            {previewLoading ? (
              <div className="py-8 flex justify-center">
                <div className="w-6 h-6 border-2 border-champagne border-t-transparent rounded-full animate-spin" />
              </div>
            ) : liquidateError ? (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {liquidateError}
              </div>
            ) : liquidationPreview && (
              <>
                <p className="text-xs text-stone-muted leading-relaxed">
                  Under Bank Policy <strong className="text-ivory">VB-POL-02</strong>, premature closure deducts a{' '}
                  <strong className="text-ivory">{liquidationPreview.penaltyRate}% penalty</strong> from the contractual rate (
                  {liquidationPreview.contractRate}% → {liquidationPreview.effectiveRate}%) across {liquidationPreview.elapsedMonths} elapsed months.
                </p>

                <div className="p-4 rounded-xl bg-charcoal border border-gold-subtle space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-stone-muted">Protected Principal:</span>
                    <span className="text-ivory font-medium">₹{liquidationPreview.principal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-muted">Standard Gross Interest:</span>
                    <span className="text-success font-medium">+₹{liquidationPreview.standardGrossInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-muted">Penalty Deduction ({liquidationPreview.penaltyRate}%):</span>
                    <span className="text-burgundy font-medium">-₹{liquidationPreview.penaltyDeduction.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between border-t border-gold-subtle pt-2 text-sm font-serif">
                    <span className="text-ivory font-bold">Net Payable Proceeds:</span>
                    <span className="text-champagne font-bold text-base">
                      ₹{liquidationPreview.netPayableProceeds.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLiquidateFd(null)}
                className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
              >
                Keep Active
              </button>
              <button
                type="button"
                disabled={liquidateLoading || previewLoading || !liquidationPreview}
                onClick={handleExecuteLiquidation}
                className="flex-1 py-2.5 rounded-xl btn-danger text-xs font-semibold"
              >
                {liquidateLoading ? 'Settling...' : 'Confirm Liquidation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
