import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, Clock, RefreshCw, ShieldCheck } from 'lucide-react';
import { extractApiError } from '../api/client';
import { monitoringApi } from '../api/monitoring';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import type { AdminUserActivityDetailResponse } from '../types/api';
import { formatDateTime, formatRoleLabel } from '../utils/format';

export function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);

  const [detail, setDetail] = useState<AdminUserActivityDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(userId) || userId <= 0) {
      setError('Invalid user identifier');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await monitoringApi.getUserDetail(userId);
      setDetail(res);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (loading) {
    return <LoadingSpinner label="Loading user activity timeline..." />;
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          to="/user-activity"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to User Monitoring
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error ?? 'User detail unavailable'}
        </div>
      </div>
    );
  }

  const { user, recentActivity } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/user-activity"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to User Monitoring
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {user.email}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadDetail()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Status</p>
          <span
            className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              user.active
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            {user.active ? 'Active' : 'Deactivated'}
          </span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Assigned Roles</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {user.roles.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                <ShieldCheck className="h-3 w-3" />
                {formatRoleLabel(r)}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Last Login</p>
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
            <Clock className="h-4 w-4 text-slate-400" />
            {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never signed in'}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Provisioned</p>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{formatDateTime(user.createdAt)}</p>
        </div>
      </div>

      {recentActivity.length === 0 ? (
        <EmptyState
          title="No recorded activity for this user yet"
          description="Authentication events, account updates, and workflow activity will appear here."
          icon={<Activity className="h-6 w-6" />}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Audit &amp; Login History ({recentActivity.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Timestamp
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
                {recentActivity.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {entry.targetType} #{entry.targetId}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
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
        </div>
      )}
    </div>
  );
}
