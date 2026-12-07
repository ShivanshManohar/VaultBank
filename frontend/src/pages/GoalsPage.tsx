import React, { useState, useEffect } from 'react';
import { Plus, Minus, Info, Calendar, ExternalLink, Download } from 'lucide-react';
import { api, generateIdempotencyKey } from '../services/apiClient';
import { SavingsGoal, SavingsAccount } from '../types';
import { getGoogleCalendarUrl, downloadIcsFile } from '../utils/googleCalendar';

interface GoalsPageProps {
  refreshKey: number;
  onDataMutated: () => void;
}

export const GoalsPage: React.FC<GoalsPageProps> = ({ refreshKey, onDataMutated }) => {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [accounts, setAccounts] = useState<SavingsAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Allocate / Release Modal
  const [actionGoal, setActionGoal] = useState<SavingsGoal | null>(null);
  const [actionMode, setActionMode] = useState<'allocate' | 'release'>('allocate');
  const [actionAmount, setActionAmount] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionKey, setActionKey] = useState('');

  // Create Goal Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Emergency Fund');
  const [newTarget, setNewTarget] = useState(100000);
  const [newInitialAlloc, setNewInitialAlloc] = useState(10000);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createKey, setCreateKey] = useState('');

  useEffect(() => {
    loadGoals();
  }, [refreshKey]);

  async function loadGoals() {
    try {
      const [goalList, accList] = await Promise.all([
        api.get<SavingsGoal[]>('/goals'),
        api.get<SavingsAccount[]>('/accounts'),
      ]);
      setGoals(goalList);
      setAccounts(accList);
      if (accList.length > 0 && !selectedAccountId) {
        setSelectedAccountId(accList[0].id);
      }
    } catch (err) {
      console.error('Failed to load goals', err);
    } finally {
      setLoading(false);
    }
  }

  const openActionModal = (goal: SavingsGoal, mode: 'allocate' | 'release') => {
    setActionGoal(goal);
    setActionMode(mode);
    setActionAmount('');
    setActionError(null);
    setActionKey(generateIdempotencyKey());
  };

  const handleGoalAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionGoal || actionSubmitting) return;
    setActionError(null);
    const amt = Number(actionAmount);
    if (!amt || amt <= 0) {
      setActionError('Enter a valid positive amount.');
      return;
    }

    setActionSubmitting(true);
    try {
      if (actionMode === 'allocate') {
        await api.post(`/goals/${actionGoal.id}/allocate`, { amount: amt, notes: 'Client UI earmark allocation' }, actionKey);
      } else {
        await api.post(`/goals/${actionGoal.id}/release?amount=${amt}`, undefined, actionKey);
      }
      setActionGoal(null);
      setActionAmount('');
      await loadGoals();
      onDataMutated();
    } catch (err: any) {
      setActionError(err.message || 'Operation failed. Check balance constraints.');
      setActionKey(generateIdempotencyKey());
    } finally {
      setActionSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setCreateError(null);
    setCreateKey(generateIdempotencyKey());
    if (accounts.length > 0 && !selectedAccountId) setSelectedAccountId(accounts[0].id);
    setCreateOpen(true);
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSubmitting) return;
    setCreateError(null);
    setCreateSubmitting(true);
    try {
      await api.post(
        '/goals',
        {
          accountId: selectedAccountId || accounts[0]?.id,
          title: newTitle,
          category: newCategory,
          targetAmount: newTarget,
          initialAllocation: newInitialAlloc,
          targetDate: new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString(),
        },
        createKey
      );
      setCreateOpen(false);
      setNewTitle('');
      await loadGoals();
      onDataMutated();
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create savings goal.');
      setCreateKey(generateIdempotencyKey());
    } finally {
      setCreateSubmitting(false);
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
          <span className="text-xs uppercase tracking-widest text-stone-muted">Wealth Preservation</span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Savings Goals &amp; Earmarks</h1>
          <p className="text-sm text-stone-muted mt-1">Virtual reservations that protect available liquidity without inflating ledger balances.</p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 rounded-xl btn-gold text-xs font-semibold flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Create New Goal
        </button>
      </div>

      {/* Accounting Invariant Callout */}
      <div className="glass-panel p-4 rounded-xl border-l-4 border-l-champagne flex items-start gap-3 text-xs text-stone-muted">
        <Info className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
        <p>
          <strong className="text-ivory">Accounting Invariant (VB-POL-03): </strong>
          Goal allocations reserve Available Balance on your linked account while your actual Ledger Balance stays untouched.
          Release earmarked funds anytime to restore spending/FD liquidity immediately.
        </p>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 tabular-nums">
        {goals.map((goal) => {
          const calPayload = {
            title: `VaultBank Goal Target: ${goal.title} (Target: ₹${goal.targetAmount.toLocaleString('en-IN')})`,
            description: `Target date for savings goal "${goal.title}". Earmarked: ₹${goal.allocatedAmount.toLocaleString('en-IN')} of ₹${goal.targetAmount.toLocaleString('en-IN')} (${goal.progressPercentage}% funded).`,
            startDate: goal.targetDate,
          };

          return (
            <div key={goal.id} className="glass-panel p-6 rounded-2xl relative space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs uppercase tracking-wider text-stone-muted">{goal.category}</span>
                  <h3 className="text-xl font-serif font-bold text-ivory mt-0.5">{goal.title}</h3>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${
                  goal.status === 'Achieved'
                    ? 'bg-success/15 text-success border-success/30'
                    : 'bg-champagne/15 text-champagne border-gold-subtle'
                }`}>
                  {goal.status}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-baseline">
                  <span className="text-2xl font-serif font-bold text-champagne">
                    ₹{goal.allocatedAmount.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-stone-muted">
                    of ₹{goal.targetAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="w-full bg-[var(--progress-track)] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-champagne-light to-champagne h-full rounded-full transition-all duration-500"
                    style={{ width: `${goal.progressPercentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-stone-muted pt-1">
                  <span>{goal.progressPercentage}% Funded</span>
                  <span>₹{goal.remainingAmount.toLocaleString('en-IN')} Remaining</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-charcoal border border-gold-subtle text-xs flex justify-between items-center">
                <span className="text-stone-muted">Earmarked on:</span>
                <span className="text-ivory font-mono">{goal.accountNumber}</span>
              </div>

              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openActionModal(goal, 'allocate')}
                    className="py-2 rounded-xl btn-gold text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Allocate
                  </button>
                  <button
                    type="button"
                    disabled={goal.allocatedAmount <= 0}
                    onClick={() => openActionModal(goal, 'release')}
                    className="py-2 rounded-xl btn-gold-outline text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-45"
                  >
                    <Minus className="w-3.5 h-3.5" /> Release
                  </button>
                </div>

                <div className="flex gap-2">
                  <a
                    href={getGoogleCalendarUrl(calPayload)}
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
                    onClick={() => downloadIcsFile(calPayload)}
                    className="px-3 py-2 rounded-xl btn-gold-outline text-xs font-semibold flex items-center gap-1"
                    title="Download .ics Calendar Reminder"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.ICS</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Allocate / Release Modal */}
      {actionGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl border-gold-bright space-y-4 shadow-2xl">
            <h3 className="text-xl font-serif font-bold text-ivory">
              {actionMode === 'allocate' ? 'Allocate Virtual Funds' : 'Release Earmarked Funds'}
            </h3>
            <p className="text-xs text-stone-muted">
              {actionMode === 'allocate'
                ? `Reserving funds for "${actionGoal.title}". Available balance decreases; ledger balance stays untouched.`
                : `Releasing funds from "${actionGoal.title}" (Currently allocated: ₹${actionGoal.allocatedAmount.toLocaleString('en-IN')}) back to available liquidity.`}
            </p>

            {actionError && (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {actionError}
              </div>
            )}

            <form onSubmit={handleGoalAction} className="space-y-4">
              <div>
                <label className="text-xs text-stone-muted block mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={actionMode === 'allocate' ? '100' : '1'}
                  max={actionMode === 'release' ? actionGoal.allocatedAmount : 1000000}
                  value={actionAmount}
                  onChange={(e) => setActionAmount(e.target.value)}
                  placeholder="e.g. 10000"
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActionGoal(null)}
                  className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="flex-1 py-2.5 rounded-xl btn-gold text-xs font-semibold"
                >
                  {actionSubmitting ? 'Updating...' : actionMode === 'allocate' ? 'Confirm Earmark' : 'Confirm Release'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Goal Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl border-gold-bright space-y-4 shadow-2xl">
            <h3 className="text-xl font-serif font-bold text-ivory">Create Savings Goal</h3>
            <p className="text-xs text-stone-muted">Establish a virtual reserve target linked to a savings account.</p>

            {createError && (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label className="text-xs text-stone-muted block mb-1">Linked Account</label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} (Avail: ₹{acc.availableBalance.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-stone-muted block mb-1">Goal Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Education Reserve"
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label className="text-xs text-stone-muted block mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                >
                  <option value="Emergency Fund">Emergency Fund</option>
                  <option value="Travel">Travel</option>
                  <option value="Tech">Technology</option>
                  <option value="Education">Education</option>
                  <option value="General">General Savings</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-muted block mb-1">Target Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1000"
                    value={newTarget}
                    onChange={(e) => setNewTarget(Number(e.target.value))}
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-muted block mb-1">Initial Earmark (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newInitialAlloc}
                    onChange={(e) => setNewInitialAlloc(Number(e.target.value))}
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="flex-1 py-2.5 rounded-xl btn-gold text-xs font-semibold"
                >
                  {createSubmitting ? 'Creating...' : 'Establish Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
