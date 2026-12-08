import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Plus,
  Pencil,
  Eye,
  PowerOff,
  Search,
  RefreshCw,
  LayoutGrid,
  TableProperties,
  CheckCircle2,
  PauseCircle,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { departmentsApi } from '../api/departments';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { BooleanBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { DepartmentResponse, PageResponse } from '../types/api';
import { formatDate } from '../utils/format';

const DEPT_ICON_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300',
];

const deptSchema = z.object({
  departmentName: z.string().trim().min(1, 'Department name is required').max(100),
  departmentCode: z.string().trim().min(1, 'Department code is required').max(20),
  description: z.string().max(500).optional(),
  active: z.boolean(),
});

type DeptFormValues = z.infer<typeof deptSchema>;

export function DepartmentsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [pageData, setPageData] = useState<PageResponse<DepartmentResponse> | null>(null);
  const [activeOnly, setActiveOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(searchParams.get('action') === 'new');
  const [editing, setEditing] = useState<DepartmentResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<DepartmentResponse | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DeptFormValues>({
    resolver: zodResolver(deptSchema),
  });

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await departmentsApi.list({ activeOnly, page, size: 10 });
      setPageData(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [activeOnly, page]);

  useEffect(() => {
    void loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    if (searchParams.get('action') === 'new' && isAdmin) {
      openCreate();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isAdmin]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({ departmentName: '', departmentCode: '', description: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (dept: DepartmentResponse) => {
    setEditing(dept);
    setFormError(null);
    reset({
      departmentName: dept.departmentName,
      departmentCode: dept.departmentCode,
      description: dept.description ?? '',
      active: dept.active,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: DeptFormValues) => {
    setFormError(null);
    try {
      if (editing) {
        await departmentsApi.update(editing.departmentId, {
          departmentName: values.departmentName,
          departmentCode: values.departmentCode,
          description: values.description?.trim() || undefined,
          active: values.active,
        });
        showToast('Department updated', 'success');
      } else {
        await departmentsApi.create({
          departmentName: values.departmentName,
          departmentCode: values.departmentCode,
          description: values.description?.trim() || undefined,
        });
        showToast('Department created', 'success');
      }
      setModalOpen(false);
      void loadDepartments();
    } catch (err) {
      setFormError(extractApiError(err).message);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await departmentsApi.deactivate(deactivateTarget.departmentId);
      showToast(`${deactivateTarget.departmentName} deactivated`, 'success');
      setDeactivateTarget(null);
      void loadDepartments();
    } catch (err) {
      showToast('Cannot deactivate department', 'error', extractApiError(err).message);
    } finally {
      setDeactivating(false);
    }
  };

  const allRows = pageData?.content ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = normalizedQuery
    ? allRows.filter(
        (d) =>
          d.departmentName.toLowerCase().includes(normalizedQuery) ||
          d.departmentCode.toLowerCase().includes(normalizedQuery) ||
          (d.description ?? '').toLowerCase().includes(normalizedQuery)
      )
    : allRows;

  const totalElements = pageData?.totalElements ?? 0;
  const activeCount = allRows.filter((d) => d.active).length;
  const inactiveCount = allRows.length - activeCount;
  const activePct = allRows.length > 0 ? Math.round((activeCount / allRows.length) * 100) : 0;
  const documentedCount = allRows.filter((d) => Boolean(d.description?.trim())).length;
  const documentedPct = allRows.length > 0 ? Math.round((documentedCount / allRows.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Departments
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organizational units, department codes, and employee assignments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadDepartments()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh departments"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => {
                setActiveOnly(e.target.checked);
                setPage(0);
              }}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Active only
          </label>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Department
            </button>
          )}
        </div>
      </div>

      {/* Snapshot KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Departments"
          value={totalElements}
          subtitle={
            pageData
              ? `Showing ${visibleRows.length} on page ${pageData.page + 1} of ${Math.max(1, pageData.totalPages)}`
              : 'Loading organization...'
          }
          badgeText={activeOnly ? 'Active Filter' : 'All Units'}
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={totalElements > 0 ? 100 : 0}
          icon={<Building2 className="h-5 w-5" />}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
        <StatCard
          title="Active Units (View)"
          value={activeCount}
          subtitle={`${allRows.length} units on current page`}
          badgeText={`${activePct}% active`}
          badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          progressPercent={activePct}
          progressBarClass="bg-emerald-500"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Inactive Units (View)"
          value={inactiveCount}
          subtitle={inactiveCount === 0 ? 'All units operational' : `${inactiveCount} deactivated units`}
          badgeText={allRows.length > 0 ? `${100 - activePct}%` : '0%'}
          badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
          progressPercent={allRows.length > 0 ? 100 - activePct : 0}
          progressBarClass="bg-amber-500"
          icon={<PauseCircle className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
        <StatCard
          title="Documented Units"
          value={documentedCount}
          subtitle={`${documentedCount} of ${allRows.length} with charter notes`}
          badgeText={`${documentedPct}% documented`}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={documentedPct}
          progressBarClass="bg-sky-500"
          icon={<FileText className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
      </div>

      {/* Filter & View Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search department name, code, or description"
            aria-label="Search departments"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Clear search
            </button>
          )}

          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700/80 dark:bg-slate-950/70"
            role="group"
            aria-label="Department view mode"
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
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {/* Directory Content */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Organizational Units
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {visibleRows.length} shown
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select a unit to view assigned employees and team structure
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading departments..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || visibleRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="No departments found"
              description={
                searchQuery
                  ? 'No departments match your search filter on this page.'
                  : 'Departments will appear here once created.'
              }
            />
          </div>
        ) : viewMode === 'grid' ? (
          <>
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleRows.map((dept) => {
                const tone = DEPT_ICON_TONES[dept.departmentId % DEPT_ICON_TONES.length];
                return (
                  <div
                    key={dept.departmentId}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 transition-all hover:border-indigo-300/70 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-800/70 dark:hover:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                            <Building2 className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/departments/${dept.departmentId}`}
                              className="block truncate text-base font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                            >
                              {dept.departmentName}
                            </Link>
                            <span className="mt-1 inline-flex rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
                              {dept.departmentCode}
                            </span>
                          </div>
                        </div>
                        <BooleanBadge active={dept.active} />
                      </div>

                      <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {dept.description || 'No charter description recorded yet.'}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-3.5 dark:border-slate-800/80">
                      <span className="text-[11px] text-slate-400">
                        Updated {formatDate(dept.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/departments/${dept.departmentId}`}
                          className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                          title="Department Details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(dept)}
                              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                              title="Edit Department"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {dept.active && (
                              <button
                                type="button"
                                onClick={() => setDeactivateTarget(dept)}
                                className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                title="Deactivate Department"
                              >
                                <PowerOff className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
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
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Code</th>
                    <th className="px-5 py-3.5 font-semibold">Description</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleRows.map((dept) => {
                    const tone = DEPT_ICON_TONES[dept.departmentId % DEPT_ICON_TONES.length];
                    return (
                      <tr
                        key={dept.departmentId}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                              <Building2 className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <Link
                                to={`/departments/${dept.departmentId}`}
                                className="block truncate font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                              >
                                {dept.departmentName}
                              </Link>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Updated {formatDate(dept.updatedAt)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200">
                            {dept.departmentCode}
                          </span>
                        </td>
                        <td className="max-w-md px-5 py-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          <p className="line-clamp-2">{dept.description || '—'}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <BooleanBadge active={dept.active} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/departments/${dept.departmentId}`}
                              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                              title="Department Details"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(dept)}
                                  className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                                  title="Edit Department"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                {dept.active && (
                                  <button
                                    type="button"
                                    onClick={() => setDeactivateTarget(dept)}
                                    className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                    title="Deactivate Department"
                                  >
                                    <PowerOff className="h-4 w-4" />
                                  </button>
                                )}
                              </>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        maxWidthClass="max-w-md"
      >
        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Department Name *</label>
            <input
              {...register('departmentName')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.departmentName && (
              <p className="mt-1 text-xs text-rose-600">{errors.departmentName.message}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Department Code *</label>
            <input
              {...register('departmentCode')}
              placeholder="ENG"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.departmentCode && (
              <p className="mt-1 text-xs text-rose-600">{errors.departmentCode.message}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Description</label>
            <textarea
              rows={3}
              {...register('description')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {editing && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('active')} className="rounded text-indigo-600" />
              Active department
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
        loading={deactivating}
        title="Deactivate Department"
        description={
          deactivateTarget
            ? `Deactivate ${deactivateTarget.departmentName} (${deactivateTarget.departmentCode})? The backend blocks deactivation if active employees are still assigned.`
            : ''
        }
        confirmLabel="Deactivate"
      />
    </div>
  );
}
