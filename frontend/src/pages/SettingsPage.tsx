import { Sun, Moon, Server, Shield } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../api/client';
import { formatRoleLabel } from '../utils/format';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  const swaggerUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '') + '/swagger-ui.html';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Workspace appearance, backend connectivity, and session information.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-semibold">Appearance</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Choose between light and dark mode for the dashboard interface.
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
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-indigo-500" />
            <h3 className="text-base font-semibold">API & Documentation</h3>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Backend API Base URL</dt>
              <dd className="font-mono text-xs">{API_BASE_URL}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Swagger / OpenAPI UI</dt>
              <dd className="mt-0.5 space-y-1">
                {API_BASE_URL.startsWith('/') ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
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

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-500" />
            <h3 className="text-base font-semibold">Active Session & Permissions</h3>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Signed in as <strong>{user?.email}</strong> with roles:{' '}
            <strong>{user?.roles.map(formatRoleLabel).join(', ')}</strong>. Authentication uses
            short-lived Bearer JWT access tokens paired with rotating refresh tokens stored in
            browser <code>sessionStorage</code> (never <code>localStorage</code>, and passwords are
            never stored client-side).
          </p>
        </div>
      </div>
    </div>
  );
}
