import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  UserX,
  Users,
  UserCheck,
  UserMinus,
  Building2,
  RotateCcw,
  RefreshCw,
  Download,
  Briefcase,
} from 'lucide-react';
import { employeesApi } from '../api/employees';
import { departmentsApi } from '../api/departments';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/StatCard';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmployeeFormModal } from './EmployeeFormModal';
import type {
  DepartmentResponse,
  EmployeeResponse,
  EmploymentStatus,
  PageResponse,
} from '../types/api';
import { formatDate } from '../utils/format';

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300',
];

const QUICK_STATUS_FILTERS: Array<{ label: string; value: EmploymentStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'On Leave', value: 'ON_LEAVE' },
  { label: 'Inactive', value: 'INACTIVE' },
];

function getInitials(firstName: string, lastName: string): string {
  const first = firstName?.trim().charAt(0) ?? '';
  const last = lastName?.trim().charAt(0) ?? '';
  return `${first}${last}`.toUpperCase() || 'E';
}

function escapeCsvField(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function EmployeesPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [pageData, setPageData] = useState<PageResponse<EmployeeResponse> | null>(null);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [status, setStatus] = useState<EmploymentStatus | ''>('');
  const [designation, setDesignation] = useState('');
  const [sort, setSort] = useState('id,asc');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(searchParams.get('action') === 'new');
  const [editingEmployee, setEditingEmployee] = useState<EmployeeResponse | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<EmployeeResponse | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await departmentsApi.list({ size: 100 });
      setDepartments(res.content);
    } catch (err) {
      showToast('Failed to load departments', 'error', extractApiError(err).message);
    }
  }, [showToast]);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await employeesApi.list({
        search,
        departmentId: departmentId ? Number(departmentId) : undefined,
        status,
        designation,
        page,
        size: 10,
        sort,
      });
      setPageData(res);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, status, designation, page, sort]);

  useEffect(() => {
    void fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchEmployees();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchEmployees]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setEditingEmployee(null);
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await employeesApi.deactivate(deactivateTarget.employeeId);
      showToast(
        `${deactivateTarget.firstName} ${deactivateTarget.lastName} has been deactivated`,
        'success'
      );
      setDeactivateTarget(null);
      void fetchEmployees();
    } catch (err) {
      showToast('Deactivation failed', 'error', extractApiError(err).message);
    } finally {
      setDeactivating(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDepartmentId('');
    setStatus('');
    setDesignation('');
    setSort('id,asc');
    setPage(0);
  };

  const handleExportCsv = () => {
    if (!pageData || pageData.content.length === 0) return;
    const headers = ['Employee Code', 'Name', 'Email', 'Department', 'Designation', 'Joined', 'Status'];
    const rows = pageData.content.map((emp) =>
      [
        emp.employeeCode,
        `${emp.firstName} ${emp.lastName}`,
        emp.email,
        `${emp.department.departmentName} (${emp.department.departmentCode})`,
        emp.designation,
        emp.dateOfJoining,
        emp.employmentStatus,
      ]
        .map(escapeCsvField)
        .join(',')
    );
    const csv = [headers.map(escapeCsvField).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `employees-page-${pageData.page + 1}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const rows = pageData?.content ?? [];
  const totalMatching = pageData?.totalElements ?? 0;
  const activeInView = rows.filter((emp) => emp.employmentStatus === 'ACTIVE').length;
  const onLeaveInView = rows.filter((emp) => emp.employmentStatus === 'ON_LEAVE').length;
  const inactiveInView = rows.filter(
    (emp) => emp.employmentStatus !== 'ACTIVE' && emp.employmentStatus !== 'ON_LEAVE'
  ).length;
  const activeViewPct = rows.length > 0 ? Math.round((activeInView / rows.length) * 100) : 0;
  const activeDeptCount = departments.filter((d) => d.active).length;
  const activeDeptPct =
    departments.length > 0 ? Math.round((activeDeptCount / departments.length) * 100) : 0;
  const hasActiveFilters = Boolean(search || departmentId || status || designation);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Employees
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter, onboard, and manage employee directory records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchEmployees()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh directory"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Export current view as CSV"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingEmployee(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>
      </div>

      {/* Directory Snapshot Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Matching Records"
          value={totalMatching}
          subtitle={
            pageData
              ? `Showing ${rows.length} on page ${pageData.page + 1} of ${Math.max(1, pageData.totalPages)}`
              : 'Querying directory...'
          }
          badgeText={hasActiveFilters ? 'Filtered' : 'All Records'}
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={totalMatching > 0 ? 100 : 0}
          icon={<Users className="h-5 w-5" />}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
        <StatCard
          title="Active (Current View)"
          value={activeInView}
          subtitle={`${rows.length} records in current page`}
          badgeText={`${activeViewPct}% active`}
          badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          progressPercent={activeViewPct}
          progressBarClass="bg-emerald-500"
          icon={<UserCheck className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Non-Active (View)"
          value={onLeaveInView + inactiveInView}
          subtitle={`${onLeaveInView} on leave · ${inactiveInView} inactive`}
          badgeText={rows.length > 0 ? `${100 - activeViewPct}%` : '0%'}
          badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
          progressPercent={rows.length > 0 ? 100 - activeViewPct : 0}
          progressBarClass="bg-amber-500"
          icon={<UserMinus className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
        <StatCard
          title="Departments"
          value={departments.length}
          subtitle={`${activeDeptCount} active organizational units`}
          badgeText={`${activeDeptPct}% active`}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={activeDeptPct}
          progressBarClass="bg-sky-500"
          icon={<Building2 className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
      </div>

      {/* Filters & Quick Status Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick status filters">
            {QUICK_STATUS_FILTERS.map((item) => {
              const selected = status === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setStatus(item.value);
                    setPage(0);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search name, email, code"
              aria-label="Search employees"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
            />
          </div>

          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(0);
            }}
            aria-label="Filter by department"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 lg:col-span-2"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.departmentId} value={d.departmentId}>
                {d.departmentName}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as EmploymentStatus | '');
              setPage(0);
            }}
            aria-label="Filter by status"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 lg:col-span-2"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_LEAVE">ON LEAVE</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="RESIGNED">RESIGNED</option>
            <option value="TERMINATED">TERMINATED</option>
          </select>

          <div className="relative lg:col-span-3">
            <Briefcase className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                setPage(0);
              }}
              placeholder="Exact designation filter"
              aria-label="Filter by designation"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            aria-label="Sort employees"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80 lg:col-span-2"
          >
            <option value="id,asc">Sort: ID (Asc)</option>
            <option value="firstName,asc">Sort: Name (A-Z)</option>
            <option value="dateOfJoining,desc">Sort: Newest Joined</option>
            <option value="employeeCode,asc">Sort: Code (Asc)</option>
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Employee Directory
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {totalMatching} total
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click a name to open full profile &amp; leave history
          </span>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No employees match your filters"
              description="Try adjusting your search query or add a new employee record."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Employee</th>
                    <th className="px-5 py-3.5 font-semibold">Code</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Designation</th>
                    <th className="px-5 py-3.5 font-semibold">Joined</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rows.map((emp) => {
                    const avatarTone = AVATAR_TONES[emp.employeeId % AVATAR_TONES.length];
                    return (
                      <tr
                        key={emp.employeeId}
                        className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarTone}`}
                            >
                              {getInitials(emp.firstName, emp.lastName)}
                            </div>
                            <div className="min-w-0">
                              <Link
                                to={`/employees/${emp.employeeId}`}
                                className="block truncate font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                              >
                                {emp.firstName} {emp.lastName}
                              </Link>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {emp.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200">
                            {emp.employeeCode}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                              {emp.department.departmentCode}
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">
                              {emp.department.departmentName}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-200">
                          {emp.designation}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDate(emp.dateOfJoining)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={emp.employmentStatus} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/employees/${emp.employeeId}`}
                              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                              title="View Details"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEmployee(emp);
                                setModalOpen(true);
                              }}
                              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                              title="Edit Employee"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {emp.employmentStatus !== 'INACTIVE' && (
                              <button
                                type="button"
                                onClick={() => setDeactivateTarget(emp)}
                                className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                title="Deactivate Employee"
                              >
                                <UserX className="h-4 w-4" />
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

      <EmployeeFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        departments={departments}
        employee={editingEmployee}
        onSaved={fetchEmployees}
      />

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        loading={deactivating}
        title="Deactivate Employee"
        description={
          deactivateTarget
            ? `Are you sure you want to deactivate ${deactivateTarget.firstName} ${deactivateTarget.lastName} (${deactivateTarget.employeeCode})? This sets their status to INACTIVE and disables any linked login account.`
            : ''
        }
        confirmLabel="Deactivate"
      />
    </div>
  );
}
