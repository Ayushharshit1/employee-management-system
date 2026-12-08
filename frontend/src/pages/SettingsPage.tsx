import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Server,
  Shield,
  Activity,
  CheckCircle2,
  XCircle,
  Copy,
  RefreshCw,
  SlidersHorizontal,
  Link2,
  LogOut,
  RotateCcw,
  UserCog,
  Lock,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { API_BASE_URL, extractApiError } from '../api/client';
import { authApi } from '../api/auth';
import { employeesApi } from '../api/employees';
import { StatCard } from '../components/StatCard';
import { formatRoleLabel } from '../utils/format';

const PREFS_STORAGE_KEY = 'ems_workspace_prefs';

interface WorkspacePreferences {
  compactTables: boolean;
  showQuickActions: boolean;
  exportConfirmToast: boolean;
  autoRefreshHealth: boolean;
  defaultReportYear: number;
}

function loadPreferences(defaultYear: number): WorkspacePreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
      return {
        compactTables: Boolean(parsed.compactTables),
        showQuickActions: parsed.showQuickActions ?? true,
        exportConfirmToast: parsed.exportConfirmToast ?? true,
        autoRefreshHealth: parsed.autoRefreshHealth ?? true,
        defaultReportYear: parsed.defaultReportYear ?? defaultYear,
      };
    }
  } catch {
    // Ignore malformed local preference storage.
  }
  return {
    compactTables: false,
    showQuickActions: true,
    exportConfirmToast: true,
    autoRefreshHealth: true,
    defaultReportYear: defaultYear,
  };
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, isAdmin, isPrivileged, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();
  const [prefs, setPrefs] = useState<WorkspacePreferences>(() => loadPreferences(currentYear));

  const [healthStatus, setHealthStatus] = useState<'CHECKING' | 'UP' | 'DOWN'>('CHECKING');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [linkedEmployeeId, setLinkedEmployeeId] = useState<number | null>(null);
  const [employeeLinked, setEmployeeLinked] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(false);

  const rootBase = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  const healthUrl = `${rootBase}/actuator/health`;
  const swaggerUrl = `${rootBase}/swagger-ui.html`;

  const savePrefs = (next: WorkspacePreferences, notify = true) => {
    setPrefs(next);
    document.documentElement.dataset.density = next.compactTables ? 'compact' : 'comfortable';
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues.
    }
    if (notify) {
      showToast('Workspace preference updated', 'success');
    }
  };

  const runDiagnostics = useCallback(async () => {
    setHealthStatus('CHECKING');
    const started = performance.now();
    try {
      const [healthRes, linkRes] = await Promise.all([
        fetch(healthUrl, { cache: 'no-store' }),
        employeesApi.getMyLinkStatus().catch(() => ({ linked: false, employeeId: null })),
      ]);
      const elapsed = Math.max(1, Math.round(performance.now() - started));
      setLatencyMs(elapsed);
      setLastCheckedAt(new Date().toLocaleTimeString());
      setEmployeeLinked(Boolean(linkRes?.linked));
      setLinkedEmployeeId(linkRes?.employeeId ?? null);

      if (healthRes.ok) {
        const json = (await healthRes.json()) as { status?: string };
        setHealthStatus(json.status === 'UP' ? 'UP' : 'DOWN');
      } else {
        setHealthStatus('DOWN');
      }
    } catch {
      setLatencyMs(null);
      setLastCheckedAt(new Date().toLocaleTimeString());
      setHealthStatus('DOWN');
    }
  }, [healthUrl]);

  useEffect(() => {
    void runDiagnostics();
  }, [runDiagnostics]);

  const handleCopyApiUrl = async () => {
    try {
      await navigator.clipboard.writeText(API_BASE_URL);
      showToast('API base URL copied', 'success');
    } catch {
      showToast('Copy unavailable in this browser context', 'info');
    }
  };

  const handleVerifySession = async () => {
    setVerifyingSession(true);
    try {
      const me = await authApi.me();
      showToast('Session verified', 'success', `Active principal: ${me.email}`);
    } catch (err) {
      showToast('Session check failed', 'error', extractApiError(err).message);
    } finally {
      setVerifyingSession(false);
    }
  };

  const handleResetPrefs = () => {
    const defaults: WorkspacePreferences = {
      compactTables: false,
      showQuickActions: true,
      exportConfirmToast: true,
      autoRefreshHealth: true,
      defaultReportYear: currentYear,
    };
    savePrefs(defaults, false);
    showToast('Workspace preferences reset to defaults', 'info');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const primaryRole = user?.roles[0] ? formatRoleLabel(user.roles[0]) : 'GUEST';

  const permissions = [
    { label: 'Executive Workforce Dashboard', scope: 'Admin / HR / Employee', allowed: true },
    { label: 'Employee Directory & Profile View', scope: 'Admin / HR / Self', allowed: true },
    { label: 'Department Creation & Organization Edit', scope: 'Admin only', allowed: isAdmin },
    { label: 'Leave Approvals & Balance Allocation', scope: 'Admin / HR', allowed: isPrivileged },
    { label: 'HR Analytics & CSV/PDF Reports', scope: 'Admin / HR', allowed: isPrivileged },
    { label: 'Immutable Audit Trail Access', scope: 'Admin only', allowed: isAdmin },
    { label: 'User Onboarding & RBAC Role Assignment', scope: 'Admin only', allowed: isAdmin },
  ];

  const grantedCount = permissions.filter((p) => p.allowed).length;
  const grantedPct = Math.round((grantedCount / permissions.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Workspace preferences, live backend diagnostics, RBAC permissions, and session security.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetPrefs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={() => void runDiagnostics()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${healthStatus === 'CHECKING' ? 'animate-spin' : ''}`} />
            Run Diagnostics
          </button>
        </div>
      </div>

      {/* System & Account Telemetry Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Backend Health"
          value={healthStatus}
          subtitle={lastCheckedAt ? `Checked at ${lastCheckedAt}` : 'Probing /actuator/health...'}
          badgeText={latencyMs !== null ? `${latencyMs} ms` : 'Actuator'}
          badgeClass={
            healthStatus === 'UP'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
          }
          progressPercent={healthStatus === 'UP' ? 100 : 25}
          progressBarClass={healthStatus === 'UP' ? 'bg-emerald-500' : 'bg-amber-500'}
          icon={<Activity className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Theme Mode"
          value={theme === 'dark' ? 'Dark' : 'Light'}
          subtitle="Browser theme synced"
          badgeText="Active UI"
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={100}
          icon={theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
        />
        <StatCard
          title="Active Role Scope"
          value={primaryRole}
          subtitle={`${grantedCount} of ${permissions.length} portal capabilities`}
          badgeText={`${grantedPct}% access`}
          badgeClass="bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300"
          progressPercent={grantedPct}
          progressBarClass="bg-violet-500"
          icon={<Shield className="h-5 w-5" />}
          accentClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
        />
        <StatCard
          title="HR Profile Link"
          value={employeeLinked && linkedEmployeeId ? `#${linkedEmployeeId}` : 'System'}
          subtitle={employeeLinked ? 'Linked to employee record' : 'Privileged admin session'}
          badgeText={employeeLinked ? 'Linked' : 'Unlinked'}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={employeeLinked ? 100 : 60}
          progressBarClass="bg-sky-500"
          icon={<Link2 className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
      </div>

      {/* Main Configuration Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Appearance & Workspace Preferences */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Appearance &amp; Workspace Preferences
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Choose interface theme and persisted display preferences stored locally in your browser.
          </p>

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                theme === 'light'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <Sun className="h-4 w-4" />
              Light Mode
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                theme === 'dark'
                  ? 'border-indigo-500 bg-indigo-950/60 text-indigo-300'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark Mode
            </button>
          </div>

          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Dashboard Quick Actions Bar
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Show shortcut actions for onboarding and leave reviews
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.showQuickActions}
                onChange={(e) => savePrefs({ ...prefs, showQuickActions: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Compact Directory Density
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Prefer tighter row spacing for high-volume HR tables
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.compactTables}
                onChange={(e) => savePrefs({ ...prefs, compactTables: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Auto-Run Connectivity Check
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify Spring Boot Actuator health automatically when opening Settings
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.autoRefreshHealth}
                onChange={(e) => savePrefs({ ...prefs, autoRefreshHealth: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <div className="flex items-center justify-between gap-4 pt-3">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Default Analytics Fiscal Year
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Preferred reporting horizon for growth &amp; leave charts
                </p>
              </div>
              <select
                value={prefs.defaultReportYear}
                onChange={(e) =>
                  savePrefs({ ...prefs, defaultReportYear: Number(e.target.value) })
                }
                aria-label="Default analytics fiscal year"
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>
                    FY {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Live API & Environment Diagnostics */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-indigo-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                API Connectivity &amp; Diagnostics
              </h3>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                healthStatus === 'UP'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  healthStatus === 'UP' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {healthStatus === 'UP' ? 'API Reachable' : healthStatus}
            </span>
          </div>

          <dl className="mt-4 space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Backend API Base URL
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs text-slate-900 dark:text-slate-100">
                  {API_BASE_URL}
                </dd>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyApiUrl()}
                className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                title="Copy API URL"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Health Endpoint
                </dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {healthUrl}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Deployment Mode
                </dt>
                <dd className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {API_BASE_URL.startsWith('/') ? 'Nginx Reverse Proxy (Docker)' : 'Direct Local Dev'}
                </dd>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/50">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Swagger / OpenAPI Documentation
              </dt>
              <dd className="mt-1">
                {API_BASE_URL.startsWith('/') ? (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Disabled in production mode (<code className="font-mono">SWAGGER_ENABLED=false</code>). Available in <code className="font-mono">dev</code> profile at <code className="font-mono">/swagger-ui.html</code>.
                  </p>
                ) : (
                  <a
                    href={swaggerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {swaggerUrl}
                  </a>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* RBAC Capability Matrix */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-violet-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Role-Based Access Matrix
              </h3>
            </div>
            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
              {user?.roles.map(formatRoleLabel).join(' · ')}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Permissions enforced server-side by Spring Security method guards and JWT filters.
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {permissions.map((perm) => (
              <div key={perm.label} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {perm.label}
                  </p>
                  <p className="text-[11px] text-slate-400">Required scope: {perm.scope}</p>
                </div>
                {perm.allowed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Granted
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Restricted
                  </span>
                )}
              </div>
            ))}
          </div>

          {isAdmin && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Link
                to="/users"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Manage User Roles →
              </Link>
              <Link
                to="/audit-logs"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Review Security Audit Trail →
              </Link>
            </div>
          )}
        </div>

        {/* Active Session & Token Architecture */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Active Session &amp; Token Security
              </h3>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Authenticated Principal
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {user?.email}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                User ID #{user?.id} · Roles: {user?.roles.map(formatRoleLabel).join(', ')}
              </p>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Authentication uses short-lived Bearer JWT access tokens paired with rotating refresh
              tokens stored in browser <code className="font-mono">sessionStorage</code> (never{' '}
              <code className="font-mono">localStorage</code>, and passwords are never stored
              client-side).
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              disabled={verifyingSession}
              onClick={() => void handleVerifySession()}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {verifyingSession ? 'Verifying...' : 'Verify Session Token'}
            </button>
            <Link
              to="/profile"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Open Profile
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
