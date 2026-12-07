import React, { useState, useEffect } from 'react';
import { Plus, Minus, ShieldCheck, Download } from 'lucide-react';
import { api, generateIdempotencyKey } from '../services/apiClient';
import { SavingsAccount, Transaction } from '../types';

interface AccountsPageProps {
  refreshKey: number;
  onOpenDeposit: () => void;
  onDataMutated: () => void;
}

export const AccountsPage: React.FC<AccountsPageProps> = ({ refreshKey, onOpenDeposit, onDataMutated }) => {
  const [accounts, setAccounts] = useState<SavingsAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  // Withdraw Modal State
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawCategory, setWithdrawCategory] = useState('Shopping');
  const [withdrawDescription, setWithdrawDescription] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [withdrawKey, setWithdrawKey] = useState('');

  useEffect(() => {
    loadAccounts();
  }, [refreshKey]);

  useEffect(() => {
    if (selectedAccountId) {
      loadTransactions(selectedAccountId, selectedCategory);
    }
  }, [selectedAccountId, selectedCategory, refreshKey]);

  async function loadAccounts() {
    try {
      const accs = await api.get<SavingsAccount[]>('/accounts');
      setAccounts(accs);
      if (accs.length > 0 && (!selectedAccountId || !accs.some((a) => a.id === selectedAccountId))) {
        setSelectedAccountId(accs[0].id);
      }
    } catch (err) {
      console.error('Failed to load accounts', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadTransactions(accountId: string, category: string) {
    try {
      const txs = await api.get<Transaction[]>(
        `/accounts/${accountId}/transactions${category !== 'All' ? `?category=${encodeURIComponent(category)}` : ''}`
      );
      setTransactions(txs);
    } catch (err) {
      console.error('Failed to load transactions', err);
    }
  }

  const openWithdrawModal = () => {
    setWithdrawError(null);
    setWithdrawKey(generateIdempotencyKey());
    setWithdrawModalOpen(true);
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId || submitting) return;
    setWithdrawError(null);
    const amt = Number(withdrawAmount);
    if (!amt || amt <= 0) {
      setWithdrawError('Please enter a valid positive withdrawal amount.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(
        `/accounts/${selectedAccountId}/withdraw`,
        {
          amount: amt,
          category: withdrawCategory,
          description: withdrawDescription || 'Client Simulated Withdrawal',
        },
        withdrawKey
      );
      setWithdrawModalOpen(false);
      setWithdrawAmount('');
      setWithdrawDescription('');
      await loadAccounts();
      await loadTransactions(selectedAccountId, selectedCategory);
      onDataMutated();
    } catch (err: any) {
      setWithdrawError(err.message || 'Withdrawal failed. Check available balance.');
      setWithdrawKey(generateIdempotencyKey());
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const activeAcc = accounts.find((a) => a.id === selectedAccountId);
    const headers = ['Reference', 'Date', 'Type', 'Category', 'Description', 'Amount', 'BalanceAfter', 'Status'];
    const rows = transactions.map((t) => [
      t.transactionReference,
      t.transactionDate,
      t.type,
      t.category,
      `"${(t.description || '').replace(/"/g, '""')}"`,
      t.amount.toFixed(2),
      t.balanceAfter.toFixed(2),
      t.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `VaultBank_Statement_${activeAcc?.accountNumber || 'Account'}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const categories = ['All', 'Salary', 'Shopping', 'Travel', 'Food', 'Utilities', 'Transfers'];
  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || accounts[0];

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
          <span className="text-xs uppercase tracking-widest text-stone-muted">Banking Core</span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Savings Reserves &amp; Accounts</h1>
          <p className="text-sm text-stone-muted mt-1">Select any account below to inspect its audited ledger, deposit, or withdraw.</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openWithdrawModal}
            className="px-4 py-2 rounded-xl btn-gold-outline text-xs font-semibold flex items-center gap-1.5"
          >
            <Minus className="w-3.5 h-3.5" /> Withdraw
          </button>
          <button
            type="button"
            onClick={onOpenDeposit}
            className="px-4 py-2 rounded-xl btn-gold text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> Deposit
          </button>
        </div>
      </div>

      {/* Account Selector Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 tabular-nums">
        {accounts.map((acc) => {
          const isSelected = acc.id === selectedAccountId;
          return (
            <button
              type="button"
              key={acc.id}
              onClick={() => setSelectedAccountId(acc.id)}
              className={`glass-panel p-6 rounded-2xl relative space-y-4 text-left transition ${
                isSelected ? 'ring-2 ring-champagne border-gold-bright' : 'hover:border-champagne'
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-mono text-stone-muted">{acc.accountNumber}</span>
                  <h3 className="text-xl font-serif font-bold text-ivory mt-0.5">{acc.accountType}</h3>
                </div>
                <div className="flex items-center gap-2">
                  {isSelected && (
                    <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-champagne/20 text-champagne border border-gold-subtle">
                      Selected
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-success/15 text-success border border-success/30">
                    {acc.status}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <span className="text-xs text-stone-muted block">Total Ledger Balance</span>
                <div className="text-3xl font-serif font-bold text-champagne">
                  ₹{acc.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-gold-subtle text-xs">
                <div>
                  <span className="text-stone-muted block">Available to Spend / Lock</span>
                  <span className="text-ivory font-bold text-sm">
                    ₹{acc.availableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-stone-muted block">Earmarked in Goals</span>
                  <span className="text-champagne font-bold text-sm">
                    ₹{acc.earmarkedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Transaction History Ledger */}
      <div className="glass-panel p-6 rounded-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gold-subtle">
          <div>
            <h3 className="text-2xl font-serif font-bold text-ivory">
              Account Ledger {selectedAccount ? `· ${selectedAccount.accountNumber}` : ''}
            </h3>
            <p className="text-xs text-stone-muted">Every debit and credit is logged atomically with running ledger balance.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition ${
                    selectedCategory === cat
                      ? 'btn-pill-active shadow-sm'
                      : 'bg-charcoal text-stone-muted hover:text-ivory border border-gold-subtle'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={transactions.length === 0}
              className="px-3 py-1.5 rounded-lg btn-gold-outline text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-gold-subtle text-stone-muted uppercase tracking-wider">
                <th className="pb-3">Reference / Date</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Description</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3 text-right">Balance After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-stone-muted">
              {transactions.map((txn) => {
                const isDeposit = txn.type === 'Deposit' || txn.type === 'FDSettlement' || txn.type === 'InterestCredit';
                return (
                  <tr key={txn.id} className="hover:bg-charcoal/70 transition">
                    <td className="py-3 pr-3">
                      <div className="font-mono text-ivory font-medium">{txn.transactionReference}</div>
                      <div className="text-[10px] text-stone-muted">{new Date(txn.transactionDate).toLocaleString()}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="px-2 py-0.5 rounded bg-charcoal border border-gold-subtle text-ivory">
                        {txn.category}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-ivory font-medium max-w-xs truncate">{txn.description}</td>
                    <td className="py-3 pr-3">
                      <span className="text-[10px] text-success font-semibold flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> {txn.status}
                      </span>
                    </td>
                    <td className={`py-3 text-right font-semibold text-sm ${isDeposit ? 'text-success' : 'text-ivory'}`}>
                      {isDeposit ? '+' : '-'}₹{txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 text-right font-serif text-champagne font-bold text-sm">
                      ₹{txn.balanceAfter.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-stone-muted">
                    No transactions match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Withdraw Modal */}
      {withdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl border-gold-bright space-y-4 shadow-2xl">
            <h3 className="text-xl font-serif font-bold text-ivory">Withdraw Funds</h3>
            <p className="text-xs text-stone-muted">
              Deducting from <strong className="text-ivory">{selectedAccount?.accountNumber}</strong> (Available: ₹{selectedAccount?.availableBalance.toLocaleString('en-IN')}).
            </p>

            {withdrawError && (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {withdrawError}
              </div>
            )}

            <form onSubmit={handleWithdraw} className="space-y-4">
              <div>
                <label className="text-xs text-stone-muted block mb-1">Withdrawal Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="1000000"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="e.g. 15000"
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label className="text-xs text-stone-muted block mb-1">Category</label>
                <select
                  value={withdrawCategory}
                  onChange={(e) => setWithdrawCategory(e.target.value)}
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                >
                  <option value="Shopping">Shopping</option>
                  <option value="Travel">Travel</option>
                  <option value="Food">Food &amp; Dining</option>
                  <option value="Utilities">Utilities &amp; Tech</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-stone-muted block mb-1">Description</label>
                <input
                  type="text"
                  value={withdrawDescription}
                  onChange={(e) => setWithdrawDescription(e.target.value)}
                  placeholder="e.g. Technology Equipment Purchase"
                  className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setWithdrawModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl btn-gold text-xs font-semibold"
                >
                  {submitting ? 'Processing...' : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
