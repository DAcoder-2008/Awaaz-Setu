import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { ChatMessageItem, ChatRoleMode, ChatSessionItem } from '../types';

interface CivicChatbotPanelProps {
  open: boolean;
  onClose: () => void;
  contextMode: 'citizen' | 'engineer';
  initialPrompt?: string;
}

const ROLE_OPTIONS: Array<{
  id: ChatRoleMode;
  label: string;
  sublabel: string;
  icon: string;
}> = [
  {
    id: 'sahayak',
    label: 'Civic Sahayak',
    sublabel: 'General · gemini-4-hydrogen',
    icon: 'support_agent',
  },
  {
    id: 'fast_faq',
    label: 'Quick Lookup',
    sublabel: 'Fast · gemini-3.1-flash-lite',
    icon: 'bolt',
  },
  {
    id: 'ops_strategist',
    label: 'Ops Strategist',
    sublabel: 'Complex · High Reasoning',
    icon: 'hub',
  },
  {
    id: 'root_cause',
    label: 'Root-Cause',
    sublabel: 'Deep · XHigh Reasoning',
    icon: 'engineering',
  },
];

const CITIZEN_STARTERS = [
  'Which water pipeline tickets are currently active near Prernatirth Derasar?',
  'How do I escalate a P1 water leak and what is the SLA target?',
  'Explain in Gujarati how neighborhood co-signing speeds up squad dispatch.',
];

const ENGINEER_STARTERS = [
  'Prioritize all open Ward 14 tickets and recommend squad dispatch order.',
  'Perform a root-cause diagnostic on the Prernatirth Derasar 350mm DI pipeline leak.',
  'Draft a concise Gujarati + English WhatsApp advisory for Ward 14 water pressure drop.',
];

