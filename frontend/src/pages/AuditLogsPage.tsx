import { useCallback, useEffect, useState } from 'react';
import {
  FileSearch,
  ShieldCheck,
  KeyRound,
  Users,
  Activity,
  Search,
  RefreshCw,
  Download,
  RotateCcw,
  TableProperties,
  ListTree,
} from 'lucide-react';
import { auditLogsApi } from '../api/auditLogs';
import { extractApiError } from '../api/client';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { DataTablePagination } from '../components/DataTablePagination';
import type { AuditLogResponse, PageResponse } from '../types/api';
import { formatDateTime } from '../utils/format';

const AUDIT_ACTIONS = [
  'USER_CREATED',
  'USER_UPDATED',
  'USER_ACTIVATED',
  'USER_DEACTIVATED',
  'USER_STATUS_CHANGED',
  'USER_LOGIN_SUCCESS',
  'USER_LOGIN_FAILURE',
  'USER_LOGIN',
  'USER_LOGOUT',
  'ACCESS_REQUEST_SUBMITTED',
  'ACCESS_REQUEST_APPROVED',
  'ACCESS_REQUEST_REJECTED',
  'INVITATION_SENT',
  'INVITATION_ACCEPTED',
  'EMPLOYEE_CREATED',
  'EMPLOYEE_UPDATED',
  'EMPLOYEE_DEACTIVATED',
  'DEPARTMENT_CREATED',
  'DEPARTMENT_UPDATED',
  'DEPARTMENT_DEACTIVATED',
  'EMPLOYEE_ASSIGNED_TO_DEPARTMENT',
  'LEAVE_APPLIED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'LEAVE_CANCELLED',
];

type AuditDomain = 'ALL' | 'AUTH' | 'EMPLOYEE' | 'DEPARTMENT' | 'LEAVE' | 'ACCESS';

const DOMAIN_FILTERS: Array<{ id: AuditDomain; label: string }> = [
  { id: 'ALL', label: 'All Domains' },
  { id: 'AUTH', label: 'Authentication' },
  { id: 'EMPLOYEE', label: 'Employees' },
  { id: 'DEPARTMENT', label: 'Departments' },
  { id: 'LEAVE', label: 'Leaves' },
  { id: 'ACCESS', label: 'User Access' },
];

function getDomain(actionName: string): AuditDomain {
  if (
    actionName === 'USER_LOGIN' ||
    actionName === 'USER_LOGIN_SUCCESS' ||
    actionName === 'USER_LOGIN_FAILURE' ||
    actionName === 'USER_LOGOUT'
  ) {
    return 'AUTH';
  }
  if (
    actionName.startsWith('USER_') ||
    actionName.startsWith('ACCESS_REQUEST_') ||
    actionName.startsWith('INVITATION_')
  ) {
    return 'ACCESS';
  }
  if (actionName === 'EMPLOYEE_ASSIGNED_TO_DEPARTMENT' || actionName.startsWith('DEPARTMENT_')) {
    return 'DEPARTMENT';
  }
  if (actionName.startsWith('EMPLOYEE_')) return 'EMPLOYEE';
  if (actionName.startsWith('LEAVE_')) return 'LEAVE';
  return 'ALL';
}

function getActionBadgeStyle(actionName: string): { pill: string; dot: string } {
  if (actionName === 'USER_LOGIN_FAILURE' || actionName === 'ACCESS_REQUEST_REJECTED') {
    return {
      pill: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300',
      dot: 'bg-rose-500',
    };
  }
  if (actionName === 'USER_LOGIN' || actionName === 'USER_LOGIN_SUCCESS' || actionName === 'USER_LOGOUT') {
    return {
      pill: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300',
      dot: 'bg-sky-500',
    };
  }
  if (
    actionName.endsWith('_CREATED') ||
    actionName === 'LEAVE_APPROVED' ||
    actionName === 'USER_ACTIVATED' ||
    actionName === 'ACCESS_REQUEST_APPROVED' ||
    actionName === 'INVITATION_ACCEPTED'
  ) {
    return {
      pill: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
      dot: 'bg-emerald-500',
    };
  }
  if (
    actionName.endsWith('_DEACTIVATED') ||
    actionName === 'LEAVE_REJECTED' ||
    actionName === 'USER_STATUS_CHANGED'
  ) {
    return {
      pill: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300',
      dot: 'bg-rose-500',
    };
  }
  if (actionName === 'LEAVE_APPLIED' || actionName === 'LEAVE_CANCELLED') {
    return {
      pill: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
      dot: 'bg-amber-500',
    };
  }
  return {
    pill: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  };
}

