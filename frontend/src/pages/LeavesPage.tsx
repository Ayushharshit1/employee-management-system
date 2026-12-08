import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarClock,
  CalendarCheck2,
  CalendarX2,
  ClipboardList,
  Check,
  X,
  Plus,
  Ban,
  Search,
  RefreshCw,
  Wallet,
  RotateCcw,
} from 'lucide-react';
import { leavesApi } from '../api/leaves';
import { employeesApi } from '../api/employees';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import type {
  EmployeeResponse,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveStatus,
  LeaveType,
  PageResponse,
} from '../types/api';
import { formatDate } from '../utils/format';

type LeaveTab = 'my' | 'pending' | 'approved' | 'rejected' | 'all';

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300',
];

const LEAVE_TYPE_STYLES: Record<LeaveType, string> = {
  CASUAL: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-900',
  SICK: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900',
  EARNED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900',
  UNPAID: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('') || 'E';
}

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

interface SummaryCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  approvedDays: number;
}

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
  const [summaryCounts, setSummaryCounts] = useState<SummaryCounts | null>(null);
  const [balances, setBalances] = useState<LeaveBalanceResponse[]>([]);
  const [hasEmployeeProfile, setHasEmployeeProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<LeaveType | ''>('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [allocateOpen, setAllocateOpen] = useState(false);
  const [allocateEmployees, setAllocateEmployees] = useState<EmployeeResponse[]>([]);
  const [allocateEmployeeId, setAllocateEmployeeId] = useState<string>('');
  const [allocateType, setAllocateType] = useState<LeaveType>('CASUAL');
  const [allocateYear, setAllocateYear] = useState(currentYear);
  const [allocateDays, setAllocateDays] = useState(12);
  const [allocating, setAllocating] = useState(false);
  const [allocateError, setAllocateError] = useState<string | null>(null);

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

  const loadSummaryCounts = useCallback(async () => {
    if (!isPrivileged) return;
    try {
      const all = await leavesApi.listAll({ page: 0, size: 100 });
      if (!all || !Array.isArray(all.content)) return;
      const items = all.content;
      setSummaryCounts({
        total: all.totalElements,
        pending: items.filter((i) => i.status === 'PENDING').length,
        approved: items.filter((i) => i.status === 'APPROVED').length,
        rejected: items.filter((i) => i.status === 'REJECTED').length,
        approvedDays: items
          .filter((i) => i.status === 'APPROVED')
          .reduce((sum, i) => sum + i.numberOfDays, 0),
      });
    } catch {
      // Optional summary enrichment — table data remains unaffected if omitted.
    }
  }, [isPrivileged]);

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

  useEffect(() => {
    void loadSummaryCounts();
  }, [loadSummaryCounts]);

  const openAllocateModal = async () => {
    setAllocateError(null);
    setAllocateOpen(true);
    if (allocateEmployees.length === 0) {
      try {
        const res = await employeesApi.list({ status: 'ACTIVE', size: 100 });
        setAllocateEmployees(res.content);
        if (res.content.length > 0) {
          setAllocateEmployeeId(String(res.content[0].employeeId));
        }
      } catch (err) {
        setAllocateError(extractApiError(err).message);
      }
    }
  };

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateEmployeeId) {
      setAllocateError('Please select an employee.');
      return;
    }
    setAllocating(true);
    setAllocateError(null);
    try {
      await leavesApi.allocateBalance({
        employeeId: Number(allocateEmployeeId),
        leaveType: allocateType,
        leaveYear: allocateYear,
        allocatedDays: allocateDays,
      });
      showToast('Leave balance updated', 'success');
      setAllocateOpen(false);
      void loadBalances();
    } catch (err) {
      setAllocateError(extractApiError(err).message);
    } finally {
      setAllocating(false);
    }
  };

  const onApplySubmit = async (values: ApplyLeaveValues) => {
    setApplyError(null);
    try {
      await leavesApi.apply(values);
      showToast('Leave request submitted', 'success');
      setApplyOpen(false);
      reset();
      void loadBalances();
      void loadLeaves();
      void loadSummaryCounts();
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
      void loadSummaryCounts();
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
      void loadSummaryCounts();
    } catch (err) {
      showToast('Cancellation failed', 'error', extractApiError(err).message);
    }
  };

  const rows = pageData?.content ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = rows.filter((lr) => {
    if (typeFilter && lr.leaveType !== typeFilter) return false;
    if (!normalizedQuery) return true;
    return (
      lr.employeeName.toLowerCase().includes(normalizedQuery) ||
      lr.employeeCode.toLowerCase().includes(normalizedQuery) ||
      lr.reason.toLowerCase().includes(normalizedQuery)
    );
  });

  const pendingMetric = summaryCounts?.pending ?? rows.filter((r) => r.status === 'PENDING').length;
  const approvedMetric = summaryCounts?.approved ?? rows.filter((r) => r.status === 'APPROVED').length;
  const rejectedMetric = summaryCounts?.rejected ?? rows.filter((r) => r.status === 'REJECTED').length;
  const totalMetric = summaryCounts?.total ?? pageData?.totalElements ?? 0;
  const approvedDaysMetric =
    summaryCounts?.approvedDays ??
    rows.filter((r) => r.status === 'APPROVED').reduce((sum, r) => sum + r.numberOfDays, 0);

  const pendingPct = totalMetric > 0 ? Math.round((pendingMetric / totalMetric) * 100) : 0;
  const approvedPct = totalMetric > 0 ? Math.round((approvedMetric / totalMetric) * 100) : 0;
  const rejectedPct = totalMetric > 0 ? Math.round((rejectedMetric / totalMetric) * 100) : 0;

  const tabs: { id: LeaveTab; label: string; count?: number; visible: boolean }[] = [
    { id: 'pending', label: 'Pending Requests', count: summaryCounts?.pending, visible: isPrivileged },
    { id: 'approved', label: 'Approved', count: summaryCounts?.approved, visible: isPrivileged },
    { id: 'rejected', label: 'Rejected', count: summaryCounts?.rejected, visible: isPrivileged },
    { id: 'all', label: 'All Requests', count: summaryCounts?.total, visible: isPrivileged },
    { id: 'my', label: 'My Leave History', visible: true },
  ];

  const hasFilters = Boolean(searchQuery || typeFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Leave Management
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track balances, submit leave applications, and review team requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadLeaves();
              void loadSummaryCounts();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh requests"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {isPrivileged && (
            <button
              type="button"
              onClick={() => void openAllocateModal()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Wallet className="h-3.5 w-3.5 text-indigo-500" />
              Allocate Balance
            </button>
          )}

          {hasEmployeeProfile && (
            <button
              type="button"
              onClick={() => {
                setApplyError(null);
                setApplyOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Apply for Leave
            </button>
          )}
        </div>
      </div>

      {/* Privileged Overview KPI Strip */}
      {isPrivileged && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Pending Approvals"
            value={pendingMetric}
            subtitle={pendingMetric === 0 ? 'Queue clear' : 'Awaiting manager decision'}
            badgeText={`${pendingPct}% of total`}
            badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
            progressPercent={pendingPct}
            progressBarClass="bg-amber-500"
            icon={<CalendarClock className="h-5 w-5" />}
            accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />
          <StatCard
            title="Approved Requests"
            value={approvedMetric}
            subtitle={`${approvedDaysMetric} total leave days granted`}
            badgeText={`${approvedPct}% approved`}
            badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
            progressPercent={approvedPct}
            progressBarClass="bg-emerald-500"
            icon={<CalendarCheck2 className="h-5 w-5" />}
            accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            title="Rejected Requests"
            value={rejectedMetric}
            subtitle="Requests declined with notes"
            badgeText={`${rejectedPct}% declined`}
            badgeClass="bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
            progressPercent={rejectedPct}
            progressBarClass="bg-rose-500"
            icon={<CalendarX2 className="h-5 w-5" />}
            accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
          />
          <StatCard
            title="Total Leave Records"
            value={totalMetric}
            subtitle="Organization leave history"
            badgeText={`${rows.length} in current view`}
            badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
            progressPercent={totalMetric > 0 ? 100 : 0}
            icon={<ClipboardList className="h-5 w-5" />}
            accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
          />
        </div>
      )}

      {/* Own Leave Balances */}
      {balances.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {balances.map((b) => {
            const pctLeft =
              b.allocatedDays > 0 ? Math.round((b.remainingDays / b.allocatedDays) * 100) : 0;
            return (
              <div
                key={b.leaveType}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {b.leaveType} ({b.leaveYear})
                  </span>
                  <CalendarClock className="h-4 w-4 text-indigo-500" />
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {b.remainingDays} days left
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Used {b.usedDays} of {b.allocatedDays} allocated
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500"
                    style={{ width: `${Math.max(0, Math.min(100, pctLeft))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tabs + Search / Type Filters */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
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
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === t.id
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      activeTab === t.id
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee or reason"
              aria-label="Search leave requests"
              className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as LeaveType | '')}
            aria-label="Filter by leave type"
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
          >
            <option value="">All Leave Types</option>
            <option value="CASUAL">CASUAL</option>
            <option value="SICK">SICK</option>
            <option value="EARNED">EARNED</option>
            <option value="UNPAID">UNPAID</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Leave Applications
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {visibleRows.length} shown
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Approvals &amp; rejections sync leave balances in MySQL automatically
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading leave requests..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || visibleRows.length === 0 ? (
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
                    <th className="px-3.5 py-3.5 font-semibold">Employee</th>
                    <th className="px-3.5 py-3.5 font-semibold">Type</th>
                    <th className="px-3.5 py-3.5 font-semibold">Dates</th>
                    <th className="px-3.5 py-3.5 font-semibold">Days</th>
                    <th className="px-3.5 py-3.5 font-semibold">Reason &amp; Review</th>
                    <th className="px-3.5 py-3.5 font-semibold">Status</th>
                    <th className="px-3.5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleRows.map((lr) => {
                    const tone = AVATAR_TONES[lr.employeeId % AVATAR_TONES.length];
                    return (
                      <tr
                        key={lr.leaveRequestId}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-3.5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${tone}`}
                            >
                              {getInitials(lr.employeeName)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {lr.employeeName}
                              </p>
                              <span className="mt-0.5 inline-flex rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300">
                                {lr.employeeCode}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-3.5">
                          <span
                            className={`inline-flex rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${LEAVE_TYPE_STYLES[lr.leaveType]}`}
                          >
                            {lr.leaveType}
                          </span>
                        </td>
                        <td className="px-3.5 py-3.5">
                          <p className="whitespace-nowrap text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200">
                            {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Applied {formatDate(lr.appliedAt)}
                          </p>
                        </td>
                        <td className="px-3.5 py-3.5">
                          <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {lr.numberOfDays}d
                          </span>
                        </td>
                        <td className="max-w-[230px] px-3.5 py-3.5">
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {lr.reason}
                          </p>
                          {lr.reviewerComment && (
                            <p className="mt-1 truncate text-[11px] text-slate-400">
                              Note: {lr.reviewerComment}
                            </p>
                          )}
                        </td>
                        <td className="px-3.5 py-3.5">
                          <StatusBadge status={lr.status} />
                        </td>
                        <td className="px-3.5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {lr.status === 'PENDING' && activeTab !== 'my' && isPrivileged && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewComment('');
                                    setReviewTarget({ request: lr, decision: 'approve' });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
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
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60"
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
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            )}
                          </div>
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

      {/* Allocate Leave Balance Modal */}
      <Modal
        open={allocateOpen}
        onClose={() => setAllocateOpen(false)}
        title="Allocate Leave Balance"
        maxWidthClass="max-w-md"
      >
        {allocateError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {allocateError}
          </div>
        )}
        <form onSubmit={handleAllocateSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Employee *</label>
            <select
              value={allocateEmployeeId}
              onChange={(e) => setAllocateEmployeeId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {allocateEmployees.length === 0 ? (
                <option value="">No active employees found</option>
              ) : (
                allocateEmployees.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.firstName} {emp.lastName} ({emp.employeeCode})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="mb-1 block text-xs font-semibold">Type</label>
              <select
                value={allocateType}
                onChange={(e) => setAllocateType(e.target.value as LeaveType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="CASUAL">CASUAL</option>
                <option value="SICK">SICK</option>
                <option value="EARNED">EARNED</option>
                <option value="UNPAID">UNPAID</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Year</label>
              <input
                type="number"
                value={allocateYear}
                onChange={(e) => setAllocateYear(Number(e.target.value))}
                min={2024}
                max={2030}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Days</label>
              <input
                type="number"
                value={allocateDays}
                onChange={(e) => setAllocateDays(Number(e.target.value))}
                min={1}
                max={60}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAllocateOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={allocating || allocateEmployees.length === 0}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {allocating ? 'Saving...' : 'Save Balance'}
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
