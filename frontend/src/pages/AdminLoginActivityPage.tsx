import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import { monitoringApi } from '../api/monitoring';
import { DataTablePagination } from '../components/DataTablePagination';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatCard } from '../components/StatCard';
import type {
  AuditLogResponse,
  MonitoringSummaryResponse,
  PageResponse,
  RoleName,
} from '../types/api';
import { formatDateTime } from '../utils/format';

function parseClientMetadata(metadata?: string | null): { ip?: string; userAgent?: string; reason?: string } {
  if (!metadata) return {};
  try {
    return JSON.parse(metadata) as { ip?: string; userAgent?: string; reason?: string };
  } catch {
    return {};
  }
}

function getOutcomeBadge(action: string): string {
  if (action === 'USER_LOGIN_FAILURE') {
    return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300';
  }
  if (action === 'USER_LOGOUT') {
    return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300';
  }
  return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300';
}

export function AdminLoginActivityPage() {
  const [summary, setSummary] = useState<MonitoringSummaryResponse | null>(null);
  const [pageData, setPageData] = useState<PageResponse<AuditLogResponse> | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleName | ''>('');
  const [outcome, setOutcome] = useState<'ALL' | 'SUCCESS' | 'FAILURE' | 'LOGOUT'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, logs] = await Promise.all([
        monitoringApi.getSummary(),
        monitoringApi.getLoginActivity({
          email: email.trim() || undefined,
          role: role || undefined,
          outcome,
          from: fromDate ? new Date(fromDate).toISOString() : undefined,
          to: toDate ? new Date(toDate).toISOString() : undefined,
          page,
          size: 25,
        }),
      ]);
      setSummary(sum);
      setPageData(logs);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [email, fromDate, outcome, page, role, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetFilters = () => {
    setEmail('');
    setRole('');
    setOutcome('ALL');
    setFromDate('');
    setToDate('');
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Login Activity
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor successful sign-ins, failed authentication attempts, IP addresses, and correlation IDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Successful Logins (24h)"
            value={summary.recentSuccessfulLogins24h}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            title="Failed Attempts (24h)"
            value={summary.recentFailedLogins24h}
            icon={<AlertTriangle className="h-5 w-5" />}
            accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
          />
          <StatCard
            title="Active Users"
            value={`${summary.activeUsers} / ${summary.totalUsers}`}
            icon={<Users className="h-5 w-5" />}
            accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
          />
          <StatCard
            title="Pending Access Requests"
            value={summary.pendingAccessRequests}
            icon={<Clock className="h-5 w-5" />}
            accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-5">
          <input
            type="search"
            placeholder="Filter by email..."
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setPage(0);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as RoleName | '');
              setPage(0);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">All Roles</option>
            <option value="ROLE_ADMIN">Admin</option>
            <option value="ROLE_HR">HR</option>
            <option value="ROLE_EMPLOYEE">Employee</option>
          </select>
          <select
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value as 'ALL' | 'SUCCESS' | 'FAILURE' | 'LOGOUT');
              setPage(0);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="ALL">All Outcomes</option>
            <option value="SUCCESS">Success Only</option>
            <option value="FAILURE">Failures Only</option>
            <option value="LOGOUT">Logouts Only</option>
          </select>
          <input
            type="datetime-local"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(0);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <div className="flex gap-2">
            <input
              type="datetime-local"
              aria-label="To date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={resetFilters}
              title="Reset filters"
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading login telemetry..." />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : !pageData || pageData.content.length === 0 ? (
        <EmptyState
          title="No authentication events match filters"
          description="Sign-in attempts and logouts appear here chronologically as users authenticate."
          icon={<KeyRound className="h-6 w-6" />}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Timestamp
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Account / Email
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Event
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Network &amp; Device
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {pageData.content.map((entry) => {
                  const meta = parseClientMetadata(entry.metadata);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        {entry.actorUserId ? (
                          <Link
                            to={`/users/${entry.actorUserId}`}
                            className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {entry.actorEmail}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {entry.actorEmail}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getOutcomeBadge(
                            entry.action
                          )}`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        <p className="font-mono text-slate-800 dark:text-slate-200">
                          {meta.ip ?? 'IP not captured'}
                        </p>
                        {meta.userAgent && (
                          <p className="truncate text-[11px] text-slate-400" title={meta.userAgent}>
                            {meta.userAgent}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <p>{entry.details}</p>
                        {entry.correlationId && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            ID: {entry.correlationId}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <DataTablePagination
            page={pageData.page}
            totalPages={pageData.totalPages}
            totalElements={pageData.totalElements}
            size={pageData.size}
            onPageChange={setPage}
          />
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <ShieldCheck className="h-4 w-4 text-indigo-500" />
        <span>Only administrators can view login activity telemetry.</span>
      </div>
    </div>
  );
}
