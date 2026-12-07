import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, Check, X, Plus, Ban } from 'lucide-react';
import { leavesApi } from '../api/leaves';
import { employeesApi } from '../api/employees';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import type {
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveStatus,
  PageResponse,
} from '../types/api';
import { formatDate } from '../utils/format';

type LeaveTab = 'my' | 'pending' | 'approved' | 'rejected' | 'all';

const applyLeaveSchema = z
  .object({
    leaveType: z.enum(['CASUAL', 'SICK', 'EARNED', 'UNPAID']),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    reason: z.string().trim().min(1, 'Reason is required').max(500),
  })
  .refine((d) => new Date(d.endDate) >= new Date(d.startDate), {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  });

type ApplyLeaveValues = z.infer<typeof applyLeaveSchema>;

export function LeavesPage() {
  const { isPrivileged } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();

  const initialTab = (() => {
    const t = searchParams.get('tab');
    if (isPrivileged && (t === 'pending' || t === 'approved' || t === 'rejected' || t === 'all')) {
      return t as LeaveTab;
    }
    return isPrivileged ? 'pending' : 'my';
  })();

  const [activeTab, setActiveTab] = useState<LeaveTab>(initialTab);
  const [page, setPage] = useState(0);
  const [pageData, setPageData] = useState<PageResponse<LeaveRequestResponse> | null>(null);
  const [balances, setBalances] = useState<LeaveBalanceResponse[]>([]);
  const [hasEmployeeProfile, setHasEmployeeProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<{
    request: LeaveRequestResponse;
    decision: 'approve' | 'reject';
  } | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplyLeaveValues>({
    resolver: zodResolver(applyLeaveSchema),
    defaultValues: {
      leaveType: 'CASUAL',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      reason: '',
    },
  });

  const loadBalances = useCallback(async () => {
    try {
      const status = await employeesApi.getMyLinkStatus();
      if (!status.linked) {
        setBalances([]);
        setHasEmployeeProfile(false);
        return;
      }
      const bal = await leavesApi.getMyBalances(currentYear);
      setBalances(bal);
      setHasEmployeeProfile(true);
    } catch {
      setBalances([]);
      setHasEmployeeProfile(false);
    }
  }, [currentYear]);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let data: PageResponse<LeaveRequestResponse>;
      if (activeTab === 'my') {
        if (!hasEmployeeProfile) {
          setPageData({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0, last: true });
          setLoading(false);
          return;
        }
        data = await leavesApi.listMy(page, 10);
      } else if (activeTab === 'pending') {
        data = await leavesApi.listPending(page, 10);
      } else {
        const statusMap: Record<'approved' | 'rejected' | 'all', LeaveStatus | ''> = {
          approved: 'APPROVED',
          rejected: 'REJECTED',
          all: '',
        };
        data = await leavesApi.listAll({ status: statusMap[activeTab], page, size: 10 });
      }
      setPageData(data);
    } catch (err) {
      const apiErr = extractApiError(err);
      if (activeTab === 'my' && apiErr.status === 404) {
        setPageData({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0, last: true });
      } else {
        setError(apiErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, hasEmployeeProfile]);

  useEffect(() => {
    void loadBalances();
  }, [loadBalances]);

  useEffect(() => {
    void loadLeaves();
  }, [loadLeaves]);

  const onApplySubmit = async (values: ApplyLeaveValues) => {
    setApplyError(null);
    try {
      await leavesApi.apply(values);
      showToast('Leave request submitted', 'success');
      setApplyOpen(false);
      reset();
      void loadBalances();
      void loadLeaves();
    } catch (err) {
      setApplyError(extractApiError(err).message);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewing(true);
    try {
      if (reviewTarget.decision === 'approve') {
        await leavesApi.approve(reviewTarget.request.leaveRequestId, reviewComment);
        showToast('Leave request approved', 'success');
      } else {
        await leavesApi.reject(reviewTarget.request.leaveRequestId, reviewComment);
        showToast('Leave request rejected', 'info');
      }
      setReviewTarget(null);
      setReviewComment('');
      void loadLeaves();
    } catch (err) {
      showToast('Review failed', 'error', extractApiError(err).message);
    } finally {
      setReviewing(false);
    }
  };

  const handleCancel = async (leaveId: number) => {
    try {
      await leavesApi.cancel(leaveId);
      showToast('Leave request cancelled', 'info');
      void loadLeaves();
    } catch (err) {
      showToast('Cancellation failed', 'error', extractApiError(err).message);
    }
  };

  const tabs: { id: LeaveTab; label: string; visible: boolean }[] = [
    { id: 'pending', label: 'Pending Requests', visible: isPrivileged },
    { id: 'approved', label: 'Approved', visible: isPrivileged },
    { id: 'rejected', label: 'Rejected', visible: isPrivileged },
    { id: 'all', label: 'All Requests', visible: isPrivileged },
    { id: 'my', label: 'My Leave History', visible: true },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Leave Management
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track balances, submit leave applications, and review team requests.
          </p>
        </div>

        {hasEmployeeProfile && (
          <button
            type="button"
            onClick={() => {
              setApplyError(null);
              setApplyOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Apply for Leave
          </button>
        )}
      </div>

      {/* Own Leave Balances */}
      {balances.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {balances.map((b) => (
            <div
              key={b.leaveType}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {b.leaveType} ({b.leaveYear})
                </span>
                <CalendarClock className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{b.remainingDays} days left</p>
              <p className="mt-1 text-xs text-slate-500">
                Used {b.usedDays} of {b.allocatedDays} allocated
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {tabs
          .filter((t) => t.visible)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingSpinner label="Loading leave requests..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600">{error}</div>
        ) : !pageData || pageData.content.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No leave requests in this view"
              description={
                activeTab === 'my' && !hasEmployeeProfile
                  ? 'No employee profile is linked to this admin account.'
                  : 'There are no matching leave requests at the moment.'
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Employee</th>
                    <th className="px-5 py-3.5 font-semibold">Type</th>
                    <th className="px-5 py-3.5 font-semibold">Dates</th>
                    <th className="px-5 py-3.5 font-semibold">Days</th>
                    <th className="px-5 py-3.5 font-semibold">Reason</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {pageData.content.map((lr) => (
                    <tr key={lr.leaveRequestId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold">{lr.employeeName}</p>
                        <p className="font-mono text-xs text-slate-500">{lr.employeeCode}</p>
                      </td>
                      <td className="px-5 py-3.5 font-medium">{lr.leaveType}</td>
                      <td className="px-5 py-3.5 text-xs">
                        {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                      </td>
                      <td className="px-5 py-3.5 font-semibold">{lr.numberOfDays}</td>
                      <td className="max-w-xs truncate px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {lr.reason}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={lr.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {lr.status === 'PENDING' && activeTab !== 'my' && isPrivileged && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewComment('');
                                  setReviewTarget({ request: lr, decision: 'approve' });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewComment('');
                                  setReviewTarget({ request: lr, decision: 'reject' });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          {lr.status === 'PENDING' && activeTab === 'my' && (
                            <button
                              type="button"
                              onClick={() => handleCancel(lr.leaveRequestId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                        </div>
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

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
        maxWidthClass="max-w-md"
      >
        {applyError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {applyError}
          </div>
        )}
        <form onSubmit={handleSubmit(onApplySubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Leave Type</label>
            <select
              {...register('leaveType')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="CASUAL">CASUAL</option>
              <option value="SICK">SICK</option>
              <option value="EARNED">EARNED</option>
              <option value="UNPAID">UNPAID</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Start Date</label>
              <input
                type="date"
                {...register('startDate')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              {errors.startDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.startDate.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">End Date</label>
              <input
                type="date"
                {...register('endDate')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              {errors.endDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.endDate.message}</p>
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Reason *</label>
            <textarea
              rows={3}
              {...register('reason')}
              placeholder="Provide reason for leave..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApplyOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget?.decision === 'approve'
            ? 'Approve Leave Request'
            : 'Reject Leave Request'
        }
        maxWidthClass="max-w-md"
      >
        {reviewTarget && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {reviewTarget.decision === 'approve' ? 'Approve' : 'Reject'}{' '}
              <strong>{reviewTarget.request.employeeName}</strong>&apos;s{' '}
              {reviewTarget.request.leaveType} leave ({reviewTarget.request.numberOfDays} days)?
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Reviewer Comment (optional)
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Add an optional note..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                  reviewTarget.decision === 'approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {reviewing
                  ? 'Processing...'
                  : reviewTarget.decision === 'approve'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
