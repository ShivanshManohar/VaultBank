import React, { useEffect, useState } from 'react';
import { TrendingUp, Shield, Clock, Target, ArrowUpRight, ArrowDownLeft, AlertCircle } from 'lucide-react';
import { api } from '../services/apiClient';
import { FinancialOverview, MonthlyPulse, Transaction, FixedDeposit, SavingsAccount, UserProfile } from '../types';

interface DashboardPageProps {
  currentUser: UserProfile | null;
  refreshKey: number;
  onNavigate: (tab: string) => void;
  onOpenDeposit: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  currentUser,
  refreshKey,
  onNavigate,
  onOpenDeposit,
}) => {
  const [overview, setOverview] = useState<FinancialOverview | null>(null);
  const [pulse, setPulse] = useState<MonthlyPulse | null>(null);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [activeFds, setActiveFds] = useState<FixedDeposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const [ov, pl, accounts, fds] = await Promise.all([
          api.get<FinancialOverview>('/intelligence/overview'),
          api.get<MonthlyPulse>('/intelligence/monthly-pulse'),
          api.get<SavingsAccount[]>('/accounts'),
          api.get<FixedDeposit[]>('/fds'),
        ]);
        if (!active) return;
        setOverview(ov);
        setPulse(pl);
        setActiveFds(fds.filter((f: FixedDeposit) => f.status === 'Active'));

        if (accounts.length > 0) {
          const txs = await api.get<Transaction[]>(`/accounts/${accounts[0].id}/transactions?limit=5`);
          if (active) setRecentTxns(txs.slice(0, 5));
        } else {
          setRecentTxns([]);
        }
      } catch (err: any) {
        if (active) setError(err?.message || 'Unable to load financial overview.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [refreshKey, currentUser?.customerId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-stone-muted">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-champagne border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Loading VaultBank portfolio...</p>
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-panel p-6 rounded-2xl flex items-start gap-3 text-sm text-ivory">
          <AlertCircle className="w-5 h-5 text-burgundy shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif text-lg font-bold">Session Sign-In Required</h3>
            <p className="text-stone-muted text-xs mt-1">{error || 'Please sign in to inspect your portfolio.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const firstName = currentUser?.fullName ? currentUser.fullName.split(' ')[0] : 'Client';
  const customerRef = currentUser?.customerNumber || 'VB-CUST-104921';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-gold-subtle">
        <div>
          <span className="text-xs uppercase tracking-widest text-stone-muted">Client Financial Overview</span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Welcome back, {firstName}.</h1>
          <p className="text-sm text-stone-muted mt-1">Primary Client ID: <span className="font-mono text-ivory">{customerRef}</span></p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="px-4 py-2 rounded-xl btn-gold-outline text-xs font-semibold"
          >
            Launch Growth Simulator
          </button>
          <button
            type="button"
            onClick={onOpenDeposit}
            className="px-4 py-2 rounded-xl btn-gold text-xs font-semibold shadow-sm"
          >
            Deposit Funds
          </button>
        </div>
      </div>

      {/* Monthly Financial Pulse Banner */}
      {pulse && (
        <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-champagne flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-champagne/15 border border-gold-subtle flex items-center justify-center text-champagne shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-champagne font-semibold">Monthly Financial Pulse</div>
              <p className="text-sm text-ivory mt-0.5">{pulse.editorialNarrative}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm shrink-0 tabular-nums">
            <div>
              <span className="text-xs text-stone-muted block">Inflows</span>
              <span className="text-success font-semibold">+₹{pulse.totalDeposits.toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="text-xs text-stone-muted block">Net Savings Rate</span>
              <span className="text-champagne font-bold">{pulse.savingsRatePercentage}%</span>
            </div>
          </div>
        </div>
      )}

      {/* 4 Foundational Wealth Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 tabular-nums">
        <div className="glass-panel p-6 rounded-2xl relative group">
          <span className="text-[11px] uppercase tracking-widest text-stone-muted block">1. Total Wealth (Net Worth)</span>
          <div className="text-3xl font-serif font-bold text-champagne mt-2">
            ₹{overview.netWorth.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-stone-muted mt-2 leading-relaxed">
            Liquid Savings: ₹{overview.totalSavingsBalance.toLocaleString('en-IN')} <br />
            Term Principal: ₹{overview.totalActiveFDPrincipal.toLocaleString('en-IN')}
          </p>
          <div className="absolute top-4 right-4 text-stone-muted group-hover:text-champagne transition-colors">
            <Shield className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl relative group">
          <span className="text-[11px] uppercase tracking-widest text-stone-muted block">2. Distribution &amp; Liquidity</span>
          <div className="text-3xl font-serif font-bold text-ivory mt-2">
            ₹{overview.totalAvailableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-stone-muted mt-2 leading-relaxed">
            Free Available Balance <br />
            <span className="text-champagne font-semibold">₹{overview.totalEarmarkedGoals.toLocaleString('en-IN')}</span> Earmarked for Goals
          </p>
          <div className="absolute top-4 right-4 text-stone-muted group-hover:text-champagne transition-colors">
            <Target className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl relative group">
          <span className="text-[11px] uppercase tracking-widest text-stone-muted block">3. Projected FD Maturity</span>
          <div className="text-3xl font-serif font-bold text-champagne mt-2">
            ₹{overview.totalProjectedFDMaturity.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-stone-muted mt-2 leading-relaxed">
            Across {overview.activeFDsCount} active contracts <br />
            <span className="text-success font-semibold">+₹{(overview.totalProjectedFDMaturity - overview.totalActiveFDPrincipal).toLocaleString('en-IN')}</span> Expected Gain
          </p>
          <div className="absolute top-4 right-4 text-stone-muted group-hover:text-champagne transition-colors">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl relative group">
          <span className="text-[11px] uppercase tracking-widest text-stone-muted block">4. Upcoming Maturity Event</span>
          <div className="text-3xl font-serif font-bold text-ivory mt-2">
            {overview.nextMaturityPayout ? `₹${overview.nextMaturityPayout.toLocaleString('en-IN')}` : 'None Scheduled'}
          </div>
          <p className="text-xs text-stone-muted mt-2 leading-relaxed">
            Target Date: <span className="text-champagne font-semibold">{overview.nextMaturityDate ? new Date(overview.nextMaturityDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}</span> <br />
            Auto-settlement to primary reserve
          </p>
          <div className="absolute top-4 right-4 text-stone-muted group-hover:text-champagne transition-colors">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Dual Column: Active Term Deposits & Recent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Active Fixed Deposits */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <div>
              <h3 className="text-xl font-serif font-bold text-ivory">Active Fixed Deposits</h3>
              <p className="text-xs text-stone-muted">Term deposits compounding at contracted annual rates.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fds')}
              className="text-xs text-champagne font-semibold hover:underline"
            >
              View All ({activeFds.length})
            </button>
          </div>

          <div className="space-y-3">
            {activeFds.length === 0 ? (
              <p className="text-xs text-stone-muted py-6 text-center">No active fixed deposits yet.</p>
            ) : (
              activeFds.map((fd) => (
                <div key={fd.id} className="p-4 rounded-xl bg-charcoal border border-gold-subtle hover:border-champagne transition">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="text-xs text-stone-muted font-mono">{fd.fdNumber}</span>
                      <div className="text-lg font-serif font-bold text-ivory tabular-nums">
                        ₹{fd.principalAmount.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--card-solid)] text-champagne border border-gold-subtle">
                        {fd.interestRate}% {fd.compoundingFrequency}
                      </span>
                      <div className="text-xs text-stone-muted mt-1">
                        Matures: {new Date(fd.maturityDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </div>
                    </div>
                  </div>

                  <div className="w-full bg-[var(--progress-track)] h-1.5 rounded-full overflow-hidden mt-3">
                    <div
                      className="bg-gradient-to-r from-champagne-light to-champagne h-full rounded-full transition-all duration-500"
                      style={{ width: `${fd.progressPercentage}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-muted mt-1.5 tabular-nums">
                    <span>Compounding Progress: {fd.progressPercentage}%</span>
                    <span className="text-champagne font-semibold">Payout: ₹{fd.expectedMaturityAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Ledger Transactions */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <div>
              <h3 className="text-xl font-serif font-bold text-ivory">Recent Activity Ledger</h3>
              <p className="text-xs text-stone-muted">Immutable audited financial transaction history.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="text-xs text-champagne font-semibold hover:underline"
            >
              All Transactions
            </button>
          </div>

          <div className="space-y-2.5">
            {recentTxns.length === 0 ? (
              <p className="text-xs text-stone-muted py-6 text-center">No recent transactions.</p>
            ) : (
              recentTxns.map((txn) => {
                const isDeposit = txn.type === 'Deposit' || txn.type === 'FDSettlement' || txn.type === 'InterestCredit';
                return (
                  <div key={txn.id} className="flex items-center justify-between p-3.5 rounded-xl bg-charcoal border border-gold-subtle">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isDeposit ? 'bg-success/15 text-success' : 'bg-burgundy/15 text-burgundy'}`}>
                        {isDeposit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ivory truncate">{txn.description}</div>
                        <div className="text-[11px] text-stone-muted">
                          {txn.category} • {new Date(txn.transactionDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3 tabular-nums">
                      <div className={`text-sm font-semibold ${isDeposit ? 'text-success' : 'text-ivory'}`}>
                        {isDeposit ? '+' : '-'}₹{txn.amount.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-stone-muted font-mono">
                        Ref: {txn.transactionReference.slice(-8)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
