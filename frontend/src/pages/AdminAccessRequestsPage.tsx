import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { accessRequestsApi } from '../api/accessRequests';
import { extractApiError } from '../api/client';
import { DataTablePagination } from '../components/DataTablePagination';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatCard } from '../components/StatCard';
import { useToast } from '../context/ToastContext';
import type {
  AccessRequestResponse,
  AccessRequestStatus,
  ApproveAccessRequestResponse,
  PageResponse,
  RoleName,
} from '../types/api';
import { formatDateTime } from '../utils/format';

const STATUS_BADGES: Record<AccessRequestStatus, string> = {
  PENDING:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
  APPROVED:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  REJECTED:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300',
};

export function AdminAccessRequestsPage() {
  const { showToast } = useToast();

  const [pageData, setPageData] = useState<PageResponse<AccessRequestResponse> | null>(null);
  const [statusFilter, setStatusFilter] = useState<AccessRequestStatus | ''>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingTotal, setPendingTotal] = useState(0);
  const [approvedTotal, setApprovedTotal] = useState(0);
  const [rejectedTotal, setRejectedTotal] = useState(0);

  const [approveTarget, setApproveTarget] = useState<AccessRequestResponse | null>(null);
  const [approveRole, setApproveRole] = useState<RoleName>('ROLE_EMPLOYEE');
  const [approveNotes, setApproveNotes] = useState('');
  const [submittingApprove, setSubmittingApprove] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<AccessRequestResponse | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  const [latestApproval, setLatestApproval] = useState<ApproveAccessRequestResponse | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const loadCounts = useCallback(async () => {
    try {
      const [pending, approved, rejected] = await Promise.all([
        accessRequestsApi.listAdmin({ status: 'PENDING', page: 0, size: 1 }),
        accessRequestsApi.listAdmin({ status: 'APPROVED', page: 0, size: 1 }),
        accessRequestsApi.listAdmin({ status: 'REJECTED', page: 0, size: 1 }),
      ]);
      setPendingTotal(pending.totalElements);
      setApprovedTotal(approved.totalElements);
      setRejectedTotal(rejected.totalElements);
    } catch {
      // Keep page functional even if summary counters fail independently
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accessRequestsApi.listAdmin({
        status: statusFilter,
        page,
        size: 15,
      });
      setPageData(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setSubmittingApprove(true);
    try {
      const result = await accessRequestsApi.approve(approveTarget.id, {
        role: approveRole,
        reviewerNotes: approveNotes.trim() || undefined,
      });
      setLatestApproval(result);
      setCopiedInvite(false);
      setApproveTarget(null);
      setApproveNotes('');
      showToast(`Approved access request for ${approveTarget.email}`, 'success');
      await Promise.all([loadRequests(), loadCounts()]);
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setSubmittingReject(true);
    try {
      await accessRequestsApi.reject(rejectTarget.id, {
        reviewerNotes: rejectNotes.trim() || undefined,
      });
      setRejectTarget(null);
      setRejectNotes('');
      showToast(`Rejected access request for ${rejectTarget.email}`, 'info');
      await Promise.all([loadRequests(), loadCounts()]);
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setSubmittingReject(false);
    }
  };

  const copyInvitationLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInvite(true);
      showToast('One-time setup link copied to clipboard', 'success');
    } catch {
      showToast('Could not copy automatically — please copy the link manually', 'error');
    }
  };

  const visibleItems = (pageData?.content ?? []).filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      item.fullName.toLowerCase().includes(q) ||
      item.email.toLowerCase().includes(q) ||
      (item.organization ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Access Requests
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review visitor access requests, assign explicit roles, and generate single-use onboarding invitations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void Promise.all([loadRequests(), loadCounts()])}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Pending Review"
          value={pendingTotal}
          icon={<Clock className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
        <StatCard
          title="Approved"
          value={approvedTotal}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Rejected"
          value={rejectedTotal}
          icon={<XCircle className="h-5 w-5" />}
          accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
        />
      </div>

      {latestApproval && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                One-Time Onboarding Link Issued for {latestApproval.request.email}
              </h2>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Role assigned: <strong>{latestApproval.request.assignedRole}</strong> · Expires{' '}
                {formatDateTime(latestApproval.invitationExpiresAt)}. Share this link securely if SMTP email delivery
                is not configured; it is shown only once and never includes a password.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLatestApproval(null)}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300"
            >
              Dismiss
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              value={latestApproval.invitationLink}
              className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-emerald-800 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => void copyInvitationLink(latestApproval.invitationLink)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {copiedInvite ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
              {copiedInvite ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(['PENDING', 'APPROVED', 'REJECTED', ''] as Array<AccessRequestStatus | ''>).map((status) => (
              <button
                key={status || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(0);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === status
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {status || 'All Requests'}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              placeholder="Filter name, email, or org..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading access requests..." />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="No access requests found"
          description="Requests matching your filter criteria will appear here for administrator review."
          icon={<UserPlus className="h-6 w-6" />}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Requester
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Organization &amp; Reason
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Decision Info
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleItems.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-slate-900 dark:text-white">{req.fullName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{req.email}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Submitted {formatDateTime(req.createdAt)}
                      </p>
                    </td>
                    <td className="max-w-md px-4 py-3.5 align-top">
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {req.organization || 'No organization specified'}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-xs text-slate-600 dark:text-slate-400">
                        {req.reason}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          STATUS_BADGES[req.status]
                        }`}
                      >
                        {req.status}
                      </span>
                      {req.assignedRole && (
                        <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                          {req.assignedRole}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-500 dark:text-slate-400">
                      {req.reviewedAt ? (
                        <div className="space-y-0.5">
                          <p>By: {req.reviewerEmail ?? `User #${req.reviewedBy}`}</p>
                          <p>{formatDateTime(req.reviewedAt)}</p>
                          {req.reviewerNotes && (
                            <p className="italic text-slate-600 dark:text-slate-300">
                              &ldquo;{req.reviewerNotes}&rdquo;
                            </p>
                          )}
                        </div>
                      ) : (
                        <span>Awaiting review</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      {req.status === 'PENDING' ? (
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setApproveTarget(req);
                              setApproveRole('ROLE_EMPLOYEE');
                              setApproveNotes('');
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(req);
                              setRejectNotes('');
                            }}
                            className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pageData && (
            <DataTablePagination
              page={pageData.page}
              totalPages={pageData.totalPages}
              totalElements={pageData.totalElements}
              size={pageData.size}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Approve Access Request
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Provisioning {approveTarget.fullName} ({approveTarget.email}) with a single-use password setup link.
            </p>
            <form onSubmit={handleApproveSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="approveRole"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Assigned Role (Explicit Admin Choice)
                </label>
                <select
                  id="approveRole"
                  value={approveRole}
                  onChange={(e) => setApproveRole(e.target.value as RoleName)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="ROLE_EMPLOYEE">Employee (Standard Least-Privilege)</option>
                  <option value="ROLE_HR">HR Manager</option>
                  <option value="ROLE_ADMIN">Administrator</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="approveNotes"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Internal Reviewer Notes <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="approveNotes"
                  rows={3}
                  maxLength={500}
                  value={approveNotes}
                  onChange={(e) => setApproveNotes(e.target.value)}
                  placeholder="Approval context stored strictly for internal audit logs..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApprove}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submittingApprove ? 'Approving...' : 'Approve & Issue Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="h-5 w-5" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Reject Access Request
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Declining {rejectTarget.fullName} ({rejectTarget.email}). Private reviewer notes are never exposed publicly.
            </p>
            <form onSubmit={handleRejectSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="rejectNotes"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Internal Rejection Reason <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="rejectNotes"
                  rows={3}
                  maxLength={500}
                  value={rejectNotes}
                  onChange={(e) => setRejectNotes(e.target.value)}
                  placeholder="Private note recorded in audit trail..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {submittingReject ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
