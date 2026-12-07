import React, { useState, useEffect } from 'react';
import { Sliders, Play, CheckCircle2, AlertCircle, Users, FileText } from 'lucide-react';
import { api } from '../services/apiClient';
import { AdminOverview, BankPolicy, ProcessingLog, AdminCustomerRow } from '../types';

export const AdminPage: React.FC = () => {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [logs, setLogs] = useState<ProcessingLog[]>([]);
  const [penaltyRate, setPenaltyRate] = useState('1.00');
  const [minFdPrincipal, setMinFdPrincipal] = useState('5000.00');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [policySaved, setPolicySaved] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadAdminConsole();
  }, []);

  async function loadAdminConsole() {
    setLoading(true);
    setError(null);
    try {
      const [ov, custs, policies, jobLogs] = await Promise.all([
        api.get<AdminOverview>('/admin/overview'),
        api.get<AdminCustomerRow[]>('/admin/customers'),
        api.get<BankPolicy[]>('/admin/policies'),
        api.get<ProcessingLog[]>('/admin/logs'),
      ]);
      setOverview(ov);
      setCustomers(custs);
      setLogs(jobLogs);

      const penaltyPol = policies.find((p) => p.policyKey === 'PrematureWithdrawalPenaltyRate');
      if (penaltyPol) setPenaltyRate(penaltyPol.policyValue);
      const minFdPol = policies.find((p) => p.policyKey === 'MinFixedDepositPrincipal');
      if (minFdPol) setMinFdPrincipal(minFdPol.policyValue);
    } catch (err: any) {
      setError(err?.message || 'Admin privileges required to access Operations Console.');
    } finally {
      setLoading(false);
    }
  }

  const handleUpdatePolicies = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolicySaved(null);
    setError(null);
    try {
      await Promise.all([
        api.put('/admin/policies/PrematureWithdrawalPenaltyRate', { value: penaltyRate }),
        api.put('/admin/policies/MinFixedDepositPrincipal', { value: minFdPrincipal }),
      ]);
      setPolicySaved('Policies persisted to database and active immediately for new liquidation previews.');
      setTimeout(() => setPolicySaved(null), 4000);
    } catch (err: any) {
      setError(err?.message || 'Failed to update policies.');
    }
  };

  const handleTriggerMaturityBatch = async () => {
    setProcessing(true);
    setBatchResult(null);
    try {
      const res = await api.post<{ settledContracts: number }>('/admin/processing/settle-maturities');
      setBatchResult(`Maturity settlement batch executed. Contracts settled: ${res?.settledContracts ?? 0}.`);
      const updatedLogs = await api.get<ProcessingLog[]>('/admin/logs');
      setLogs(updatedLogs);
    } catch (err: any) {
      setBatchResult(err?.message || 'Batch processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-stone-muted">
        <div className="w-8 h-8 border-2 border-champagne border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-panel p-6 rounded-2xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-burgundy shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif text-lg font-bold text-ivory">Admin Authorization Required</h3>
            <p className="text-xs text-stone-muted mt-1">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 tabular-nums">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-gold-subtle">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest text-champagne font-semibold">Administration</span>
            <span className="px-2 py-0.5 rounded text-[10px] btn-pill-active">RBAC: Admin</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Bank Operations &amp; Policy Console</h1>
          <p className="text-sm text-stone-muted mt-1">Institutional liability monitoring, policy configuration, and idempotent settlement jobs.</p>
        </div>
      </div>

      {/* Aggregate Bank Metrics */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="glass-panel p-6 rounded-2xl">
            <span className="text-xs text-stone-muted uppercase tracking-wider block">Total Customer Reserves</span>
            <div className="text-3xl font-serif font-bold text-ivory mt-1">
              ₹{overview.totalSavingsLiabilities.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-stone-muted block mt-1">{overview.totalCustomers} Customers • {overview.totalSavingsAccounts} Accounts</span>
          </div>

          <div className="glass-panel p-6 rounded-2xl">
            <span className="text-xs text-stone-muted uppercase tracking-wider block">Active FD Principal</span>
            <div className="text-3xl font-serif font-bold text-champagne mt-1">
              ₹{overview.totalFDPrincipal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-stone-muted block mt-1">{overview.totalActiveFDs} Active Term Contracts</span>
          </div>

          <div className="glass-panel p-6 rounded-2xl">
            <span className="text-xs text-stone-muted uppercase tracking-wider block">Projected Maturity Obligations</span>
            <div className="text-3xl font-serif font-bold text-champagne mt-1">
              ₹{overview.totalProjectedMaturity.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-success block mt-1 font-medium">
              +₹{(overview.totalProjectedMaturity - overview.totalFDPrincipal).toLocaleString('en-IN')} Yield Liability
            </span>
          </div>

          <div className="glass-panel p-6 rounded-2xl">
            <span className="text-xs text-stone-muted uppercase tracking-wider block">Reserve Adequacy Ratio</span>
            <div className="text-3xl font-serif font-bold text-success mt-1">
              {overview.bankReserveRatio}
            </div>
            <span className="text-[10px] text-stone-muted block mt-1">Basel III Tier-1 Target (&ge;12.0%)</span>
          </div>
        </div>
      )}

      {/* Policy Configuration & Batch Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass-panel p-6 rounded-2xl space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <div>
              <h3 className="text-xl font-serif font-bold text-ivory">Bank Policy Parameters</h3>
              <p className="text-xs text-stone-muted">Persisted policy rules governing term deposit creation &amp; premature closure.</p>
            </div>
            <Sliders className="w-5 h-5 text-champagne" />
          </div>

          {policySaved && (
            <div className="p-3 rounded-lg bg-success/15 border border-success/40 text-xs text-ivory flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
              <span>{policySaved}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePolicies} className="space-y-4">
            <div>
              <label className="text-xs text-stone-muted block mb-1">
                Premature Withdrawal Penalty Rate (% Deduction)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="5"
                value={penaltyRate}
                onChange={(e) => setPenaltyRate(e.target.value)}
                className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
              />
            </div>

            <div>
              <label className="text-xs text-stone-muted block mb-1">
                Minimum Fixed Deposit Principal (₹)
              </label>
              <input
                type="number"
                step="1000"
                min="1000"
                max="500000"
                value={minFdPrincipal}
                onChange={(e) => setMinFdPrincipal(e.target.value)}
                className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
              />
            </div>

            <button type="submit" className="px-6 py-2.5 rounded-xl btn-gold text-xs font-semibold">
              Update Policies
            </button>
          </form>
        </div>

        <div className="glass-panel p-6 rounded-2xl space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <div>
              <h3 className="text-xl font-serif font-bold text-ivory">Batch Settlement Jobs</h3>
              <p className="text-xs text-stone-muted">Idempotent automated maturity settlement worker.</p>
            </div>
            <Play className="w-5 h-5 text-champagne" />
          </div>

          <div className="p-4 rounded-xl bg-charcoal border border-gold-subtle space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-ivory font-semibold">MaturitySettlement Worker</span>
              <span className="text-success font-mono">[READY]</span>
            </div>
            <p className="text-xs text-stone-muted leading-relaxed">
              Sweeps active Fixed Deposits with MaturityDate &le; UtcNow, credits net maturity payout to linked savings accounts atomically,
              and transitions status to Matured.
            </p>

            <button
              type="button"
              onClick={handleTriggerMaturityBatch}
              disabled={processing}
              className="py-2.5 px-4 rounded-xl btn-gold-outline text-xs font-semibold flex items-center gap-2"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{processing ? 'Running Batch...' : 'Trigger Settlement Batch Now'}</span>
            </button>

            {batchResult && (
              <div className="p-3 rounded-lg bg-[var(--card-solid)] border border-gold-subtle text-xs text-champagne">
                {batchResult}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Roster & Processing Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <h3 className="text-xl font-serif font-bold text-ivory">Customer Liabilities Roster</h3>
            <Users className="w-5 h-5 text-champagne" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gold-subtle text-stone-muted uppercase">
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">KYC</th>
                  <th className="pb-2 text-right">Savings</th>
                  <th className="pb-2 text-right">Active FDs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5">
                      <div className="font-semibold text-ivory">{c.fullName}</div>
                      <div className="text-[10px] font-mono text-stone-muted">{c.customerNumber}</div>
                    </td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-success/15 text-success font-semibold">{c.kycStatus}</span>
                    </td>
                    <td className="py-2.5 text-right text-ivory font-medium">₹{c.totalSavings.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 text-right text-champagne font-semibold">₹{c.totalFDPrincipal.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gold-subtle">
            <h3 className="text-xl font-serif font-bold text-ivory">Audit Processing Logs</h3>
            <FileText className="w-5 h-5 text-champagne" />
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {logs.length === 0 ? (
              <p className="text-xs text-stone-muted">No batch execution logs recorded yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-charcoal border border-gold-subtle text-xs flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-ivory">{l.jobName} <span className="text-stone-muted font-normal">({l.triggerType})</span></div>
                    <div className="text-[10px] text-stone-muted">{new Date(l.executedAt).toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-success font-semibold block">{l.status}</span>
                    <span className="text-[10px] font-mono text-stone-muted">{l.recordsProcessed} records</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
