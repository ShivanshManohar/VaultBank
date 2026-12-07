import React from 'react';
import { Shield, Sparkles, Building2, TrendingUp, Target, BrainCircuit, BookOpen, UserCheck, Plus } from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  userRole: 'Customer' | 'Admin';
  onOpenDepositModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  userRole,
  onOpenDepositModal,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: Shield },
    { id: 'accounts', label: 'Accounts', icon: Building2 },
    { id: 'fds', label: 'Fixed Deposits', icon: TrendingUp },
    { id: 'simulator', label: 'Simulator', icon: Sparkles },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'intelligence', label: 'Intelligence', icon: BrainCircuit },
    { id: 'journal', label: 'Journal', icon: BookOpen },
    ...(userRole === 'Admin' ? [{ id: 'admin', label: 'Admin', icon: UserCheck }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--sub-bar-bg)]/95 backdrop-blur-md border-b border-gold-subtle transition-colors duration-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Brand Monogram & Wordmark */}
        <button
          type="button"
          className="flex items-center gap-3.5 text-left shrink-0 rounded-xl p-1"
          onClick={() => onSelectTab('landing')}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-champagne-light via-champagne to-champagne-dark p-[1.5px] flex items-center justify-center shadow-sm">
            <div className="w-full h-full bg-[var(--color-obsidian)] rounded-[9.5px] flex items-center justify-center">
              <span className="font-serif font-bold text-xl text-champagne">V</span>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-xl sm:text-2xl font-bold tracking-wider text-ivory">
                VAULT<span className="text-champagne">BANK</span>
              </span>
              <span className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border border-gold-subtle text-champagne bg-charcoal font-semibold">
                Private
              </span>
            </div>
            <p className="text-[10px] text-stone-muted tracking-widest uppercase">
              Wealth Intelligence
            </p>
          </div>
        </button>

        {/* Primary Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold tracking-wide transition-colors duration-150 ${
                  isActive
                    ? 'bg-charcoal text-champagne border border-gold-bright shadow-sm'
                    : 'text-stone-muted hover:text-ivory hover:bg-charcoal/70 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-champagne' : 'text-stone-muted'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Global Deposit Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenDepositModal}
            className="px-4 py-2 rounded-xl btn-gold text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Capital</span>
          </button>
        </div>
      </div>

      {/* Mobile Sub-Navigation Bar */}
      <nav aria-label="Mobile navigation" className="lg:hidden flex overflow-x-auto px-4 py-2 bg-charcoal border-t border-gold-subtle gap-1.5 text-xs no-scrollbar">
        {navItems.map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => onSelectTab(item.id)}
            className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs transition ${
              currentTab === item.id
                ? 'btn-pill-active shadow-sm'
                : 'text-stone-muted hover:text-ivory'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
};