export const CivicChatbotPanel: React.FC<CivicChatbotPanelProps> = ({
  open,
  onClose,
  contextMode,
  initialPrompt,
}) => {
  const { user, signInWithGoogle, signingIn, authFetch } = useAuth();
  const [roleMode, setRoleMode] = useState<ChatRoleMode>(
    contextMode === 'engineer' ? 'ops_strategist' : 'sahayak'
  );
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  useEffect(() => {
    if (open && initialPrompt) {
      setInput(initialPrompt);
    }
  }, [open, initialPrompt]);

  useEffect(() => {
    setRoleMode(contextMode === 'engineer' ? 'ops_strategist' : 'sahayak');
  }, [contextMode]);

  const loadMessages = useCallback(
    async (sessionId: number) => {
      try {
        const res = await authFetch(`/api/chat/sessions/${sessionId}/messages`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not load chat history.');
        }
        setMessages(data.messages || []);
        if (data.session?.roleMode) {
          setRoleMode(data.session.roleMode);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to load thread.');
      }
    },
    [authFetch]
  );

  const loadSessions = useCallback(async () => {
    if (!user) return;
    setLoadingSessions(true);
    setError(null);
    try {
      const res = await authFetch('/api/chat/sessions');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load sessions.');
      }
      const list: ChatSessionItem[] = data.sessions || [];
      setSessions(list);
      if (list.length > 0 && !activeSessionId) {
        setActiveSessionId(list[0].id);
        await loadMessages(list[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch chat history.');
    } finally {
      setLoadingSessions(false);
    }
  }, [user, authFetch, activeSessionId, loadMessages]);

  useEffect(() => {
    if (open && user) {
      void loadSessions();
    }
  }, [open, user, loadSessions]);

  const createNewSession = async (chosenRole: ChatRoleMode, titleHint?: string) => {
    const res = await authFetch('/api/chat/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roleMode: chosenRole,
        title: titleHint
          ? titleHint.slice(0, 60)
          : ROLE_OPTIONS.find((r) => r.id === chosenRole)?.label || 'Civic Assistant',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not create chat session.');
    }
    const created: ChatSessionItem = data.session;
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setMessages([]);
    return created.id;
  };

  const handleStartNewThread = async () => {
    if (!user) return;
    setError(null);
    try {
      await createNewSession(roleMode);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create new thread.');
    }
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      setError('Please sign in with Google to use AwaazSetu AI Assistant.');
      return;
    }

    setError(null);
    setSending(true);
    if (!textOverride) setInput('');

    try {
      let sid = activeSessionId;
      if (!sid) {
        sid = await createNewSession(roleMode, text);
      }

      const optimisticUser: ChatMessageItem = {
        id: Date.now(),
        sessionId: sid,
        sender: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);

      const res = await authFetch(`/api/chat/sessions/${sid}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text, roleMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Assistant could not reply.');
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage as ChatMessageItem,
        data.modelMessage as ChatMessageItem,
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  const starters = contextMode === 'engineer' ? ENGINEER_STARTERS : CITIZEN_STARTERS;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="AwaazSetu Civic AI Assistant"
    >
      <div className="w-full max-w-lg bg-surface-container-lowest h-full shadow-2xl flex flex-col">
        {/* Top Header */}
        <div className="px-5 py-4 bg-primary text-on-primary flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-on-primary/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">forum</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">
                AwaazSetu AI Civic Assistant
              </h2>
              <p className="text-[11px] text-on-primary-container truncate">
                Multi-turn Ward 14 Context • {contextMode === 'engineer' ? 'Dispatch Mode' : 'Citizen Mode'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-on-primary/15 hover:bg-on-primary/25 flex items-center justify-center shrink-0"
            aria-label="Close AI Assistant"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Role / Reasoning Mode Selector */}
        <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
              Assistant Role &amp; Depth
            </span>
            {user && (
              <div className="flex items-center gap-1.5">
                {sessions.length > 0 && (
                  <select
                    value={activeSessionId ?? ''}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      if (nextId) {
                        setActiveSessionId(nextId);
                        void loadMessages(nextId);
                      }
                    }}
                    className="max-w-[140px] bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-2 py-1 text-[11px] font-semibold text-on-surface"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleStartNewThread}
                  className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-bold hover:bg-primary-fixed-dim"
                >
                  + New Chat
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {ROLE_OPTIONS.map((role) => {
              const selected = roleMode === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setRoleMode(role.id)}
                  className={`p-2 rounded-xl text-left flex items-center gap-2 transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0">
                    {role.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight truncate">{role.label}</div>
                    <div
                      className={`text-[10px] truncate ${
                        selected ? 'text-on-primary-container' : 'text-on-surface-variant'
                      }`}
                    >
                      {role.sublabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface">
          {!user ? (
            <div className="bg-surface-container-lowest rounded-2xl p-6 text-center space-y-3 shadow-sm my-6">
              <span className="material-symbols-outlined text-4xl text-primary">lock_person</span>
              <h3 className="text-sm font-bold text-on-surface">
                Sign In to Access Ward 14 AI Thread
              </h3>
              <p className="text-xs text-on-surface-variant">
                Sign in with your Google account so your multi-turn civic conversations stay saved
                across sessions.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={signInWithGoogle}
                className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold shadow-sm hover:bg-primary-container disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          ) : (
            <>
              {loadingSessions && messages.length === 0 && (
                <div className="text-center py-8 text-xs text-on-surface-variant">
                  Loading conversation history...
                </div>
              )}

              {!loadingSessions && messages.length === 0 && (
                <div className="space-y-3 py-2">
                  <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm space-y-1">
                    <div className="text-xs font-bold text-primary">
                      Live Ward 14 Telemetry Loaded
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Ask follow-up questions across turns. Your conversation remembers previous
                      replies and current Bodakdev Ward 14 tickets &amp; squads.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase text-outline px-1">
                      Suggested Prompts
                    </span>
                    {starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt)}
                        className="w-full text-left p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-primary text-on-primary rounded-br-sm'
                          : 'bg-surface-container-lowest text-on-surface shadow-sm rounded-bl-sm'
                      }`}
                    >
                      {msg.content}
                    </div>
                    {!isUser && msg.modelUsed && (
                      <span className="text-[10px] text-outline mt-1 px-1">
                        {msg.modelUsed}
                      </span>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="bg-surface-container-lowest px-4 py-2.5 rounded-2xl shadow-sm text-xs text-on-surface-variant flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    <span>Thinking with Ward 14 context...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <div className="px-4 py-2 bg-error-container text-on-error-container text-xs font-medium flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-on-error-container font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 bg-surface-container-lowest border-t border-outline-variant/30 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!user || sending}
            placeholder="Ask in English, Hindi, or Gujarati..."
            className="flex-1 bg-surface-container-low rounded-full px-4 py-2.5 text-xs text-on-surface placeholder:text-outline focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!user || sending || !input.trim()}
            className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 disabled:opacity-50 hover:bg-primary-container"
            aria-label="Send message"
          >
            <span className="material-symbols-outlined text-[20px]">send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
