import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, ShieldCheck, Pencil } from 'lucide-react';
import { usersApi } from '../api/users';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { BooleanBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import type { PageResponse, RoleName, UserResponse } from '../types/api';
import { formatDateTime, formatRoleLabel } from '../utils/format';

const AVAILABLE_ROLES: RoleName[] = ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_EMPLOYEE'];

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email required').max(150),
  password: z.string().min(8, 'Minimum 8 characters').max(100),
  roles: z.array(z.enum(['ROLE_ADMIN', 'ROLE_HR', 'ROLE_EMPLOYEE'])).min(1, 'Select at least one role'),
  active: z.boolean().default(true),
});

type CreateUserValues = z.infer<typeof createUserSchema>;

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [pageData, setPageData] = useState<PageResponse<UserResponse> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editUser, setEditUser] = useState<UserResponse | null>(null);
  const [editRoles, setEditRoles] = useState<RoleName[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { email: '', password: '', roles: ['ROLE_EMPLOYEE'], active: true },
  });

  const selectedCreateRoles = watch('roles');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await usersApi.list(page, 15);
      setPageData(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const toggleCreateRole = (role: RoleName) => {
    const next = selectedCreateRoles.includes(role)
      ? selectedCreateRoles.filter((r) => r !== role)
      : [...selectedCreateRoles, role];
    setValue('roles', next, { shouldValidate: true });
  };

  const onCreateSubmit = async (values: CreateUserValues) => {
    setFormError(null);
    try {
      await usersApi.create(values);
      showToast('User account created', 'success');
      setCreateOpen(false);
      reset();
      void loadUsers();
    } catch (err) {
      setFormError(extractApiError(err).message);
    }
  };

  const openEdit = (u: UserResponse) => {
    setEditUser(u);
    setEditRoles([...u.roles]);
    setEditActive(u.active);
    setFormError(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    if (editRoles.length === 0) {
      setFormError('At least one role is required');
      return;
    }
    setSavingEdit(true);
    setFormError(null);
    try {
      await usersApi.update(editUser.id, { roles: editRoles, active: editActive });
      showToast('User updated', 'success');
      setEditUser(null);
      void loadUsers();
    } catch (err) {
      setFormError(extractApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (u: UserResponse) => {
    try {
      await usersApi.updateStatus(u.id, !u.active);
      showToast(`User ${!u.active ? 'activated' : 'deactivated'}`, 'success');
      void loadUsers();
    } catch (err) {
      showToast('Status update failed', 'error', extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            User Management
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Admin-controlled account onboarding, role assignment, and access revocation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            reset({ email: '', password: '', roles: ['ROLE_EMPLOYEE'], active: true });
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create User
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingSpinner label="Loading user accounts..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600">{error}</div>
        ) : !pageData || pageData.content.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No users found"
              description="Create user accounts to grant portal access."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Roles</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {pageData.content.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-semibold">
                        {u.email}
                        {u.id === currentUser?.id && (
                          <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {formatRoleLabel(r)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <BooleanBadge active={u.active} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(u.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Edit User"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={u.id === currentUser?.id && u.active}
                            onClick={() => handleToggleStatus(u)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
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

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create User Account"
        maxWidthClass="max-w-md"
      >
        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Email *</label>
            <input
              type="email"
              {...register('email')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Initial Password *</label>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold">Roles *</label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_ROLES.map((role) => (
                <label
                  key={role}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={selectedCreateRoles.includes(role)}
                    onChange={() => toggleCreateRole(role)}
                  />
                  {formatRoleLabel(role)}
                </label>
              ))}
            </div>
            {errors.roles && <p className="mt-1 text-xs text-rose-600">{errors.roles.message}</p>}
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('active')} />
            Account active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Edit User: ${editUser?.email ?? ''}`}
        maxWidthClass="max-w-md"
      >
        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {formError}
          </div>
        )}
        <form onSubmit={handleEditSave} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold">Roles *</label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_ROLES.map((role) => (
                <label
                  key={role}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={editRoles.includes(role)}
                    onChange={() =>
                      setEditRoles((prev) =>
                        prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
                      )
                    }
                  />
                  {formatRoleLabel(role)}
                </label>
              ))}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
            />
            Account active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditUser(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
