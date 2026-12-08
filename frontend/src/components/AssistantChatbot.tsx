import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Send,
  X,
  Trash2,
  Sparkles,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  processAssistantQuery,
  type AssistantActionLink,
  type AssistantDetailItem,
} from '../utils/assistantEngine';

interface ChatMessage {
  id: number;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  items?: AssistantDetailItem[];
  links?: AssistantActionLink[];
}

export function AssistantChatbot() {
  const { user, isAdmin, isPrivileged } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const msgCounterRef = useRef(2);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const buildWelcomeMessage = (): ChatMessage => ({
    id: 1,
    sender: 'assistant',
    text: isPrivileged
      ? 'Hi! Ask me about live workforce stats, employee lookup (e.g. "find Aarav"), pending leaves, departments, system health, or audit logs.'
      : 'Hi! Ask me about your leave balances, leave history, active departments, your profile, or system health.',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [buildWelcomeMessage()]);

  const quickPrompts = isAdmin
    ? [
        'Workforce summary',
        'Pending leaves',
        'Find Aarav',
        'List departments',
        'Recent audit logs',
        'System health',
      ]
    : isPrivileged
    ? ['Workforce summary', 'Pending leaves', 'Find Aarav', 'List departments', 'System health']
    : ['My leave balances', 'List departments', 'My profile', 'System health'];

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, messages.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: msgCounterRef.current++,
      sender: 'user',
      text: trimmed,
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const reply = await processAssistantQuery(trimmed, { user, isAdmin, isPrivileged });
      const botMsg: ChatMessage = {
        id: msgCounterRef.current++,
        sender: 'assistant',
        text: reply.text,
        items: reply.items,
        links: reply.links,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {open ? (
        <section
          aria-label="EMS Assistant Chatbot"
          className="flex h-[540px] max-h-[calc(100vh-6rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:w-[400px]"
        >
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold leading-none">EMS Assistant</h3>
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                </div>
                <p className="mt-1 text-[11px] text-indigo-100">
                  Live MySQL Queries · RBAC Enforced
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMessages([buildWelcomeMessage()])}
                title="Clear conversation"
                aria-label="Clear chat"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close EMS Assistant"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                    msg.sender === 'user'
                      ? 'rounded-br-sm bg-indigo-600 text-white'
                      : 'rounded-bl-sm border border-slate-200/90 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.items && msg.items.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      {msg.items.map((item) => {
                        const content = (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1.5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-800 dark:hover:bg-slate-800/70">
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-semibold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {item.subtitle}
                              </p>
                            </div>
                            {item.badge && (
                              <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                                {item.badge}
                              </span>
                            )}
                          </div>
                        );
                        return item.to ? (
                          <Link key={`${item.title}-${item.subtitle}`} to={item.to} onClick={() => setOpen(false)}>
                            {content}
                          </Link>
                        ) : (
                          <div key={`${item.title}-${item.subtitle}`}>{content}</div>
                        );
                      })}
                    </div>
                  )}

                  {msg.links && msg.links.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.links.map((link) => (
                        <Link
                          key={link.to}
                          to={link.to}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                <span className="mt-1 px-1 text-[10px] text-slate-400">{msg.timestamp}</span>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                <span>Querying live Spring Boot API...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendPrompt(prompt)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about staff, leaves, health..."
              aria-label="Ask EMS Assistant"
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open EMS Assistant"
          className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition-all hover:scale-[1.03] hover:shadow-xl"
        >
          <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
          <span>EMS Assistant</span>
        </button>
      )}
    </div>
  );
}
