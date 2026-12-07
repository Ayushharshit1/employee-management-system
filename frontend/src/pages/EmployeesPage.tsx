import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, UserX, Users, RotateCcw } from 'lucide-react';
import { employeesApi } from '../api/employees';
import { departmentsApi } from '../api/departments';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Employees
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter, onboard, and manage employee directory records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingEmployee(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search name, email, code..."
            aria-label="Search employees"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by department"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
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
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="ON_LEAVE">ON LEAVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="RESIGNED">RESIGNED</option>
          <option value="TERMINATED">TERMINATED</option>
        </select>

        <input
          type="text"
          value={designation}
          onChange={(e) => {
            setDesignation(e.target.value);
            setPage(0);
          }}
          placeholder="Exact designation filter..."
          aria-label="Filter by designation"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />

        <div className="flex gap-2">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            aria-label="Sort employees"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="id,asc">Sort: ID (Asc)</option>
            <option value="firstName,asc">Sort: Name (A-Z)</option>
            <option value="dateOfJoining,desc">Sort: Newest Joined</option>
            <option value="employeeCode,asc">Sort: Code (Asc)</option>
          </select>
          {(search || departmentId || status || designation) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDepartmentId('');
                setStatus('');
                setDesignation('');
                setPage(0);
              }}
              title="Clear filters"
              className="shrink-0 rounded-xl border border-slate-300 px-2.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || pageData.content.length === 0 ? (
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
                  {pageData.content.map((emp) => (
                    <tr
                      key={emp.employeeId}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/employees/${emp.employeeId}`}
                          className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                        >
                          {emp.firstName} {emp.lastName}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{emp.email}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">{emp.employeeCode}</td>
                      <td className="px-5 py-3.5">{emp.department.departmentName}</td>
                      <td className="px-5 py-3.5">{emp.designation}</td>
                      <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {formatDate(emp.dateOfJoining)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={emp.employmentStatus} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/employees/${emp.employeeId}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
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
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Edit Employee"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {emp.employmentStatus !== 'INACTIVE' && (
                            <button
                              type="button"
                              onClick={() => setDeactivateTarget(emp)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              title="Deactivate Employee"
                            >
                              <UserX className="h-4 w-4" />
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
