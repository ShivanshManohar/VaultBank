import React, { useState, useEffect, Suspense, lazy } from 'react';
import { WorldClockBar } from './components/layout/WorldClockBar';
import { Navbar } from './components/layout/Navbar';
import { VaultAiDrawer } from './components/ai/VaultAiDrawer';
import { AuthModal } from './components/auth/AuthModal';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { AccountsPage } from './pages/AccountsPage';
import { FixedDepositsPage } from './pages/FixedDepositsPage';
import {
  api,
  generateIdempotencyKey,
  getStoredUser,
  setStoredSession,
  registerUnauthorizedHandler,
} from './services/apiClient';
import { SavingsAccount, UserProfile } from './types';

// Route-level code splitting (Day 6 React Enterprise Architecture)
const SimulatorPage = lazy(() => import('./pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const IntelligencePage = lazy(() => import('./pages/IntelligencePage').then((m) => ({ default: m.IntelligencePage })));
const JournalPage = lazy(() => import('./pages/JournalPage').then((m) => ({ default: m.JournalPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('landing');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getStoredUser());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('vaultbank_theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('vaultbank_theme', theme);
  }, [theme]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setAuthModalOpen(true);
    });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Global Quick Deposit Modal (resolves real account ID dynamically)
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAccounts, setDepositAccounts] = useState<SavingsAccount[]>([]);
  const [depositAccountId, setDepositAccountId] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositCategory, setDepositCategory] = useState('Salary');
  const [depositDesc, setDepositDesc] = useState('');
  const [depositSubmitting, setDepositSubmitting] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [depositSuccess, setDepositSuccess] = useState(false);
  const [depositIdemKey, setDepositIdemKey] = useState('');

  // Cross-page booking transfer
  const [bookParams, setBookParams] = useState<{ amount: number; tenureMonths: number; rate: number } | null>(null);

  const openDepositModal = async () => {
    setDepositError(null);
    setDepositSuccess(false);
    setDepositIdemKey(generateIdempotencyKey());
    setDepositOpen(true);
    try {
      const accs = await api.get<SavingsAccount[]>('/accounts');
      setDepositAccounts(accs);
      if (accs.length > 0) setDepositAccountId(accs[0].id);
    } catch {
      // handled cleanly by modal state
    }
  };

  const handleEnterPortal = async () => {
    if (!currentUser) {
      // Attempt seamless demo authentication if backend is up, or sandbox profile
      try {
        const profile = await api.post<UserProfile>('/auth/login', {
          usernameOrEmail: 'alex.morgan',
          password: 'Vault@2026!',
        });
        setStoredSession(profile);
        setCurrentUser(profile);
      } catch {
        setAuthModalOpen(true);
        return;
      }
    }
    setCurrentTab('dashboard');
  };

  const handleBookFromSimulator = (amount: number, tenureMonths: number, rate: number) => {
    setBookParams({ amount, tenureMonths, rate });
    setCurrentTab('fds');
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (depositSubmitting) return;
    const amt = Number(depositAmount);
    if (!amt || amt <= 0) {
      setDepositError('Enter a valid positive amount.');
      return;
    }

    const targetAccId = depositAccountId || depositAccounts[0]?.id;
    if (!targetAccId) {
      setDepositError('No active savings account available. Please sign in first.');
      return;
    }

    setDepositSubmitting(true);
    setDepositError(null);
    try {
      await api.post(
        `/accounts/${targetAccId}/deposit`,
        {
          amount: amt,
          category: depositCategory,
          description: depositDesc || 'Client Capital Credit',
        },
        depositIdemKey
      );
      setDepositSuccess(true);
      setRefreshKey((k) => k + 1);
      setTimeout(() => {
        setDepositSuccess(false);
        setDepositOpen(false);
        setDepositAmount('');
        setDepositDesc('');
      }, 1100);
    } catch (err: any) {
      setDepositError(err.message || 'Deposit failed.');
      setDepositIdemKey(generateIdempotencyKey());
    } finally {
      setDepositSubmitting(false);
    }
  };

  const handleAuthenticated = (profile: UserProfile) => {
    setCurrentUser(profile);
    setRefreshKey((k) => k + 1);
    if (profile.role === 'Admin') {
      setCurrentTab('admin');
    } else if (currentTab === 'landing' || currentTab === 'admin') {
      setCurrentTab('dashboard');
    }
  };

  const userRole = currentUser?.role || 'Customer';

  const suspenseFallback = (
    <div className="flex items-center justify-center min-h-[60vh] text-stone-muted">
      <div className="w-8 h-8 border-2 border-champagne border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-obsidian)] text-ivory flex flex-col font-sans transition-colors duration-200">
      <WorldClockBar
        theme={theme}
        onToggleTheme={toggleTheme}
        currentUser={currentUser}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        userRole={userRole}
        onOpenDepositModal={openDepositModal}
      />

      <main className="flex-1 pb-16">
        {currentTab === 'landing' && <LandingPage onEnterPortal={handleEnterPortal} />}
        {currentTab === 'dashboard' && (
          <DashboardPage
            currentUser={currentUser}
            refreshKey={refreshKey}
            onNavigate={setCurrentTab}
            onOpenDeposit={openDepositModal}
          />
        )}
        {currentTab === 'accounts' && (
          <AccountsPage
            refreshKey={refreshKey}
            onOpenDeposit={openDepositModal}
            onDataMutated={() => setRefreshKey((k) => k + 1)}
          />
        )}
        {currentTab === 'fds' && (
          <FixedDepositsPage
            refreshKey={refreshKey}
            initialBookParams={bookParams}
            onClearBookParams={() => setBookParams(null)}
            onDataMutated={() => setRefreshKey((k) => k + 1)}
          />
        )}
        <Suspense fallback={suspenseFallback}>
          {currentTab === 'simulator' && <SimulatorPage onBookFD={handleBookFromSimulator} />}
          {currentTab === 'goals' && (
            <GoalsPage
              refreshKey={refreshKey}
              onDataMutated={() => setRefreshKey((k) => k + 1)}
            />
          )}
          {currentTab === 'intelligence' && <IntelligencePage />}
          {currentTab === 'journal' && <JournalPage />}
          {currentTab === 'admin' && <AdminPage />}
        </Suspense>
      </main>

      <VaultAiDrawer currentTab={currentTab} currentUser={currentUser} onNavigate={setCurrentTab} />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Global Quick Deposit Modal */}
      {depositOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-2xl border-gold-bright space-y-4 shadow-2xl">
            <h3 className="text-xl font-serif font-bold text-ivory">Deposit Simulated Funds</h3>
            <p className="text-xs text-stone-muted">
              Funds credit atomically with an idempotent request key to prevent duplicate postings.
            </p>

            {depositError && (
              <div className="p-3 rounded-lg bg-burgundy/15 border border-burgundy/40 text-xs text-ivory">
                {depositError}
              </div>
            )}

            {depositSuccess ? (
              <div className="p-4 rounded-xl bg-success/20 border border-success/40 text-center text-sm text-ivory font-semibold">
                Funds successfully credited! Ledger updated.
              </div>
            ) : (
              <form onSubmit={handleDepositSubmit} className="space-y-4">
                {depositAccounts.length > 0 && (
                  <div>
                    <label className="text-xs text-stone-muted block mb-1">Destination Account</label>
                    <select
                      value={depositAccountId}
                      onChange={(e) => setDepositAccountId(e.target.value)}
                      className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                    >
                      {depositAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.accountNumber} — {acc.accountType}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-xs text-stone-muted block mb-1">Deposit Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="10000000"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="e.g. 50000"
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  />
                </div>

                <div>
                  <label className="text-xs text-stone-muted block mb-1">Category</label>
                  <select
                    value={depositCategory}
                    onChange={(e) => setDepositCategory(e.target.value)}
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  >
                    <option value="Salary">Salary / Advisory</option>
                    <option value="Dividends">Dividends / Yield</option>
                    <option value="Transfers">External Transfer</option>
                    <option value="Other">Other Capital</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-stone-muted block mb-1">Description</label>
                  <input
                    type="text"
                    value={depositDesc}
                    onChange={(e) => setDepositDesc(e.target.value)}
                    placeholder="e.g. Monthly Salary Credit"
                    className="w-full bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-champagne"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDepositOpen(false)}
                    className="flex-1 py-2.5 rounded-xl btn-gold-outline text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={depositSubmitting}
                    className="flex-1 py-2.5 rounded-xl btn-gold text-xs font-semibold"
                  >
                    {depositSubmitting ? 'Crediting...' : 'Credit Deposit'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
