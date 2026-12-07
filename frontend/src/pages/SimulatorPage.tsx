import React, { useState, useEffect } from 'react';
import { Sparkles, Layers, Sliders, ArrowRight, Calendar, ExternalLink } from 'lucide-react';
import { api } from '../services/apiClient';
import {
  GrowthSimulationResponse,
  ScenarioCompareResponse,
  FDLadderResponse,
  GrowthTrajectoryPoint,
  ScenarioCompareResultItem,
  FDLadderTranche,
} from '../types';
import { GrowthCurveChart } from '../components/charts/GrowthCurveChart';
import { getGoogleCalendarUrl } from '../utils/googleCalendar';

interface SimulatorPageProps {
  onBookFD: (amount: number, tenureMonths: number, rate: number) => void;
}

export const SimulatorPage: React.FC<SimulatorPageProps> = ({ onBookFD }) => {
  const [activeTab, setActiveTab] = useState<'growth' | 'whatif' | 'ladder'>('growth');

  // Single FD Simulator State
  const [principal, setPrincipal] = useState(100000);
  const [tenureYears, setTenureYears] = useState(3);
  const [rate, setRate] = useState(7.25);
  const [frequency, setFrequency] = useState(4);
  const [growthData, setGrowthData] = useState<GrowthSimulationResponse | null>(null);

  // What-If Simulator State (customizable principal + multi-curve overlay)
  const [whatIfPrincipal, setWhatIfPrincipal] = useState(100000);
  const [compareData, setCompareData] = useState<ScenarioCompareResponse | null>(null);

  // FD Ladder Simulator State
  const [ladderCapital, setLadderCapital] = useState(100000);
  const [ladderTranches, setLadderTranches] = useState(4);
  const [ladderData, setLadderData] = useState<FDLadderResponse | null>(null);

  useEffect(() => {
    async function fetchGrowth() {
      try {
        const res = await api.post<GrowthSimulationResponse>('/simulation/fd-growth', {
          principalAmount: principal,
          tenureMonths: tenureYears * 12,
          interestRate: rate,
          compoundingFrequency: frequency,
        });
        setGrowthData(res);
      } catch (err) {
        console.error('Failed to simulate FD growth', err);
      }
    }
    fetchGrowth();
  }, [principal, tenureYears, rate, frequency]);

  useEffect(() => {
    if (activeTab === 'whatif') {
      async function fetchComparison() {
        try {
          const res = await api.post<ScenarioCompareResponse>('/simulation/compare', {
            scenarios: [
              { name: 'Short-Term 2-Year', principalAmount: whatIfPrincipal, tenureMonths: 24, interestRate: 6.8, compoundingFrequency: 4 },
              { name: 'Balanced 3-Year', principalAmount: whatIfPrincipal, tenureMonths: 36, interestRate: 7.25, compoundingFrequency: 4 },
              { name: 'Long-Term 5-Year', principalAmount: whatIfPrincipal, tenureMonths: 60, interestRate: 7.75, compoundingFrequency: 4 },
            ],
          });
          setCompareData(res);
        } catch (err) {
          console.error('Failed to load comparison', err);
        }
      }
      fetchComparison();
    }
  }, [activeTab, whatIfPrincipal]);

  useEffect(() => {
    if (activeTab === 'ladder') {
      async function fetchLadder() {
        try {
          const res = await api.post<FDLadderResponse>('/simulation/fd-ladder', {
            totalCapital: ladderCapital,
            numberOfTranches: ladderTranches,
            baseInterestRate: 6.5,
          });
          setLadderData(res);
        } catch (err) {
          console.error('Failed to build ladder', err);
        }
      }
      fetchLadder();
    }
  }, [activeTab, ladderCapital, ladderTranches]);

  const tenureOptions = [
    { label: '1 Year', years: 1, rate: 6.8 },
    { label: '2 Years', years: 2, rate: 7.1 },
    { label: '3 Years', years: 3, rate: 7.25 },
    { label: '5 Years', years: 5, rate: 7.6 },
    { label: '10 Years', years: 10, rate: 7.8 },
    { label: '15 Years', years: 15, rate: 8.0 },
  ];

  // Multi-curve SVG overlay helper for What-If mode
  const renderCompareOverlay = (results: ScenarioCompareResultItem[]) => {
    const colors = ['#7B8794', '#C6A46C', '#167848'];
    const maxMonths = Math.max(...results.map((r) => r.tenureMonths), 60);
    const maxVal = Math.max(...results.map((r) => r.maturityAmount)) * 1.04;
    const minVal = Math.min(...results.map((r) => r.principalAmount)) * 0.96;
    const width = 760;
    const height = 240;
    const padX = 56;
    const padY = 30;

    const getX = (month: number) => padX + (month / maxMonths) * (width - padX * 2);
    const getY = (val: number) => height - padY - ((val - minVal) / (maxVal - minVal || 1)) * (height - padY * 2);

    return (
      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-serif font-bold text-ivory">Superimposed Compounding Curves</h3>
            <p className="text-xs text-stone-muted">Comparing capital trajectories across 2Y, 3Y, and 5Y lock-in horizons.</p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {results.map((sc, idx) => (
              <span key={sc.name} className="inline-flex items-center gap-1.5 text-ivory font-medium">
                <span className="w-3 h-1 rounded-full inline-block" style={{ backgroundColor: colors[idx % colors.length] }} />
                {sc.name}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[520px]">
            {[0.25, 0.5, 0.75, 1.0].map((ratio) => {
              const y = height - padY - ratio * (height - padY * 2);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="currentColor"
                  className="text-gold-subtle/30"
                  strokeDasharray="4 4"
                />
              );
            })}
            {results.map((sc, idx) => {
              const pts = sc.trajectory.map((pt) => `${getX(pt.month)},${getY(pt.totalValue)}`).join(' ');
              const lastPt = sc.trajectory[sc.trajectory.length - 1];
              return (
                <g key={sc.name}>
                  <polyline
                    fill="none"
                    stroke={colors[idx % colors.length]}
                    strokeWidth={idx === 2 ? '3' : '2.2'}
                    strokeLinecap="round"
                    points={pts}
                  />
                  {lastPt && (
                    <circle
                      cx={getX(lastPt.month)}
                      cy={getY(lastPt.totalValue)}
                      r="5"
                      fill={colors[idx % colors.length]}
                      stroke="var(--card-solid)"
                      strokeWidth="2"
                    />
                  )}
                </g>
              );
            })}
            {[0, 12, 24, 36, 48, 60].map((m) => (
              <text
                key={m}
                x={getX(m)}
                y={height - 8}
                textAnchor="middle"
                fill="currentColor"
                className="text-[11px] fill-current text-stone-muted"
              >
                {m === 0 ? 'Start' : `Yr ${m / 12}`}
              </text>
            ))}
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-gold-subtle">
        <div>
          <span className="text-xs uppercase tracking-widest text-champagne font-semibold">Wealth Growth Engine</span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ivory mt-1">Wealth Growth Simulators</h1>
          <p className="text-sm text-stone-muted mt-1">
            Decimal-precision compounding models unified with VaultBank booking contracts.
          </p>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-charcoal border border-gold-subtle text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('growth')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'growth' ? 'btn-pill-active shadow-sm' : 'text-stone-muted hover:text-ivory'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>FD Growth Curve</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('whatif')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'whatif' ? 'btn-pill-active shadow-sm' : 'text-stone-muted hover:text-ivory'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>What-If Comparison</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ladder')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'ladder' ? 'btn-pill-active shadow-sm' : 'text-stone-muted hover:text-ivory'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Ladder Builder</span>
          </button>
        </div>
      </div>

      {/* MODE 1: FD GROWTH SIMULATOR */}
      {activeTab === 'growth' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 glass-panel p-6 rounded-2xl space-y-6 tabular-nums">
            <h3 className="text-xl font-serif font-bold text-ivory">Investment Parameters</h3>

            <div>
              <div className="flex justify-between items-center text-sm mb-2">
                <span className="text-stone-muted">Investment Principal</span>
                <span className="text-xl font-serif font-bold text-champagne">
                  ₹{principal.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min="10000"
                max="1000000"
                step="5000"
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="w-full accent-champagne cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-stone-muted mt-1">
                <span>₹10,000</span>
                <span>₹10,00,000</span>
              </div>

              <div className="flex gap-2 mt-3 flex-wrap">
                {[50000, 100000, 250000, 500000].map((amt) => (
                  <button
                    type="button"
                    key={amt}
                    onClick={() => setPrincipal(amt)}
                    className={`px-3 py-1 rounded-lg text-xs border transition ${
                      principal === amt
                        ? 'btn-pill-active border-transparent'
                        : 'bg-charcoal border-gold-subtle text-stone-muted hover:text-ivory'
                    }`}
                  >
                    ₹{amt >= 100000 ? `${amt / 100000}L` : `${amt / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm text-stone-muted block mb-2">Tenure Horizon</label>
              <div className="grid grid-cols-3 gap-2">
                {tenureOptions.map((opt) => (
                  <button
                    type="button"
                    key={opt.years}
                    onClick={() => {
                      setTenureYears(opt.years);
                      setRate(opt.rate);
                    }}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      tenureYears === opt.years
                        ? 'border-champagne bg-champagne/15 text-ivory font-bold'
                        : 'border-gold-subtle bg-charcoal text-stone-muted hover:text-ivory'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-champagne font-mono mt-0.5">{opt.rate}% p.a.</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm text-stone-muted block mb-2">Compounding Model</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFrequency(4)}
                  className={`p-2.5 rounded-xl border text-center text-xs font-semibold transition ${
                    frequency === 4
                      ? 'border-champagne bg-champagne/15 text-champagne'
                      : 'border-gold-subtle bg-charcoal text-stone-muted hover:text-ivory'
                  }`}
                >
                  Quarterly (Commercial Std)
                </button>
                <button
                  type="button"
                  onClick={() => setFrequency(1)}
                  className={`p-2.5 rounded-xl border text-center text-xs font-semibold transition ${
                    frequency === 1
                      ? 'border-champagne bg-champagne/15 text-champagne'
                      : 'border-gold-subtle bg-charcoal text-stone-muted hover:text-ivory'
                  }`}
                >
                  Annual Compounding
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-gold-subtle">
              <button
                type="button"
                onClick={() => onBookFD(principal, tenureYears * 12, rate)}
                className="w-full py-3.5 rounded-xl btn-gold text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
              >
                <span>Proceed to Book Fixed Deposit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-stone-muted text-center mt-2">
                Contract parameters carry over to booking confirmation.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {growthData && (
              <>
                <GrowthCurveChart trajectory={growthData.trajectory} height={320} />

                <div className="glass-panel p-6 rounded-2xl">
                  <div className="mb-4">
                    <h4 className="text-base font-serif font-bold text-ivory">Milestone Projection Breakdown</h4>
                    <p className="text-xs text-stone-muted">Exact calendar dates when your capital reaches each milestone.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-gold-subtle text-stone-muted uppercase tracking-wider">
                          <th className="pb-2">Milestone</th>
                          <th className="pb-2">Target Date</th>
                          <th className="pb-2">Principal</th>
                          <th className="pb-2">Yield</th>
                          <th className="pb-2 text-right">Projected Value</th>
                          <th className="pb-2 text-right">Sync</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)] text-stone-muted">
                        {growthData.trajectory.map((point: GrowthTrajectoryPoint, idx: number) => {
                          const dateObj = new Date(Date.now() + point.month * 30.4375 * 24 * 3600 * 1000);
                          const dateStr = dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                          const calUrl = getGoogleCalendarUrl({
                            title: `VaultBank Capital Milestone: ₹${point.totalValue.toLocaleString('en-IN')}`,
                            description: `Projected capital accumulation of ₹${point.totalValue.toLocaleString('en-IN')} (Yield: +₹${point.cumulativeInterest.toLocaleString('en-IN')}) by ${dateStr}.`,
                            startDate: dateObj,
                          });
                          return (
                            <tr key={idx} className="hover:bg-charcoal/70 transition">
                              <td className="py-2.5 text-ivory font-medium">Year {point.year} ({point.month}m)</td>
                              <td className="py-2.5 text-champagne font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="w-3 h-3 text-stone-muted" />
                                  {dateStr}
                                </span>
                              </td>
                              <td className="py-2.5">₹{point.principal.toLocaleString('en-IN')}</td>
                              <td className="py-2.5 text-success font-medium">+₹{point.cumulativeInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                              <td className="py-2.5 text-right font-serif font-bold text-champagne text-sm">
                                ₹{point.totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 text-right">
                                <a
                                  href={calUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] btn-gold-outline"
                                >
                                  <span>Sync</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: WHAT-IF SCENARIOS */}
      {activeTab === 'whatif' && (
        <div className="space-y-6 tabular-nums">
          <div className="glass-panel p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="w-full sm:w-1/2 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-stone-muted">Compare Principal Across Horizons</span>
                <span className="text-champagne font-serif font-bold text-base">₹{whatIfPrincipal.toLocaleString('en-IN')}</span>
              </div>
              <input
                type="range"
                min="25000"
                max="1000000"
                step="25000"
                value={whatIfPrincipal}
                onChange={(e) => setWhatIfPrincipal(Number(e.target.value))}
                className="w-full accent-champagne cursor-pointer"
              />
            </div>
            {compareData && (
              <div className="text-xs text-stone-muted sm:max-w-md">
                <span className="text-champagne font-semibold">Tradeoff Analysis: </span>
                {compareData.tradeoffSummary}
              </div>
            )}
          </div>

          {compareData && (
            <>
              {renderCompareOverlay(compareData.results)}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {compareData.results.map((sc: ScenarioCompareResultItem, i: number) => (
                  <div key={i} className="glass-panel p-6 rounded-2xl space-y-4 relative">
                    {sc.name === compareData.bestReturnScenario && (
                      <span className="inline-block text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded btn-pill-active">
                        Highest Nominal Gain
                      </span>
                    )}
                    <h4 className="text-xl font-serif font-bold text-ivory">{sc.name}</h4>
                    <div className="space-y-2 text-sm text-stone-muted">
                      <div className="flex justify-between">
                        <span>Principal:</span>
                        <span className="text-ivory font-medium">₹{sc.principalAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tenure:</span>
                        <span className="text-ivory font-medium">{sc.tenureMonths / 12} Years ({sc.tenureMonths} Mo)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Interest Rate:</span>
                        <span className="text-champagne font-semibold">{sc.interestRate}% Quarterly</span>
                      </div>
                      <div className="flex justify-between border-t border-gold-subtle pt-2 text-base">
                        <span className="text-ivory font-bold">Maturity Value:</span>
                        <span className="text-champagne font-serif font-bold">₹{sc.maturityAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-xs text-success font-medium">
                        <span>Net Yield ({sc.returnMultiplier}x):</span>
                        <span>+₹{sc.totalInterest.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onBookFD(sc.principalAmount, sc.tenureMonths, sc.interestRate)}
                      className="w-full mt-2 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                    >
                      Book This Scenario
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* MODE 3: FD LADDER BUILDER */}
      {activeTab === 'ladder' && (
        <div className="space-y-6 tabular-nums">
          <div className="glass-panel p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="w-full md:w-1/2 space-y-2">
              <label className="text-sm text-stone-muted block">Total Capital to Partition</label>
              <input
                type="range"
                min="50000"
                max="1000000"
                step="25000"
                value={ladderCapital}
                onChange={(e) => setLadderCapital(Number(e.target.value))}
                className="w-full accent-champagne cursor-pointer"
              />
              <div className="flex justify-between text-xs text-champagne font-serif font-bold">
                <span>Selected Capital: ₹{ladderCapital.toLocaleString('en-IN')}</span>
                <span>Max: ₹10,00,000</span>
              </div>
            </div>

            <div className="w-full md:w-1/3 space-y-2">
              <label className="text-sm text-stone-muted block">Annual Tranches</label>
              <div className="flex gap-2">
                {[3, 4, 5].map((count) => (
                  <button
                    type="button"
                    key={count}
                    onClick={() => setLadderTranches(count)}
                    className={`flex-1 py-2 rounded-xl border text-xs transition ${
                      ladderTranches === count
                        ? 'btn-pill-active border-transparent'
                        : 'bg-charcoal border-gold-subtle text-stone-muted hover:text-ivory'
                    }`}
                  >
                    {count} Years
                  </button>
                ))}
              </div>
            </div>
          </div>

          {ladderData && (
            <div className="space-y-6">
              <div className="glass-panel p-4 rounded-xl border-l-4 border-l-champagne text-sm text-stone-muted">
                <span className="text-champagne font-semibold">Laddering Strategy (VB-POL-04): </span>
                {ladderData.strategyExplanation}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {ladderData.tranches.map((tr: FDLadderTranche) => (
                  <div key={tr.trancheIndex} className="glass-panel p-5 rounded-xl space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-stone-muted uppercase font-mono">Tranche {tr.trancheIndex}</span>
                      <span className="text-champagne font-semibold">{tr.applicableRate}%</span>
                    </div>
                    <div>
                      <div className="text-xs text-stone-muted">Maturity Horizon</div>
                      <div className="text-base font-serif font-bold text-ivory">Year {tr.tenureYears} ({tr.tenureMonths} Mo)</div>
                    </div>
                    <div className="pt-2 border-t border-gold-subtle">
                      <div className="text-xs text-stone-muted">Projected Payout</div>
                      <div className="text-xl font-serif font-bold text-champagne">₹{tr.maturityValue.toLocaleString('en-IN')}</div>
                      <div className="text-[11px] text-success font-medium mt-0.5">+₹{tr.interestEarned.toLocaleString('en-IN')} Interest</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="glass-panel p-6 rounded-2xl border-gold-bright flex flex-col md:flex-row justify-between items-center gap-4">
                <div>
                  <span className="text-xs uppercase tracking-wider text-stone-muted block">Combined Projected Liquidity</span>
                  <div className="text-3xl font-serif font-bold text-champagne">
                    ₹{ladderData.combinedProjectedMaturity.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <p className="text-xs text-success mt-1 font-medium">Total projected profit: +₹{ladderData.totalProjectedInterest.toLocaleString('en-IN')}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onBookFD(Math.round(ladderCapital / ladderTranches), 12, 6.8)}
                  className="px-6 py-3 rounded-xl btn-gold text-xs font-semibold"
                >
                  Book First Ladder Tranche (1 Year)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
