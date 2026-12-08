import React, { useEffect, useState } from 'react';
import {
  Activity,
  BriefcaseBusiness,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
} from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { useTheme } from '../context/ThemeContext';

interface PublicAuthLayoutProps {
  badge?: string;
  headline?: string;
  description?: string;
  highlights?: Array<{
    title: string;
    detail: string;
    icon: 'security' | 'onboarding' | 'telemetry';
  }>;
  children: React.ReactNode;
}

const DEFAULT_HIGHLIGHTS: PublicAuthLayoutProps['highlights'] = [
  {
    icon: 'security',
    title: 'Zero-Trust RBAC & Session Revocation',
    detail:
      'Strict Admin, HR, and Employee boundaries with versioned JWT validation and instant account deactivation.',
  },
  {
    icon: 'onboarding',
    title: 'Admin-Controlled Access Invitations',
    detail:
      'Public visitors submit access requests with zero role escalation; approvals issue short-lived SHA-256 setup tokens.',
  },
  {
    icon: 'telemetry',
    title: 'Immutable Audit & Login Telemetry',
    detail:
      'Tracks authentication attempts, network context, correlation IDs, and administrative actions in an append-only ledger.',
  },
];

function renderHighlightIcon(kind: 'security' | 'onboarding' | 'telemetry') {
  if (kind === 'security') return <ShieldCheck className="h-4 w-4 text-indigo-400" />;
  if (kind === 'onboarding') return <UserPlus className="h-4 w-4 text-emerald-400" />;
  return <Activity className="h-4 w-4 text-sky-400" />;
}

export function PublicAuthLayout({
  badge = 'Enterprise Workforce Governance',
  headline = 'Secure workforce operations, built for auditability.',
  description = 'Manage employees, departments, leave approvals, controlled user onboarding, and real-time security telemetry in one cohesive platform.',
  highlights = DEFAULT_HIGHLIGHTS,
  children,
}: PublicAuthLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const [apiStatus, setApiStatus] = useState<'UP' | 'CHECKING' | 'OFFLINE'>('CHECKING');

  useEffect(() => {
    if (import.meta.env.MODE === 'test') {
      setApiStatus('UP');
      return;
    }
    let active = true;
    const healthUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/actuator/health`;
    fetch(healthUrl)
      .then((res) => {
        if (active) setApiStatus(res.ok ? 'UP' : 'OFFLINE');
      })
      .catch(() => {
        if (active) setApiStatus('OFFLINE');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#050816] dark:text-slate-100">
      {/* Subtle architectural gradient glow & faint grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(14,165,233,0.10),_transparent_45%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.22),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.12),_transparent_45%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.07)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]"
      />

      {/* Top minimal bar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 pt-5 sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-md shadow-indigo-500/25">
            <BriefcaseBusiness className="h-4.5 w-4.5" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Enterprise EMS
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-600 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 sm:inline-flex">
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === 'UP'
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]'
                  : apiStatus === 'CHECKING'
                  ? 'bg-amber-400 animate-pulse'
                  : 'bg-rose-500'
              }`}
            />
            <span>
              {apiStatus === 'UP'
                ? 'API Healthy'
                : apiStatus === 'CHECKING'
                ? 'Checking API'
                : 'API Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-xl border border-slate-200/90 bg-white/80 p-2.5 text-slate-600 shadow-sm backdrop-blur transition-colors hover:bg-white dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Showcase */}
      <main className="relative z-10 mx-auto grid min-h-[calc(100vh-4.5rem)] max-w-6xl items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <section className="hidden flex-col justify-center space-y-7 lg:col-span-6 lg:flex">
          <div className="space-y-4">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {badge}
            </span>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white xl:text-4xl">
              {headline}
            </h2>
            <p className="max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {description}
            </p>
          </div>

          <div className="space-y-3">
            {highlights?.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white/75 p-4 shadow-sm backdrop-blur-md transition-colors hover:border-indigo-200 dark:border-slate-800/80 dark:bg-slate-900/55 dark:hover:border-slate-700"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-slate-800">
                  {renderHighlightIcon(item.icon)}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {['Java 21', 'Spring Boot 3', 'JWT + RBAC', 'MySQL 8 + Flyway', 'React + TypeScript'].map(
              (tech) => (
                <span
                  key={tech}
                  className="rounded-lg border border-slate-200/80 bg-white/60 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
                >
                  {tech}
                </span>
              )
            )}
          </div>
        </section>

        <section className="mx-auto w-full max-w-md lg:col-span-6 lg:max-w-lg">{children}</section>
      </main>
    </div>
  );
}
