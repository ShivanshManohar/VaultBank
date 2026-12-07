import React from 'react';
import { ArrowRight, ShieldCheck, TrendingUp, BrainCircuit, Lock, Layers, Calendar } from 'lucide-react';

interface LandingPageProps {
  onEnterPortal: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterPortal }) => {
  return (
    <div className="relative min-h-[calc(100vh-80px)] flex flex-col justify-between">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-16 text-center">
        {/* Editorial Subtitle Tag */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-gold-subtle bg-[var(--card-solid)] mb-8 shadow-sm">
          <Lock className="w-3.5 h-3.5 text-champagne" />
          <span className="text-[11px] uppercase tracking-[0.18em] text-champagne font-semibold">
            Private Commercial Banking &amp; Wealth Intelligence
          </span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-serif font-bold text-ivory tracking-tight leading-[1.08] mb-6">
          Beyond Banking. <br />
          <span className="italic font-normal text-champagne">Into Wealth Intelligence.</span>
        </h1>

        {/* Concise Product Narrative */}
        <p className="max-w-2xl mx-auto text-base sm:text-lg text-stone-muted leading-relaxed mb-10">
          VaultBank pairs an atomic savings and fixed-deposit ledger with quarterly compound projection models,
          virtual goal earmarking, and <strong className="text-ivory font-semibold">VAULT AI</strong> — a read-only
          portfolio assistant grounded in bank policy documents.
        </p>

        {/* Primary Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={onEnterPortal}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl btn-gold flex items-center justify-center gap-2.5 text-sm font-semibold shadow-sm group"
          >
            <span>Open Client Dashboard</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
          <a
            href="#capabilities"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl btn-gold-outline text-sm text-center"
          >
            System Architecture
          </a>
        </div>

        {/* Key Benchmarks */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-16 pt-10 border-t border-gold-subtle">
          <div className="p-4 rounded-xl bg-[var(--card-solid)] border border-gold-subtle">
            <div className="font-serif text-3xl font-bold text-champagne tabular-nums">7.75%</div>
            <div className="text-[11px] text-stone-muted uppercase tracking-wider mt-1">5-Year Term Rate</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--card-solid)] border border-gold-subtle">
            <div className="font-serif text-3xl font-bold text-ivory">Quarterly</div>
            <div className="text-[11px] text-stone-muted uppercase tracking-wider mt-1">Decimal Compounding</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--card-solid)] border border-gold-subtle">
            <div className="font-serif text-3xl font-bold text-champagne">Virtual</div>
            <div className="text-[11px] text-stone-muted uppercase tracking-wider mt-1">Goal Earmark Ledger</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--card-solid)] border border-gold-subtle">
            <div className="font-serif text-3xl font-bold text-ivory">Policy RAG</div>
            <div className="text-[11px] text-stone-muted uppercase tracking-wider mt-1">Cited AI Advisory</div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="text-center mb-10">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ivory">Core System Architecture</h2>
          <p className="text-sm text-stone-muted mt-2">
            Built around financial accounting invariants, explicit idempotency, and transparent calculations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel glass-panel-hover p-7 rounded-2xl">
            <div className="w-11 h-11 rounded-xl bg-champagne/15 border border-gold-subtle flex items-center justify-center text-champagne mb-5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-ivory mb-2.5">Banking Core &amp; Ledger</h3>
            <p className="text-sm text-stone-muted leading-relaxed">
              Multi-account reserves with atomic database transactions, optimistic concurrency tokens,
              idempotent request keys, and strict available-balance overdraft checks.
            </p>
          </div>

          <div className="glass-panel glass-panel-hover p-7 rounded-2xl">
            <div className="w-11 h-11 rounded-xl bg-champagne/15 border border-gold-subtle flex items-center justify-center text-champagne mb-5">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-ivory mb-2.5">Compound Growth Models</h3>
            <p className="text-sm text-stone-muted leading-relaxed">
              Decimal-exact projection curves across 1 to 15 years, multi-curve What-If scenario overlays,
              FD ladder tranches, and one-click Google Calendar &amp; ICS milestone exports.
            </p>
          </div>

          <div className="glass-panel glass-panel-hover p-7 rounded-2xl">
            <div className="w-11 h-11 rounded-xl bg-champagne/15 border border-gold-subtle flex items-center justify-center text-champagne mb-5">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-ivory mb-2.5">Grounded VAULT AI</h3>
            <p className="text-sm text-stone-muted leading-relaxed">
              Role-scoped Retrieval-Augmented Generation over institutional bank policies paired with Google Gemini,
              multi-turn context memory, and prompt-injection guardrails.
            </p>
          </div>
        </div>

        {/* Operational Guarantees Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <div className="p-5 rounded-2xl bg-[var(--card-solid)] border border-gold-subtle flex items-start gap-3.5">
            <Layers className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-ivory">Virtual Goal Accounting</h4>
              <p className="text-xs text-stone-muted mt-1 leading-relaxed">
                Goal reservations lock Available Balance without altering Ledger Balance or injecting artificial transactions.
              </p>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[var(--card-solid)] border border-gold-subtle flex items-start gap-3.5">
            <Calendar className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-ivory">Automated Settlement &amp; Calendar Sync</h4>
              <p className="text-xs text-stone-muted mt-1 leading-relaxed">
                Background maturity workers credit principal and compound yield idempotently while clients track every date in Google Calendar or Apple/Outlook.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer Notice */}
      <footer className="border-t border-gold-subtle py-7 bg-[var(--sub-bar-bg)] text-center text-xs text-stone-muted px-4">
        <p className="text-ivory font-medium">VaultBank — Digital Banking &amp; Personal Wealth Intelligence Simulation</p>
        <p className="mt-1">Educational capstone platform. All accounts, rates, and settlements operate on simulated balances.</p>
      </footer>
    </div>
  );
};
