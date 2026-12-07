import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, ArrowRight, ShieldAlert, Bot, RotateCcw, BookOpen } from 'lucide-react';
import { api } from '../../services/apiClient';
import { AiChatResponse, PolicyCitationChunk, UserProfile } from '../../types';

interface VaultAiDrawerProps {
  currentTab: string;
  currentUser: UserProfile | null;
  onNavigate: (tab: string) => void;
}

interface Message {
  sender: 'user' | 'ai';
  text: string;
  route?: string;
  actionLabel?: string;
  citations?: PolicyCitationChunk[];
  modelUsed?: string;
  latencyMs?: number;
  timestamp: string;
}

// XSS-safe inline text renderer (handles **bold** and `code` via React nodes, never dangerouslySetInnerHTML)
function renderInlineTokens(text: string): React.ReactNode[] {
  const segments = text.split(/(\*\*.*?\*\*|`.*?`)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={i} className="text-ivory font-semibold">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
      return (
        <code key={i} className="px-1.5 py-0.5 rounded bg-surface-elevated text-champagne font-mono text-[11px]">
          {seg.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

const FormattedAiText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed">
      {lines.map((line, idx) => {
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-serif font-bold text-sm text-champagne pt-1">
              {line.replace('### ', '')}
            </h4>
          );
        }
        if (line.trim().startsWith('• ') || line.trim().startsWith('- ')) {
          const content = line.trim().replace(/^[•-]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-champagne font-bold">•</span>
              <span>{renderInlineTokens(content)}</span>
            </div>
          );
        }
        if (line.trim()) {
          return <p key={idx}>{renderInlineTokens(line)}</p>;
        }
        return <div key={idx} className="h-1" />;
      })}
    </div>
  );
};

