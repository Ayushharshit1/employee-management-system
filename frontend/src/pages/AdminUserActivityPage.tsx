import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserX,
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
  UserResponse,
} from '../types/api';
import { formatDateTime, formatRoleLabel } from '../utils/format';

const ACTIVITY_ACTIONS = [
  'USER_LOGIN_SUCCESS',
  'USER_LOGIN_FAILURE',
  'USER_LOGOUT',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_ACTIVATED',
  'USER_DEACTIVATED',
  'ACCESS_REQUEST_SUBMITTED',
  'ACCESS_REQUEST_APPROVED',
  'ACCESS_REQUEST_REJECTED',
  'INVITATION_SENT',
  'INVITATION_ACCEPTED',
  'EMPLOYEE_CREATED',
  'EMPLOYEE_UPDATED',
  'LEAVE_APPLIED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'LEAVE_CANCELLED',
];

export function AdminUserActivityPage() {
  const [tab, setTab] = useState<'USERS' | 'STREAM'>('USERS');
  const [summary, setSummary] = useState<MonitoringSummaryResponse | null>(null);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleName | ''>('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);

  const [usersPage, setUsersPage] = useState<PageResponse<UserResponse> | null>(null);
  const [activityPage, setActivityPage] = useState<PageResponse<AuditLogResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const fromIso = fromDate ? new Date(fromDate).toISOString() : undefined;
    const toIso = toDate ? new Date(toDate).toISOString() : undefined;
    try {
      const sum = await monitoringApi.getSummary();
      setSummary(sum);
      if (tab === 'USERS') {
        const users = await monitoringApi.getMonitoredUsers({
          email: email.trim() || undefined,
          role: role || undefined,
          active: activeFilter === 'ALL' ? '' : activeFilter === 'ACTIVE',
          from: fromIso,
          to: toIso,
          page,
          size: 20,
        });
        setUsersPage(users);
      } else {
        const events = await monitoringApi.getUserActivity({
          email: email.trim() || undefined,
          role: role || undefined,
          action: actionFilter || undefined,
          from: fromIso,
          to: toIso,
          page,
          size: 25,
        });
        setActivityPage(events);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [actionFilter, activeFilter, email, fromDate, page, role, tab, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetFilters = () => {
    setEmail('');
    setRole('');
    setActiveFilter('ALL');
    setActionFilter('');
    setFromDate('');
    setToDate('');
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            User Monitoring &amp; Activity
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track active/deactivated accounts, last login timestamps, and detailed per-user system actions.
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
            title="Total Users"
            value={summary.totalUsers}
            icon={<Users className="h-5 w-5" />}
            accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
          />
          <StatCard
            title="Active Users"
            value={summary.activeUsers}
            icon={<UserCheck className="h-5 w-5" />}
            accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            title="Deactivated"
            value={summary.deactivatedUsers}
            icon={<UserX className="h-5 w-5" />}
            accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
          />
          <StatCard
            title="Pending Requests"
            value={summary.pendingAccessRequests}
            icon={<ShieldCheck className="h-5 w-5" />}
            accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('USERS');
              setPage(0);
            }}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'USERS'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Account Login Directory
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('STREAM');
              setPage(0);
            }}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'STREAM'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            System Activity Stream
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          <input
            type="search"
            placeholder="Filter email..."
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

          {tab === 'USERS' ? (
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setPage(0);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Accounts</option>
              <option value="INACTIVE">Deactivated Accounts</option>
            </select>
          ) : (
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">All Activity Types</option>
              {ACTIVITY_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          )}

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
        <LoadingSpinner label="Loading monitoring telemetry..." />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : tab === 'USERS' ? (
        !usersPage || usersPage.content.length === 0 ? (
          <EmptyState
            title="No users match your filters"
            description="Adjust role, account status, or last-login filters to view accounts."
            icon={<Users className="h-6 w-6" />}
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      User Account
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Roles
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Last Login
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Timeline
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {usersPage.content.map((usr) => (
                    <tr key={usr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{usr.email}</p>
                        <p className="text-xs text-slate-400">ID #{usr.id}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {usr.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              {formatRoleLabel(r)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            usr.active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {usr.active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {usr.lastLoginAt ? formatDateTime(usr.lastLoginAt) : 'Never signed in'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          to={`/users/${usr.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          Inspect Activity
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataTablePagination
              page={usersPage.page}
              totalPages={usersPage.totalPages}
              totalElements={usersPage.totalElements}
              size={usersPage.size}
              onPageChange={setPage}
            />
          </div>
        )
      ) : !activityPage || activityPage.content.length === 0 ? (
        <EmptyState
          title="No activity records match your filters"
          description="User actions, workflow transitions, and security events appear here."
          icon={<Activity className="h-6 w-6" />}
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
                    Actor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Target
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {activityPage.content.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {entry.actorUserId ? (
                        <Link
                          to={`/users/${entry.actorUserId}`}
                          className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {entry.actorEmail}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {entry.actorEmail}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {entry.targetType} #{entry.targetId}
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
                ))}
              </tbody>
            </table>
          </div>
          <DataTablePagination
            page={activityPage.page}
            totalPages={activityPage.totalPages}
            totalElements={activityPage.totalElements}
            size={activityPage.size}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
