import React, { useState, useEffect } from 'react';
import { Sun, Moon, Calendar, Activity, User, LogIn, Radio } from 'lucide-react';
import { api, ConnectionMode, getConnectionMode, subscribeConnectionMode } from '../../services/apiClient';
import { SystemTimeResponse, UserProfile } from '../../types';

interface WorldClockBarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
}

export const WorldClockBar: React.FC<WorldClockBarProps> = ({
  theme,
  onToggleTheme,
  currentUser,
  onOpenAuth,
}) => {
  const [time, setTime] = useState(new Date());
  const [activeEventIndex, setActiveEventIndex] = useState(0);
  const [serverTime, setServerTime] = useState<SystemTimeResponse | null>(null);
  const [connMode, setConnMode] = useState<ConnectionMode>(getConnectionMode());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsub = subscribeConnectionMode(setConnMode);
    api.get<SystemTimeResponse>('/time').then(setServerTime).catch(() => {});
    return unsub;
  }, []);

  const events = [
    {
      title: serverTime ? `${serverTime.financialYear} Q${serverTime.activeQuarter}` : 'RBI Monetary Policy',
      detail: serverTime ? serverTime.marketSession : 'Policy Repo Rate benchmark at 6.50% p.a.',
    },
    { title: 'Upcoming FD Maturity', detail: 'VB-FD-770142 scheduled auto-settlement via reserve sweep' },
    { title: 'Policy Invariant', detail: 'Virtual goal earmarks preserve actual ledger balance' },
    { title: 'Clearing & Compounding', detail: 'Quarterly compound schedule active across term products' },
  ];

  useEffect(() => {
    const eventTimer = setInterval(() => {
      setActiveEventIndex((prev) => (prev + 1) % events.length);
    }, 5000);
    return () => clearInterval(eventTimer);
  }, [events.length]);

  const formatTime = (tz: string) =>
    time.toLocaleTimeString('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

  const currentDateFormatted = time.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="w-full bg-[var(--sub-bar-bg)] border-b border-gold-subtle px-4 sm:px-6 lg:px-8 py-2 text-xs transition-colors duration-200">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Left: Authoritative Date & World Financial Clocks */}
        <div className="flex items-center gap-4 sm:gap-5 flex-wrap">
          <div className="flex items-center gap-1.5 text-champagne font-semibold">
            <Calendar className="w-3.5 h-3.5" />
            <span>{currentDateFormatted}</span>
          </div>

          <div className="h-3.5 w-[1px] bg-[var(--border-hairline)] hidden sm:block" />

          <div className="flex items-center gap-3 sm:gap-4 font-mono text-[11px] text-stone-muted tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              <span className="text-ivory font-semibold">MUM</span>
              <span className="text-champagne font-bold">{formatTime('Asia/Kolkata')}</span>
              <span className="text-[10px]">IST</span>
            </div>

            <div className="hidden md:flex items-center gap-1">
              <span className="text-ivory font-semibold">LON</span>
              <span>{formatTime('Europe/London')}</span>
              <span className="text-[10px]">GMT</span>
            </div>

            <div className="hidden lg:flex items-center gap-1">
              <span className="text-ivory font-semibold">NYC</span>
              <span>{formatTime('America/New_York')}</span>
              <span className="text-[10px]">EST</span>
            </div>
          </div>
        </div>

        {/* Center: Live System Status & Market Ticker */}
        <div className="hidden xl:flex items-center gap-2 text-[11px] text-stone-muted bg-charcoal px-3 py-1 rounded-full border border-gold-subtle">
          <Activity className="w-3 h-3 text-champagne shrink-0" />
          <span className="font-semibold text-ivory">{events[activeEventIndex].title}:</span>
          <span className="truncate max-w-[270px]">{events[activeEventIndex].detail}</span>
        </div>

        {/* Right: Connection Status, Theme Switch & Auth Session */}
        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-mono uppercase tracking-wider ${
              connMode === 'live'
                ? 'bg-success/10 text-success border-success/30'
                : 'bg-charcoal text-stone-muted border-gold-subtle'
            }`}
            title={
              connMode === 'live'
                ? 'Connected to live ASP.NET Core 8 API & SQL persistence'
                : 'Backend API offline — interactive client simulation sandbox active'
            }
          >
            <Radio className="w-3 h-3" />
            {connMode === 'live' ? 'Live API' : 'Sandbox'}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-charcoal border border-gold-subtle text-ivory hover:border-champagne transition"
            title={`Switch to ${theme === 'dark' ? 'Clean White Light' : 'Obsidian Dark'} Theme`}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-champagne" />
                <span className="hidden sm:inline text-[11px] font-medium">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-champagne" />
                <span className="hidden sm:inline text-[11px] font-medium">Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-charcoal border border-gold-subtle text-[11px] text-ivory hover:border-champagne transition"
            title="Sign in, register, or switch authenticated role"
          >
            {currentUser ? (
              <>
                <User className="w-3 h-3 text-champagne" />
                <span className="font-medium max-w-[100px] truncate">{currentUser.fullName.split(' ')[0]}</span>
                <span className="text-[9px] text-champagne uppercase font-mono">({currentUser.role})</span>
              </>
            ) : (
              <>
                <LogIn className="w-3 h-3 text-champagne" />
                <span className="font-medium">Sign In</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