export const VaultAiDrawer: React.FC<VaultAiDrawerProps> = ({ currentTab, currentUser, onNavigate }) => {
  const buildWelcomeMessage = (): Message => ({
    sender: 'ai',
    text: `Good day${currentUser?.fullName ? `, ${currentUser.fullName.split(' ')[0]}` : ''}. I am **VAULT AI**, your wealth intelligence co-pilot.\n\nI read your authenticated portfolio (balances, Fixed Deposits, savings goals) alongside published bank policy documents in read-only mode. Ask about maturities, liquidity rules, or compound growth.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [promptSuggestions, setPromptSuggestions] = useState<string[]>([
    'How much money do I have in total?',
    'Which of my fixed deposits matures first?',
    'What penalty applies if I break an FD early?',
    'Why is my available balance lower than total balance?',
  ]);

  const [messages, setMessages] = useState<Message[]>([buildWelcomeMessage()]);
  const [conversationHistory, setConversationHistory] = useState<Array<{ role: string; content: string }>>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const resetSession = () => {
    setConversationHistory([]);
    setMessages([buildWelcomeMessage()]);
    setPromptSuggestions([
      'How much money do I have in total?',
      'Which of my fixed deposits matures first?',
      'What penalty applies if I break an FD early?',
      'Why is my available balance lower than total balance?',
    ]);
  };

  const handleSend = async (textToSend?: string) => {
    const prompt = (textToSend || input).trim();
    if (!prompt || loading) return;

    setInput('');
    const userMsg: Message = {
      sender: 'user',
      text: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await api.post<AiChatResponse>('/ai/chat', {
        prompt,
        activeRoute: `/${currentTab}`,
        history: conversationHistory.slice(-10),
      });

      const aiMsg: Message = {
        sender: 'ai',
        text: response.reply,
        route: response.suggestedNavigationRoute,
        actionLabel: response.suggestedActionLabel,
        citations: response.citations,
        modelUsed: response.modelUsed,
        latencyMs: response.latencyMs,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);

      setConversationHistory((prev) => [
        ...prev,
        { role: 'user', content: prompt },
        { role: 'model', content: response.reply },
      ]);

      if (response.followUpSuggestions && response.followUpSuggestions.length > 0) {
        setPromptSuggestions(response.followUpSuggestions);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: err?.message || 'Unable to reach the AI service at this moment. Core banking features remain operational.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Entry Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-full bg-[var(--card-solid)] border border-gold-bright shadow-xl hover:scale-105 transition-transform duration-200 group"
        >
          <div className="w-8 h-8 rounded-full bg-champagne/20 flex items-center justify-center text-champagne group-hover:bg-champagne group-hover:text-[#121418] transition-colors">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold text-ivory tracking-wide">
            VAULT <span className="text-champagne">AI</span>
          </span>
          <span className="w-2 h-2 rounded-full bg-success" />
        </button>
      )}

      {/* Expandable Chat Drawer */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-lg h-[620px] max-h-[85vh] bg-[var(--card-solid)] border border-gold-bright rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 bg-charcoal border-b border-gold-subtle flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-champagne/15 border border-gold-subtle flex items-center justify-center text-champagne">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-serif font-bold text-ivory tracking-wide flex items-center gap-1.5">
                  VAULT <span className="text-champagne">AI</span>
                  <span className="text-[10px] font-sans px-1.5 py-0.5 rounded bg-[var(--card-solid)] border border-gold-subtle text-champagne font-semibold">
                    RAG · Read-Only
                  </span>
                </h3>
                <p className="text-[10px] text-stone-muted">Scope: /{currentTab} • Multi-turn Memory Active</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetSession}
                title="Reset conversation"
                className="p-1.5 rounded-lg text-stone-muted hover:text-ivory hover:bg-surface-elevated transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close VAULT AI drawer"
                className="p-1.5 rounded-lg text-stone-muted hover:text-ivory hover:bg-surface-elevated transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[var(--color-obsidian)]">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-champagne/20 text-ivory border border-gold-subtle rounded-br-none'
                      : 'bg-[var(--card-solid)] text-ivory border border-gold-subtle rounded-bl-none shadow-sm'
                  }`}
                >
                  <FormattedAiText text={m.text} />

                  {/* Grounded RAG Policy Citations */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-gold-subtle/50 space-y-1.5">
                      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-champagne font-semibold">
                        <BookOpen className="w-3 h-3" />
                        <span>Policy Citations</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {m.citations.map((c) => (
                          <span
                            key={c.documentId}
                            title={`${c.section}: ${c.excerpt}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-charcoal border border-gold-subtle text-[10px] text-ivory"
                          >
                            <span className="font-mono font-semibold text-champagne">{c.documentId}</span>
                            <span className="text-stone-muted truncate max-w-[140px]">{c.title}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Navigation Action Button */}
                  {m.route && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = m.route!.replace('/', '');
                        onNavigate(target === '' ? 'dashboard' : target === 'fixed-deposits' ? 'fds' : target);
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-gold-outline text-xs font-semibold"
                    >
                      <span>{m.actionLabel || 'Open View'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="text-[10px] text-stone-muted mt-1 px-1 flex items-center gap-2">
                  <span>{m.timestamp}</span>
                  {m.modelUsed && <span className="font-mono opacity-80">• {m.modelUsed}</span>}
                  {typeof m.latencyMs === 'number' && <span className="font-mono opacity-80">({m.latencyMs}ms)</span>}
                </span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-stone-muted text-xs p-2">
                <div className="w-2 h-2 rounded-full bg-champagne animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-champagne animate-bounce [animation-delay:0.15s]" />
                <div className="w-2 h-2 rounded-full bg-champagne animate-bounce [animation-delay:0.3s]" />
                <span>Retrieving policy citations &amp; portfolio context...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Follow-Ups */}
          <div className="px-4 py-2 border-t border-gold-subtle bg-charcoal flex gap-2 overflow-x-auto no-scrollbar">
            {promptSuggestions.map((prompt, i) => (
              <button
                type="button"
                key={i}
                onClick={() => handleSend(prompt)}
                className="whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] bg-[var(--card-solid)] border border-gold-subtle text-ivory hover:border-champagne hover:text-champagne transition shadow-sm"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-[var(--card-solid)] border-t border-gold-subtle flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about maturities, balances, penalties, or TDS..."
              className="flex-1 bg-[var(--input-bg)] border border-gold-subtle rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-ivory placeholder:text-stone-muted focus:outline-none focus:border-champagne"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-xl btn-gold"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Footer Disclaimer */}
          <div className="px-4 py-1.5 bg-[var(--sub-bar-bg)] text-[10px] text-stone-muted text-center border-t border-gold-subtle flex items-center justify-center gap-1.5">
            <ShieldAlert className="w-3 h-3 text-champagne shrink-0" />
            <span>Read-only educational wealth simulation. Not certified financial advice.</span>
          </div>
        </div>
      )}
    </>
  );
};
