import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Plus, Pencil, Eye, PowerOff } from 'lucide-react';
import { departmentsApi } from '../api/departments';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { BooleanBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { DepartmentResponse, PageResponse } from '../types/api';

const deptSchema = z.object({
  departmentName: z.string().trim().min(1, 'Department name is required').max(100),
  departmentCode: z.string().trim().min(1, 'Department code is required').max(20),
  description: z.string().max(500).optional(),
  active: z.boolean().default(true),
});

type DeptFormValues = z.infer<typeof deptSchema>;

export function DepartmentsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [pageData, setPageData] = useState<PageResponse<DepartmentResponse> | null>(null);
  const [activeOnly, setActiveOnly] = useState(false);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Departments
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organizational units, department codes, and employee assignments.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900">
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
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Department
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingSpinner label="Loading departments..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600">{error}</div>
        ) : !pageData || pageData.content.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="No departments found"
              description="Departments will appear here once created."
            />
          </div>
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
                  {pageData.content.map((dept) => (
                    <tr key={dept.departmentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-semibold">
                        <Link
                          to={`/departments/${dept.departmentId}`}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {dept.departmentName}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">{dept.departmentCode}</td>
                      <td className="max-w-md truncate px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {dept.description || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <BooleanBadge active={dept.active} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/departments/${dept.departmentId}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Department Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(dept)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                                title="Edit Department"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              {dept.active && (
                                <button
                                  type="button"
                                  onClick={() => setDeactivateTarget(dept)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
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
