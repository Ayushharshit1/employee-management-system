import { useCallback, useEffect, useState } from 'react';
import { FileSearch } from 'lucide-react';
import { auditLogsApi } from '../api/auditLogs';
import { extractApiError } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { DataTablePagination } from '../components/DataTablePagination';
import type { AuditLogResponse, PageResponse } from '../types/api';
import { formatDateTime } from '../utils/format';

const AUDIT_ACTIONS = [
  'USER_CREATED',
  'USER_UPDATED',
  'USER_STATUS_CHANGED',
  'USER_LOGIN',
  'USER_LOGOUT',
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

export function AuditLogsPage() {
  const [action, setAction] = useState('');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Audit Logs
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Immutable security, HR, and leave audit trail (Admin only).
          </p>
        </div>

        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by audit action"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Actions</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingSpinner label="Loading audit trail..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600">{error}</div>
        ) : !pageData || pageData.content.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileSearch className="h-6 w-6" />}
              title="No audit events found"
              description="System audit entries will appear here as actions occur."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5">Timestamp</th>
                    <th className="px-5 py-3.5">Actor</th>
                    <th className="px-5 py-3.5">Action</th>
                    <th className="px-5 py-3.5">Target</th>
                    <th className="px-5 py-3.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {pageData.content.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 font-medium">{log.actorEmail}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        {log.targetType} #{log.targetId}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {log.details || '—'}
                      </td>
                    </tr>
                  ))}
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