function escapeCsv(value: string | number | null | undefined): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function AuditLogsPage() {
  const [action, setAction] = useState('');
  const [domainFilter, setDomainFilter] = useState<AuditDomain>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [page, setPage] = useState(0);
  const [pageData, setPageData] = useState<PageResponse<AuditLogResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await auditLogsApi.list({ action: action || undefined, page, size: 20 });
      setPageData(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [action, page]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const rows = pageData?.content ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = rows.filter((log) => {
    if (domainFilter !== 'ALL' && getDomain(log.action) !== domainFilter) return false;
    if (!normalizedQuery) return true;
    return (
      log.actorEmail.toLowerCase().includes(normalizedQuery) ||
      log.action.toLowerCase().includes(normalizedQuery) ||
      log.targetType.toLowerCase().includes(normalizedQuery) ||
      String(log.targetId).includes(normalizedQuery) ||
      (log.details ?? '').toLowerCase().includes(normalizedQuery)
    );
  });

  const totalEvents = pageData?.totalElements ?? 0;
  const authCount = rows.filter((r) => getDomain(r.action) === 'AUTH').length;
  const hrOrgCount = rows.filter((r) => {
    const d = getDomain(r.action);
    return d === 'EMPLOYEE' || d === 'DEPARTMENT';
  }).length;
  const accessLeaveCount = rows.filter((r) => {
    const d = getDomain(r.action);
    return d === 'ACCESS' || d === 'LEAVE';
  }).length;

  const authPct = rows.length > 0 ? Math.round((authCount / rows.length) * 100) : 0;
  const hrOrgPct = rows.length > 0 ? Math.round((hrOrgCount / rows.length) * 100) : 0;
  const accessLeavePct = rows.length > 0 ? Math.round((accessLeaveCount / rows.length) * 100) : 0;

  const hasFilters = Boolean(action || domainFilter !== 'ALL' || searchQuery);

  const handleExportCsv = () => {
    if (visibleRows.length === 0) return;
    const headers = ['ID', 'Timestamp', 'Actor', 'Action', 'Target', 'Details'];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...visibleRows.map((log) =>
        [
          log.id,
          log.createdAt,
          log.actorEmail,
          log.action,
          `${log.targetType} #${log.targetId}`,
          log.details || '',
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ems-audit-logs-page-${(pageData?.page ?? 0) + 1}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Audit Logs
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Immutable security, HR, and leave audit trail (Admin only).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh audit logs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Export visible events to CSV"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by audit action"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">All Actions</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Telemetry KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Audit Events"
          value={totalEvents}
          subtitle={
            pageData
              ? `Showing ${visibleRows.length} on page ${pageData.page + 1} of ${Math.max(1, pageData.totalPages)}`
              : 'Loading immutable trail...'
          }
          badgeText={action ? 'Filtered' : 'Append-only'}
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={totalEvents > 0 ? 100 : 0}
          icon={<ShieldCheck className="h-5 w-5" />}
        />
        <StatCard
          title="Auth Sessions (View)"
          value={authCount}
          subtitle={`Login & logout events on page`}
          badgeText={`${authPct}% of view`}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={authPct}
          progressBarClass="bg-sky-500"
          icon={<KeyRound className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
        <StatCard
          title="HR & Org Events (View)"
          value={hrOrgCount}
          subtitle="Employee & department mutations"
          badgeText={`${hrOrgPct}% of view`}
          badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          progressPercent={hrOrgPct}
          progressBarClass="bg-emerald-500"
          icon={<Users className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Access & Leaves (View)"
          value={accessLeaveCount}
          subtitle="RBAC changes & leave approvals"
          badgeText={`${accessLeavePct}% of view`}
          badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
          progressPercent={accessLeavePct}
          progressBarClass="bg-amber-500"
          icon={<Activity className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
      </div>

      {/* Domain Filter Pills + Search + View Switcher */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 xl:flex-row xl:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by audit domain">
          {DOMAIN_FILTERS.map((d) => {
            const active = domainFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDomainFilter(d.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, target, or details"
              aria-label="Search audit events"
              className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setAction('');
                setDomainFilter('ALL');
                setSearchQuery('');
                setPage(0);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}

          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700/80 dark:bg-slate-950/70"
            role="group"
            aria-label="Audit view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <TableProperties className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              Timeline
            </button>
          </div>
        </div>
      </div>

      {/* Audit Stream */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Security &amp; Compliance Trail
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {visibleRows.length} shown
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Ordered newest-first · Stored in MySQL audit_logs
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading audit trail..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || visibleRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileSearch className="h-6 w-6" />}
              title="No audit events found"
              description="Try clearing filters or wait for system actions to occur."
            />
          </div>
        ) : viewMode === 'timeline' ? (
          <>
            <div className="space-y-3 p-5">
              {visibleRows.map((log) => {
                const style = getActionBadgeStyle(log.action);
                return (
                  <div
                    key={log.id}
                    className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-800/40"
                  >
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${style.pill}`}
                          >
                            {log.action}
                          </span>
                          <span className="inline-flex rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300">
                            {log.targetType} #{log.targetId}
                          </span>
                        </div>
                        <span className="text-xs tabular-nums text-slate-400">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800 dark:text-slate-200">
                        {log.details || `${log.targetType} #${log.targetId}`}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Actor: <span className="font-medium text-slate-700 dark:text-slate-300">{log.actorEmail}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <DataTablePagination
              page={pageData.page}
              totalPages={pageData.totalPages}
              totalElements={pageData.totalElements}
              size={pageData.size}
              onPageChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-3.5 font-semibold">Actor</th>
                    <th className="px-4 py-3.5 font-semibold">Action</th>
                    <th className="px-4 py-3.5 font-semibold">Target</th>
                    <th className="px-4 py-3.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleRows.map((log) => {
                    const style = getActionBadgeStyle(log.action);
                    return (
                      <tr
                        key={log.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {log.actorEmail.charAt(0).toUpperCase()}
                            </span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {log.actorEmail}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${style.pill}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200">
                            {log.targetType} #{log.targetId}
                          </span>
                        </td>
                        <td className="max-w-md px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {log.details || '—'}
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
          </>
        )}
      </div>
    </div>
  );
}
