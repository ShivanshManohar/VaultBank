import {
  UserProfile,
  SavingsAccount,
  Transaction,
  FixedDeposit,
  PrematureWithdrawalPreview,
  GrowthSimulationResponse,
  ScenarioCompareResponse,
  FDLadderResponse,
  SavingsGoal,
  FinancialOverview,
  MonthlyPulse,
  CategorySpending,
  FinancialAlert,
  WealthJournalSnapshot,
  MacroIndicators,
  AiChatResponse,
  PolicyCitationChunk,
  SystemTimeResponse,
  AdminOverview,
  BankPolicy,
  ProcessingLog,
  AdminCustomerRow,
} from '../types';

const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'vaultbank_token';
const USER_KEY = 'vaultbank_user';

export type ConnectionMode = 'checking' | 'live' | 'sandbox';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let currentConnectionMode: ConnectionMode = 'checking';
const modeListeners = new Set<(mode: ConnectionMode) => void>();

function setConnectionMode(mode: ConnectionMode) {
  if (currentConnectionMode !== mode) {
    currentConnectionMode = mode;
    modeListeners.forEach((cb) => cb(mode));
  }
}

export function getConnectionMode(): ConnectionMode {
  return currentConnectionMode;
}

export function subscribeConnectionMode(cb: (mode: ConnectionMode) => void): () => void {
  modeListeners.add(cb);
  return () => modeListeners.delete(cb);
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) {
      return JSON.parse(raw) as UserProfile;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

export function setStoredSession(profile: UserProfile): void {
  if (profile.token) {
    localStorage.setItem(TOKEN_KEY, profile.token);
  }
  localStorage.setItem(USER_KEY, JSON.stringify(profile));
}

export function clearStoredSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// Track callback when live API returns 401 so App can prompt login
let onUnauthorizedCallback: (() => void) | null = null;
export function registerUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

async function apiFetch<T>(
  endpoint: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const token = getToken();
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if ((method === 'POST' || method === 'PUT') && options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';

    // If static host/proxy returns HTML or 502/503/504 because no live .NET backend is attached, activate sandbox cleanly
    if (!contentType.includes('application/json') || res.status >= 502) {
      setConnectionMode('sandbox');
      return getSimulatedFallback<T>(endpoint, options);
    }

    setConnectionMode('live');
    const json = await res.json();

    if (res.ok) {
      return json.data as T;
    }

    if (res.status === 401 && onUnauthorizedCallback && !endpoint.startsWith('/auth/')) {
      onUnauthorizedCallback();
    }

    const errMessage =
      json?.message ||
      (Array.isArray(json?.errors) && json.errors.length > 0 ? json.errors[0] : null) ||
      `Request failed (${res.status})`;
    throw new ApiError(errMessage, res.status);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    // Network unreachable -> activate deterministic client simulation sandbox
    setConnectionMode('sandbox');
    return getSimulatedFallback<T>(endpoint, options);
  }
}

// --- Interactive High-Fidelity Local Simulation Sandbox ---
// Mirrors backend seed data when API server is offline (Day 15 graceful degradation)
const mockState = {
  demoCustomer: {
    token: 'sandbox-jwt-alex-morgan',
    username: 'alex.morgan',
    email: 'alex.morgan@vaultbank.com',
    fullName: 'Alex Morgan',
    customerNumber: 'VB-CUST-104921',
    role: 'Customer' as const,
    customerId: 'cust-alex-morgan-001',
  },
  demoAdmin: {
    token: 'sandbox-jwt-marcus-admin',
    username: 'marcus.admin',
    email: 'marcus.admin@vaultbank.com',
    fullName: 'Marcus Sterling',
    customerNumber: 'ADMIN',
    role: 'Admin' as const,
    customerId: 'admin-marcus-001',
  },
  accounts: [
    {
      id: 'acc-001',
      accountNumber: 'VB-SAV-88029144',
      accountType: 'Premium Tier Reserve',
      balance: 185000.0,
      availableBalance: 160000.0,
      earmarkedAmount: 25000.0,
      currency: 'INR',
      status: 'Active',
      createdAt: '2025-10-01T10:00:00Z',
    },
    {
      id: 'acc-002',
      accountNumber: 'VB-SAV-88029199',
      accountType: 'High-Yield Liquid Flex',
      balance: 75000.0,
      availableBalance: 75000.0,
      earmarkedAmount: 0.0,
      currency: 'INR',
      status: 'Active',
      createdAt: '2025-12-15T10:00:00Z',
    },
  ] as SavingsAccount[],
  transactionsByAccount: {
    'acc-001': [
      { id: 'txn-1', transactionReference: 'TXN-20260215-06', type: 'Withdrawal', amount: 25500, balanceAfter: 185000, category: 'Travel', description: 'Regional Flight Booking', transactionDate: '2026-03-01T14:30:00Z', status: 'Completed' },
      { id: 'txn-2', transactionReference: 'TXN-20260201-05', type: 'Deposit', amount: 85000, balanceAfter: 210500, category: 'Salary', description: 'Monthly Advisory Retainer', transactionDate: '2026-02-18T09:15:00Z', status: 'Completed' },
      { id: 'txn-3', transactionReference: 'TXN-20260128-04', type: 'Withdrawal', amount: 7200, balanceAfter: 125500, category: 'Utilities', description: 'Fiber & Cloud Compute Services', transactionDate: '2026-02-08T11:45:00Z', status: 'Completed' },
      { id: 'txn-4', transactionReference: 'TXN-20260112-03', type: 'Withdrawal', amount: 4800, balanceAfter: 132700, category: 'Food', description: 'Client Dinner & Hospitality', transactionDate: '2026-01-26T20:10:00Z', status: 'Completed' },
      { id: 'txn-5', transactionReference: 'TXN-20260105-02', type: 'Withdrawal', amount: 12500, balanceAfter: 137500, category: 'Shopping', description: 'Office Hardware Upgrade', transactionDate: '2026-01-18T16:20:00Z', status: 'Completed' },
      { id: 'txn-6', transactionReference: 'TXN-20260101-01', type: 'Deposit', amount: 150000, balanceAfter: 150000, category: 'Salary', description: 'Salary Credit', transactionDate: '2026-01-01T08:00:00Z', status: 'Completed' },
    ],
    'acc-002': [
      { id: 'txn-201', transactionReference: 'TXN-20260110-11', type: 'Deposit', amount: 75000, balanceAfter: 75000, category: 'Transfers', description: 'Initial Reserve Allocation', transactionDate: '2026-01-10T10:00:00Z', status: 'Completed' },
    ],
  } as Record<string, Transaction[]>,
  fds: [
    {
      id: 'fd-001',
      fdNumber: 'VB-FD-770142',
      sourceAccountId: 'acc-001',
      sourceAccountNumber: 'VB-SAV-88029144',
      principalAmount: 50000,
      interestRate: 7.25,
      compoundingFrequency: 'Quarterly',
      tenureMonths: 24,
      startDate: '2025-05-10T00:00:00Z',
      maturityDate: '2027-05-10T00:00:00Z',
      expectedMaturityAmount: 59374.22,
      expectedTotalInterest: 9374.22,
      accruedInterest: 2310.5,
      actualSettledAmount: 0,
      penaltyDeducted: 0,
      status: 'Active',
      progressPercentage: 42.5,
    },
    {
      id: 'fd-002',
      fdNumber: 'VB-FD-770198',
      sourceAccountId: 'acc-001',
      sourceAccountNumber: 'VB-SAV-88029144',
      principalAmount: 100000,
      interestRate: 7.5,
      compoundingFrequency: 'Quarterly',
      tenureMonths: 36,
      startDate: '2024-11-15T00:00:00Z',
      maturityDate: '2027-11-15T00:00:00Z',
      expectedMaturityAmount: 124971.64,
      expectedTotalInterest: 24971.64,
      accruedInterest: 9840.1,
      actualSettledAmount: 0,
      penaltyDeducted: 0,
      status: 'Active',
      progressPercentage: 44.0,
    },
  ] as FixedDeposit[],
  goals: [
    {
      id: 'goal-001',
      accountId: 'acc-001',
      accountNumber: 'VB-SAV-88029144',
      title: 'Emergency Liquidity Shield',
      category: 'Emergency Fund',
      targetAmount: 100000,
      allocatedAmount: 25000,
      remainingAmount: 75000,
      progressPercentage: 25.0,
      targetDate: '2026-10-15T00:00:00Z',
      status: 'InProgress',
      createdAt: '2025-11-01T00:00:00Z',
    },
  ] as SavingsGoal[],
  alerts: [
    {
      id: 'alert-01',
      alertType: 'MaturityUpcoming',
      severity: 'Info',
      title: 'Fixed Deposit Semi-Annual Progress',
      message: 'Deposit VB-FD-770142 has completed 10 months of compounding. Accrued yield: ₹2,310.50.',
      isRead: false,
      createdAt: '2026-03-04T08:00:00Z',
    },
  ] as FinancialAlert[],
  journal: [
    {
      snapshotYear: 2026,
      snapshotMonth: 2,
      openingSavings: 160000,
      closingSavings: 185000,
      totalFDPrincipal: 150000,
      totalAccruedInterest: 12150.6,
      totalDeposits: 85000,
      totalWithdrawals: 37500,
      monthlySavingsRate: 55.88,
      generatedAt: '2026-03-01T00:00:00Z',
    },
    {
      snapshotYear: 2026,
      snapshotMonth: 1,
      openingSavings: 150000,
      closingSavings: 160000,
      totalFDPrincipal: 150000,
      totalAccruedInterest: 10420.0,
      totalDeposits: 150000,
      totalWithdrawals: 140000,
      monthlySavingsRate: 6.67,
      generatedAt: '2026-02-01T00:00:00Z',
    },
  ] as WealthJournalSnapshot[],
  policies: [
    {
      id: 'pol-1',
      policyKey: 'PrematureWithdrawalPenaltyRate',
      policyValue: '1.00',
      description: 'Percentage deducted from contractual interest rate upon premature liquidation.',
      effectiveFrom: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'pol-2',
      policyKey: 'MinFixedDepositPrincipal',
      policyValue: '5000.00',
      description: 'Minimum principal threshold to create a Fixed Deposit contract.',
      effectiveFrom: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ] as BankPolicy[],
  logs: [
    {
      id: 'log-1',
      jobName: 'MaturitySettlement',
      triggerType: 'AutomatedSchedule',
      status: 'Success',
      recordsProcessed: 0,
      detailsJson: '{"maturedContractsSettled":0}',
      executedAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ] as ProcessingLog[],
};

function calculateClientMaturity(principal: number, rate: number, frequency: number, months: number): number {
  const r = rate / 100;
  const n = frequency;
  const t = months / 12;
  return Math.round(principal * Math.pow(1 + r / n, n * t) * 100) / 100;
}

function generateClientGrowthCurve(principal: number, rate: number, frequency: number, months: number) {
  const points = [];
  const step = months <= 12 ? 1 : months <= 36 ? 3 : months <= 60 ? 6 : 12;
  points.push({ month: 0, year: 0, principal, cumulativeInterest: 0, totalValue: principal });

  for (let m = step; m < months; m += step) {
    const total = calculateClientMaturity(principal, rate, frequency, m);
    points.push({
      month: m,
      year: Math.round((m / 12) * 10) / 10,
      principal,
      cumulativeInterest: Math.round((total - principal) * 100) / 100,
      totalValue: total,
    });
  }

  const finalTotal = calculateClientMaturity(principal, rate, frequency, months);
  points.push({
    month: months,
    year: Math.round((months / 12) * 10) / 10,
    principal,
    cumulativeInterest: Math.round((finalTotal - principal) * 100) / 100,
    totalValue: finalTotal,
  });
  return points;
}

function findAccountOrDefault(accountId?: string): SavingsAccount {
  return mockState.accounts.find((a) => a.id === accountId) || mockState.accounts[0];
}

function getSimulatedFallback<T>(endpoint: string, options: RequestInit): T {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body as string) : {};

  // Time
  if (endpoint === '/time') {
    const now = new Date();
    const res: SystemTimeResponse = {
      utcTime: now.toISOString(),
      localIstTime: now.toISOString(),
      formattedDate: now.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
      isoDate: now.toISOString().slice(0, 10),
      unixEpochSeconds: Math.floor(now.getTime() / 1000),
      financialYear: now.getMonth() >= 3 ? `FY${now.getFullYear()}-${now.getFullYear() + 1}` : `FY${now.getFullYear() - 1}-${now.getFullYear()}`,
      activeQuarter: Math.floor(now.getMonth() / 3) + 1,
      marketSession: 'Open (Simulated Clearing)',
    };
    return res as unknown as T;
  }

  // Auth
  if (endpoint.includes('/auth/login')) {
    const id = (body.usernameOrEmail || '').toLowerCase();
    if (id.includes('admin') || id.includes('marcus')) {
      return mockState.demoAdmin as unknown as T;
    }
    return mockState.demoCustomer as unknown as T;
  }
  if (endpoint.includes('/auth/register')) {
    const registered: UserProfile = {
      token: `sandbox-jwt-${body.username || 'client'}`,
      username: body.username || 'client.user',
      email: body.email || 'client@vaultbank.com',
      fullName: body.fullName || 'Vault Client',
      customerNumber: `VB-CUST-${Math.floor(100000 + Math.random() * 899999)}`,
      role: 'Customer',
      customerId: 'cust-sandbox-registered',
    };
    return registered as unknown as T;
  }
  if (endpoint === '/auth/me') {
    return (getStoredUser() || mockState.demoCustomer) as unknown as T;
  }

  // Accounts
  if (endpoint === '/accounts' && method === 'GET') {
    return mockState.accounts.map((a) => ({ ...a })) as unknown as T;
  }
  if (endpoint.startsWith('/accounts/') && endpoint.includes('/transactions')) {
    const parts = endpoint.split('/');
    const accId = parts[2];
    const queryIdx = endpoint.indexOf('category=');
    const category = queryIdx > -1 ? decodeURIComponent(endpoint.slice(queryIdx + 9)) : null;
    let list = [...(mockState.transactionsByAccount[accId] || [])];
    if (category && category !== 'All') {
      list = list.filter((t) => t.category === category);
    }
    return list as unknown as T;
  }
  if (endpoint.includes('/deposit') && method === 'POST') {
    const accId = endpoint.split('/')[2];
    const acc = findAccountOrDefault(accId);
    const amt = Number(body.amount) || 0;
    acc.balance += amt;
    acc.availableBalance += amt;
    const newTxn: Transaction = {
      id: `txn-${Date.now()}`,
      transactionReference: `TXN-${Date.now().toString().slice(-8)}`,
      type: 'Deposit',
      amount: amt,
      balanceAfter: acc.balance,
      category: body.category || 'Salary',
      description: body.description || 'Simulated deposit',
      transactionDate: new Date().toISOString(),
      status: 'Completed',
    };
    mockState.transactionsByAccount[acc.id] = [newTxn, ...(mockState.transactionsByAccount[acc.id] || [])];
    return newTxn as unknown as T;
  }
  if (endpoint.includes('/withdraw') && method === 'POST') {
    const accId = endpoint.split('/')[2];
    const acc = findAccountOrDefault(accId);
    const amt = Number(body.amount) || 0;
    if (acc.availableBalance < amt) {
      throw new ApiError(
        `Insufficient available funds. Available: ₹${acc.availableBalance.toLocaleString('en-IN')}. Note: Goal earmarks reserve available balance.`,
        400
      );
    }
    acc.balance -= amt;
    acc.availableBalance -= amt;
    const newTxn: Transaction = {
      id: `txn-${Date.now()}`,
      transactionReference: `TXN-${Date.now().toString().slice(-8)}`,
      type: 'Withdrawal',
      amount: amt,
      balanceAfter: acc.balance,
      category: body.category || 'Shopping',
      description: body.description || 'Simulated withdrawal',
      transactionDate: new Date().toISOString(),
      status: 'Completed',
    };
    mockState.transactionsByAccount[acc.id] = [newTxn, ...(mockState.transactionsByAccount[acc.id] || [])];
    return newTxn as unknown as T;
  }

  // Fixed Deposits
  if (endpoint === '/fds' && method === 'GET') {
    return mockState.fds.map((f) => ({ ...f })) as unknown as T;
  }
  if (endpoint === '/fds' && method === 'POST') {
    const acc = findAccountOrDefault(body.sourceAccountId);
    const amt = Number(body.principalAmount) || 0;
    if (amt < 5000) {
      throw new ApiError('Minimum principal required for a Fixed Deposit is ₹5,000.00.', 400);
    }
    if (acc.availableBalance < amt) {
      throw new ApiError(
        `Insufficient available balance in ${acc.accountNumber}. Available: ₹${acc.availableBalance.toLocaleString('en-IN')}.`,
        400
      );
    }
    const rate = Number(body.interestRate) || 7.25;
    const tenure = Number(body.tenureMonths) || 24;
    const maturity = calculateClientMaturity(amt, rate, 4, tenure);

    acc.balance -= amt;
    acc.availableBalance -= amt;

    const fdNumber = `VB-FD-${Math.floor(100000 + Math.random() * 900000)}`;
    const newFd: FixedDeposit = {
      id: `fd-${Date.now()}`,
      fdNumber,
      sourceAccountId: acc.id,
      sourceAccountNumber: acc.accountNumber,
      principalAmount: amt,
      interestRate: rate,
      compoundingFrequency: 'Quarterly',
      tenureMonths: tenure,
      startDate: new Date().toISOString(),
      maturityDate: new Date(Date.now() + tenure * 30.4375 * 24 * 3600 * 1000).toISOString(),
      expectedMaturityAmount: maturity,
      expectedTotalInterest: Math.round((maturity - amt) * 100) / 100,
      accruedInterest: 0,
      actualSettledAmount: 0,
      penaltyDeducted: 0,
      status: 'Active',
      progressPercentage: 0,
    };
    mockState.fds.unshift(newFd);
    mockState.transactionsByAccount[acc.id] = [
      {
        id: `txn-${Date.now()}`,
        transactionReference: `TXN-${Date.now().toString().slice(-6)}-FD`,
        type: 'FDFunding',
        amount: amt,
        balanceAfter: acc.balance,
        category: 'Transfers',
        description: `Capital allocation for Term Deposit ${fdNumber}`,
        transactionDate: new Date().toISOString(),
        status: 'Completed',
      },
      ...(mockState.transactionsByAccount[acc.id] || []),
    ];
    return newFd as unknown as T;
  }
  if (endpoint.includes('/premature-preview') && method === 'GET') {
    const fdId = endpoint.split('/')[2];
    const targetFd = mockState.fds.find((f) => f.id === fdId);
    if (!targetFd) throw new ApiError('Fixed deposit not found.', 404);

    const penaltyPolicy = mockState.policies.find((p) => p.policyKey === 'PrematureWithdrawalPenaltyRate');
    const penaltyRate = penaltyPolicy ? Number(penaltyPolicy.policyValue) || 1.0 : 1.0;
    const elapsedDays = Math.max(30, (Date.now() - new Date(targetFd.startDate).getTime()) / (1000 * 3600 * 24));
    const elapsedMonths = Math.max(1, Math.floor(elapsedDays / 30.4375));
    const effectiveRate = Math.max(0, targetFd.interestRate - penaltyRate);
    const grossInt = Math.round((calculateClientMaturity(targetFd.principalAmount, targetFd.interestRate, 4, elapsedMonths) - targetFd.principalAmount) * 100) / 100;
    const netInt = Math.round((calculateClientMaturity(targetFd.principalAmount, effectiveRate, 4, elapsedMonths) - targetFd.principalAmount) * 100) / 100;
    const penaltyAmt = Math.max(0, Math.round((grossInt - netInt) * 100) / 100);

    const preview: PrematureWithdrawalPreview = {
      fdId: targetFd.id,
      fdNumber: targetFd.fdNumber,
      principal: targetFd.principalAmount,
      contractRate: targetFd.interestRate,
      penaltyRate,
      effectiveRate,
      elapsedMonths,
      standardGrossInterest: grossInt,
      penaltyDeduction: penaltyAmt,
      netPayableProceeds: Math.round((targetFd.principalAmount + netInt) * 100) / 100,
    };
    return preview as unknown as T;
  }
  if (endpoint.includes('/premature-withdraw') && method === 'POST') {
    const fdId = endpoint.split('/')[2];
    const targetFd = mockState.fds.find((f) => f.id === fdId);
    if (!targetFd) throw new ApiError('Fixed deposit not found.', 404);
    const preview = getSimulatedFallback<PrematureWithdrawalPreview>(`/fds/${fdId}/premature-preview`, { method: 'GET' });
    targetFd.status = 'PrematurelyClosed';
    targetFd.actualSettledAmount = preview.netPayableProceeds;
    targetFd.penaltyDeducted = preview.penaltyDeduction;
    const acc = findAccountOrDefault(targetFd.sourceAccountId);
    acc.balance += preview.netPayableProceeds;
    acc.availableBalance += preview.netPayableProceeds;
    return targetFd as unknown as T;
  }

  // Simulations
  if (endpoint === '/simulation/fd-growth') {
    const amt = Number(body.principalAmount) || 50000;
    const rate = Number(body.interestRate) || 7.25;
    const tenure = Number(body.tenureMonths) || 36;
    const freq = Number(body.compoundingFrequency) || 4;
    const mat = calculateClientMaturity(amt, rate, freq, tenure);
    const r = rate / 100;
    const ear = (Math.pow(1 + r / freq, freq) - 1) * 100;

    return {
      principalAmount: amt,
      tenureMonths: tenure,
      interestRate: rate,
      compoundingFrequency: freq,
      maturityAmount: mat,
      totalInterestEarned: Math.round((mat - amt) * 100) / 100,
      effectiveAnnualYield: Math.round(ear * 100) / 100,
      trajectory: generateClientGrowthCurve(amt, rate, freq, tenure),
    } as unknown as T;
  }

  if (endpoint === '/simulation/compare') {
    const list = body.scenarios || [];
    const results = list.map((sc: any) => {
      const mat = calculateClientMaturity(sc.principalAmount, sc.interestRate, sc.compoundingFrequency || 4, sc.tenureMonths);
      return {
        name: sc.name,
        principalAmount: sc.principalAmount,
        tenureMonths: sc.tenureMonths,
        interestRate: sc.interestRate,
        maturityAmount: mat,
        totalInterest: Math.round((mat - sc.principalAmount) * 100) / 100,
        returnMultiplier: Math.round((mat / sc.principalAmount) * 1000) / 1000,
        trajectory: generateClientGrowthCurve(sc.principalAmount, sc.interestRate, sc.compoundingFrequency || 4, sc.tenureMonths),
      };
    });
    const best = [...results].sort((a, b) => b.maturityAmount - a.maturityAmount)[0];
    return {
      results,
      bestReturnScenario: best?.name || 'Growth',
      tradeoffSummary: `While '${best?.name}' reaches the highest nominal payout (₹${best?.maturityAmount.toLocaleString('en-IN')}), shorter tenures release capital sooner for reinvestment flexibility.`,
    } as unknown as T;
  }

  if (endpoint === '/simulation/fd-ladder') {
    const total = Number(body.totalCapital) || 100000;
    const tranchesCount = Number(body.numberOfTranches) || 4;
    const perTranche = Math.round((total / tranchesCount) * 100) / 100;
    const baseRate = Number(body.baseInterestRate) || 6.5;

    const tranches = Array.from({ length: tranchesCount }, (_, i) => {
      const yr = i + 1;
      const rate = baseRate + i * 0.3;
      const mat = calculateClientMaturity(perTranche, rate, 4, yr * 12);
      return {
        trancheIndex: yr,
        tenureYears: yr,
        tenureMonths: yr * 12,
        allocatedPrincipal: perTranche,
        applicableRate: rate,
        maturityValue: mat,
        interestEarned: Math.round((mat - perTranche) * 100) / 100,
        estimatedMaturityDate: new Date(Date.now() + yr * 365 * 24 * 3600 * 1000).toISOString(),
      };
    });

    const combMat = tranches.reduce((sum, tr) => sum + tr.maturityValue, 0);
    return {
      totalInvestedPrincipal: perTranche * tranchesCount,
      combinedProjectedMaturity: Math.round(combMat * 100) / 100,
      totalProjectedInterest: Math.round((combMat - total) * 100) / 100,
      tranches,
      strategyExplanation: `Partitioned ₹${total.toLocaleString('en-IN')} across ${tranchesCount} annual tranches. One deposit matures each year without premature penalty while long tranches compound at higher rates.`,
    } as unknown as T;
  }

  // Goals
  if (endpoint === '/goals' && method === 'GET') {
    return mockState.goals.map((g) => ({ ...g })) as unknown as T;
  }
  if (endpoint === '/goals' && method === 'POST') {
    const acc = findAccountOrDefault(body.accountId);
    const target = Number(body.targetAmount) || 50000;
    const initAlloc = Number(body.initialAllocation) || 0;
    if (initAlloc > acc.availableBalance) {
      throw new ApiError(`Insufficient available balance in ${acc.accountNumber}.`, 400);
    }
    if (initAlloc > 0) {
      acc.availableBalance -= initAlloc;
      acc.earmarkedAmount += initAlloc;
    }
    const newGoal: SavingsGoal = {
      id: `goal-${Date.now()}`,
      accountId: acc.id,
      accountNumber: acc.accountNumber,
      title: body.title || 'Personal Savings Goal',
      category: body.category || 'General',
      targetAmount: target,
      allocatedAmount: initAlloc,
      remainingAmount: Math.max(0, target - initAlloc),
      progressPercentage: Math.round((initAlloc / target) * 1000) / 10,
      targetDate: body.targetDate || new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString(),
      status: initAlloc >= target ? 'Achieved' : 'InProgress',
      createdAt: new Date().toISOString(),
    };
    mockState.goals.unshift(newGoal);
    return newGoal as unknown as T;
  }
  if (endpoint.includes('/allocate') && method === 'POST') {
    const goalId = endpoint.split('/')[2];
    const amt = Number(body.amount) || 0;
    const goal = mockState.goals.find((g) => g.id === goalId);
    if (!goal) throw new ApiError('Savings goal not found.', 404);
    const acc = findAccountOrDefault(goal.accountId);
    if (acc.availableBalance < amt) {
      throw new ApiError(`Insufficient available funds. Available: ₹${acc.availableBalance.toLocaleString('en-IN')}.`, 400);
    }
    acc.availableBalance -= amt;
    acc.earmarkedAmount += amt;
    goal.allocatedAmount += amt;
    goal.remainingAmount = Math.max(0, goal.targetAmount - goal.allocatedAmount);
    goal.progressPercentage = Math.min(100, Math.round((goal.allocatedAmount / goal.targetAmount) * 1000) / 10);
    if (goal.allocatedAmount >= goal.targetAmount) goal.status = 'Achieved';
    return { ...goal } as unknown as T;
  }
  if (endpoint.includes('/release') && method === 'POST') {
    const goalId = endpoint.split('/')[2];
    const amountMatch = endpoint.match(/amount=([\d.]+)/);
    const amt = amountMatch ? Number(amountMatch[1]) : 0;
    const goal = mockState.goals.find((g) => g.id === goalId);
    if (!goal) throw new ApiError('Savings goal not found.', 404);
    if (amt <= 0 || amt > goal.allocatedAmount) {
      throw new ApiError(`Release amount must be between ₹1 and ₹${goal.allocatedAmount.toLocaleString('en-IN')}.`, 400);
    }
    const acc = findAccountOrDefault(goal.accountId);
    acc.availableBalance += amt;
    acc.earmarkedAmount = Math.max(0, acc.earmarkedAmount - amt);
    goal.allocatedAmount -= amt;
    goal.remainingAmount = Math.max(0, goal.targetAmount - goal.allocatedAmount);
    goal.progressPercentage = Math.min(100, Math.round((goal.allocatedAmount / goal.targetAmount) * 1000) / 10);
    if (goal.allocatedAmount < goal.targetAmount) goal.status = 'InProgress';
    return { ...goal } as unknown as T;
  }

  // Intelligence
  if (endpoint === '/intelligence/overview') {
    const totSav = mockState.accounts.reduce((s, a) => s + a.balance, 0);
    const totAvail = mockState.accounts.reduce((s, a) => s + a.availableBalance, 0);
    const activeFds = mockState.fds.filter((f) => f.status === 'Active');
    const totFDPrinc = activeFds.reduce((s, f) => s + f.principalAmount, 0);
    const totFDMat = activeFds.reduce((s, f) => s + f.expectedMaturityAmount, 0);
    const totAccrued = activeFds.reduce((s, f) => s + f.accruedInterest, 0);

    const ov: FinancialOverview = {
      totalSavingsBalance: totSav,
      totalAvailableBalance: totAvail,
      totalEarmarkedGoals: totSav - totAvail,
      totalActiveFDPrincipal: totFDPrinc,
      totalProjectedFDMaturity: totFDMat,
      totalAccruedInterest: totAccrued,
      netWorth: totSav + totFDPrinc,
      activeAccountsCount: mockState.accounts.length,
      activeFDsCount: activeFds.length,
      activeGoalsCount: mockState.goals.length,
      nextMaturityDate: activeFds[0]?.maturityDate || null,
      nextMaturityPayout: activeFds[0]?.expectedMaturityAmount || null,
    };
    return ov as unknown as T;
  }

  if (endpoint === '/intelligence/monthly-pulse') {
    const pulse: MonthlyPulse = {
      month: 3,
      year: 2026,
      totalDeposits: 85000,
      totalWithdrawals: 25500,
      netSavings: 59500,
      savingsRatePercentage: 70.0,
      editorialNarrative: 'Strong liquidity retention this month with a net savings rate of 70.0%. Capital reserves continue compounding on schedule.',
    };
    return pulse as unknown as T;
  }

  if (endpoint === '/intelligence/spending') {
    const spending: CategorySpending[] = [
      { category: 'Travel', amount: 25500, percentage: 51.0, transactionCount: 1 },
      { category: 'Shopping', amount: 12500, percentage: 25.0, transactionCount: 1 },
      { category: 'Utilities', amount: 7200, percentage: 14.4, transactionCount: 1 },
      { category: 'Food', amount: 4800, percentage: 9.6, transactionCount: 1 },
    ];
    return spending as unknown as T;
  }

  if (endpoint === '/intelligence/alerts') {
    return [...mockState.alerts] as unknown as T;
  }

  if (endpoint === '/intelligence/journal') {
    return [...mockState.journal] as unknown as T;
  }

  if (endpoint === '/intelligence/macro-indicators') {
    const macro: MacroIndicators = {
      repoRate: 6.5,
      reverseRepoRate: 3.35,
      inflationRate: 4.85,
      source: 'Reserve Bank of India (Monetary Policy Committee)',
      lastUpdated: new Date().toISOString(),
      isCached: true,
    };
    return macro as unknown as T;
  }

  // Admin endpoints fallback
  if (endpoint === '/admin/overview') {
    const ov: AdminOverview = {
      totalCustomers: 1,
      totalSavingsAccounts: mockState.accounts.length,
      totalSavingsLiabilities: mockState.accounts.reduce((s, a) => s + a.balance, 0),
      totalActiveFDs: mockState.fds.filter((f) => f.status === 'Active').length,
      totalFDPrincipal: mockState.fds.filter((f) => f.status === 'Active').reduce((s, f) => s + f.principalAmount, 0),
      totalProjectedMaturity: mockState.fds.filter((f) => f.status === 'Active').reduce((s, f) => s + f.expectedMaturityAmount, 0),
      bankReserveRatio: '14.8%',
    };
    return ov as unknown as T;
  }
  if (endpoint === '/admin/customers') {
    const rows: AdminCustomerRow[] = [
      {
        id: mockState.demoCustomer.customerId,
        customerNumber: mockState.demoCustomer.customerNumber,
        fullName: mockState.demoCustomer.fullName,
        email: mockState.demoCustomer.email,
        phoneNumber: '+91 98765 43210',
        kycStatus: 'Verified',
        totalSavings: mockState.accounts.reduce((s, a) => s + a.balance, 0),
        totalFDPrincipal: mockState.fds.filter((f) => f.status === 'Active').reduce((s, f) => s + f.principalAmount, 0),
        accountCount: mockState.accounts.length,
        activeFDCount: mockState.fds.filter((f) => f.status === 'Active').length,
        createdAt: '2025-10-01T10:00:00Z',
      },
    ];
    return rows as unknown as T;
  }
  if (endpoint === '/admin/policies' && method === 'GET') {
    return [...mockState.policies] as unknown as T;
  }
  if (endpoint.startsWith('/admin/policies/') && method === 'PUT') {
    const key = endpoint.split('/')[3];
    const pol = mockState.policies.find((p) => p.policyKey === key);
    if (pol) {
      pol.policyValue = String(body.value);
      pol.updatedAt = new Date().toISOString();
      return { ...pol } as unknown as T;
    }
  }
  if (endpoint === '/admin/processing/settle-maturities' && method === 'POST') {
    mockState.logs.unshift({
      id: `log-${Date.now()}`,
      jobName: 'MaturitySettlement',
      triggerType: 'ManualAdmin',
      status: 'Success',
      recordsProcessed: 0,
      detailsJson: '{"maturedContractsSettled":0}',
      executedAt: new Date().toISOString(),
    });
    return { settledContracts: 0 } as unknown as T;
  }
  if (endpoint === '/admin/logs') {
    return [...mockState.logs] as unknown as T;
  }

  // VAULT AI Chat Sandbox (with RAG citations & conversation-history awareness)
  if (endpoint === '/ai/chat' && method === 'POST') {
    const prompt = (body.prompt || '').toLowerCase().trim();
    const history: Array<{ role: string; content: string }> = body.history || [];
    const totSav = mockState.accounts.reduce((s, a) => s + a.balance, 0);
    const totAvail = mockState.accounts.reduce((s, a) => s + a.availableBalance, 0);
    const totEarmarked = totSav - totAvail;
    const activeFds = mockState.fds.filter((f) => f.status === 'Active');
    const totFDPrinc = activeFds.reduce((s, f) => s + f.principalAmount, 0);
    const totFDMat = activeFds.reduce((s, f) => s + f.expectedMaturityAmount, 0);
    const netWorth = totSav + totFDPrinc;

    const citations: PolicyCitationChunk[] = [];
    if (prompt.includes('penalty') || prompt.includes('premature') || prompt.includes('early') || prompt.includes('break')) {
      citations.push({
        documentId: 'VB-POL-02',
        title: 'Premature Liquidation & Penalty Policy',
        section: 'Section 3.2 · Penalty Deduction',
        excerpt: 'AdjustedRate = max(0, ContractRate - PenaltyRate). Principal remains 100% protected.',
        relevanceScore: 0.94,
      });
    } else if (prompt.includes('goal') || prompt.includes('earmark') || prompt.includes('available')) {
      citations.push({
        documentId: 'VB-POL-03',
        title: 'Virtual Savings Goal Earmark Invariant',
        section: 'Section 4.1 · Available vs Ledger Balance',
        excerpt: 'Goal earmarks reduce AvailableBalance without debiting actual Balance or generating fake ledger transactions.',
        relevanceScore: 0.96,
      });
    } else if (prompt.includes('compound') || prompt.includes('fd') || prompt.includes('mature')) {
      citations.push({
        documentId: 'VB-POL-01',
        title: 'Term Deposit Product & Yield Schedule',
        section: 'Section 2.1 · Compounding Formula',
        excerpt: 'VaultBank Fixed Deposits compound quarterly (n=4) using A = P * (1 + r/n)^(nt).',
        relevanceScore: 0.91,
      });
    }

    let reply = '';
    let navRoute: string | undefined;
    let navLabel: string | undefined;
    let followUps: string[] = [];

    const lastUserPrompt = history.filter((h) => h.role === 'user').slice(-1)[0]?.content.toLowerCase() || '';
    const resolvedPrompt =
      (prompt.includes('more detail') || prompt.includes('explain') || prompt.includes('why')) && lastUserPrompt && !prompt.includes('why is')
        ? `${lastUserPrompt} ${prompt}`
        : prompt;

    if (resolvedPrompt.includes('how much') || resolvedPrompt.includes('balance') || resolvedPrompt.includes('net worth') || resolvedPrompt.includes('total')) {
      reply = `Your consolidated VaultBank Net Worth stands at **₹${netWorth.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**:\n\n• **Liquid Savings Reserves**: ₹${totSav.toLocaleString('en-IN')} across ${mockState.accounts.length} accounts (**₹${totAvail.toLocaleString('en-IN')}** free available, **₹${totEarmarked.toLocaleString('en-IN')}** earmarked in goals)\n• **Active Fixed Deposits**: **₹${totFDPrinc.toLocaleString('en-IN')}** across ${activeFds.length} contracts\n• **Projected FD Payout**: **₹${totFDMat.toLocaleString('en-IN')}**`;
      navRoute = '/accounts';
      navLabel = 'View All Accounts';
      followUps = ['Why is my available balance lower than total balance?', 'Which of my fixed deposits matures first?', 'Explain quarterly compounding'];
    } else if (resolvedPrompt.includes('mature') || resolvedPrompt.includes('maturity') || resolvedPrompt.includes('first')) {
      const nextFd = activeFds[0];
      reply = nextFd
        ? `Your earliest maturing deposit is **${nextFd.fdNumber}** (**₹${nextFd.principalAmount.toLocaleString('en-IN')}** @ **${nextFd.interestRate}% Quarterly**), maturing **${new Date(nextFd.maturityDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}** with a projected payout of **₹${nextFd.expectedMaturityAmount.toLocaleString('en-IN')}**.`
        : 'You currently have no active Fixed Deposits approaching maturity.';
      navRoute = '/fds';
      navLabel = 'Open FD Portfolio';
      followUps = ['What penalty applies if I break an FD early?', 'Can I sync this date to Google Calendar?', 'Simulate a 5-year deposit'];
    } else if (resolvedPrompt.includes('goal') || resolvedPrompt.includes('earmark') || resolvedPrompt.includes('available')) {
      reply = `You have **₹${totEarmarked.toLocaleString('en-IN')}** earmarked across **${mockState.goals.length}** savings goal(s). Under **VB-POL-03**, virtual earmarks reserve Available Balance (**₹${totAvail.toLocaleString('en-IN')}**) without mutating your Ledger Balance (**₹${totSav.toLocaleString('en-IN')}**). You can release earmarked funds back to liquidity anytime.`;
      navRoute = '/goals';
      navLabel = 'Manage Savings Goals';
      followUps = ['How much money do I have in total?', 'Open FD portfolio', 'Explain FD laddering'];
    } else if (resolvedPrompt.includes('penalty') || resolvedPrompt.includes('premature') || resolvedPrompt.includes('break')) {
      reply = `Under **VB-POL-02**, premature liquidation applies a **1.00% penalty** deduction from your contract rate for elapsed tenure. Your original principal remains 100% protected. Open the Fixed Deposits tab to run an exact preview before confirming.`;
      navRoute = '/fds';
      navLabel = 'Open FD Portfolio';
      followUps = ['Which FD matures first?', 'Explain FD laddering strategy', 'Compare 2-year vs 5-year yields'];
    } else if (resolvedPrompt.includes('ladder')) {
      reply = `Fixed Deposit Laddering divides lump-sum capital into staggered 1–5 year tranches so one tranche matures every 12 months without early-exit penalties while longer tranches earn higher term rates.`;
      navRoute = '/simulator';
      navLabel = 'Open Ladder Builder';
      followUps = ['How does quarterly compounding work?', 'What is my net worth?', 'Open FD portfolio'];
    } else {
      reply = `Your portfolio currently holds **₹${netWorth.toLocaleString('en-IN')}** in total wealth (**₹${totAvail.toLocaleString('en-IN')}** liquid available, **₹${totFDPrinc.toLocaleString('en-IN')}** in active FDs). Ask me about maturities, premature penalties, virtual goal accounting, compounding formulas, or tax rules.`;
      followUps = ['How much money do I have in total?', 'Which of my fixed deposits matures first?', 'What is the penalty for premature withdrawal?'];
    }

    const aiRes: AiChatResponse = {
      reply,
      suggestedNavigationRoute: navRoute,
      suggestedActionLabel: navLabel,
      followUpSuggestions: followUps,
      citations,
      modelUsed: 'vault-rag-engine (sandbox)',
      latencyMs: 14,
      timestamp: new Date().toISOString(),
    };
    return aiRes as unknown as T;
  }

  return {} as unknown as T;
}

export const api = {
  get: <T>(endpoint: string) => apiFetch<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, body?: any, idempotencyKey?: string) =>
    apiFetch<T>(endpoint, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      idempotencyKey: idempotencyKey || generateIdempotencyKey(),
    }),
  put: <T>(endpoint: string, body?: any, idempotencyKey?: string) =>
    apiFetch<T>(endpoint, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      idempotencyKey: idempotencyKey || generateIdempotencyKey(),
    }),
};
