import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Plus,
  ShieldCheck,
  Pencil,
  Users,
  UserCheck,
  UserX,
  Shield,
  Search,
  RefreshCw,
  Download,
  RotateCcw,
} from 'lucide-react';
import { usersApi } from '../api/users';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { BooleanBadge } from '../components/Badge';
import { DataTablePagination } from '../components/DataTablePagination';
import { Modal } from '../components/Modal';
import type { PageResponse, RoleName, UserResponse } from '../types/api';
import { formatDateTime, formatRoleLabel } from '../utils/format';

const AVAILABLE_ROLES: RoleName[] = ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_EMPLOYEE'];

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/80 dark:text-violet-300',
];

const ROLE_BADGE_STYLES: Record<RoleName, string> = {
  ROLE_ADMIN:
    'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300',
  ROLE_HR:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  ROLE_EMPLOYEE:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300',
};

const ROLE_FILTERS: Array<{ id: RoleName | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All Roles' },
  { id: 'ROLE_ADMIN', label: 'Admin' },
  { id: 'ROLE_HR', label: 'HR' },
  { id: 'ROLE_EMPLOYEE', label: 'Employee' },
];

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email required').max(150),
  password: z.string().min(8, 'Minimum 8 characters').max(100),
  roles: z.array(z.enum(['ROLE_ADMIN', 'ROLE_HR', 'ROLE_EMPLOYEE'])).min(1, 'Select at least one role'),
  active: z.boolean(),
});

type CreateUserValues = z.infer<typeof createUserSchema>;

interface UserSummaryMetrics {
  total: number;
  active: number;
  inactive: number;
  privileged: number;
  adminCount: number;
  hrCount: number;
}

function escapeCsv(value: string | number | boolean): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [pageData, setPageData] = useState<PageResponse<UserResponse> | null>(null);
  const [summaryMetrics, setSummaryMetrics] = useState<UserSummaryMetrics | null>(null);
  const [page, setPage] = useState(0);
  const [roleFilter, setRoleFilter] = useState<RoleName | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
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

  const loadSummaryMetrics = useCallback(async () => {
    try {
      const allRes = await usersApi.list(0, 100);
      if (!allRes || !Array.isArray(allRes.content)) return;
      const items = allRes.content;
      const active = items.filter((u) => u.active).length;
      const adminCount = items.filter((u) => u.roles.includes('ROLE_ADMIN')).length;
      const hrCount = items.filter((u) => u.roles.includes('ROLE_HR')).length;
      const privileged = items.filter(
        (u) => u.roles.includes('ROLE_ADMIN') || u.roles.includes('ROLE_HR')
      ).length;
      setSummaryMetrics({
        total: allRes.totalElements,
        active,
        inactive: items.length - active,
        privileged,
        adminCount,
        hrCount,
      });
    } catch {
      // Summary strip falls back to current page metrics cleanly.
    }
  }, []);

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

  useEffect(() => {
    void loadSummaryMetrics();
  }, [loadSummaryMetrics]);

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
      void loadSummaryMetrics();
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
      void loadSummaryMetrics();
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
      void loadSummaryMetrics();
    } catch (err) {
      showToast('Status update failed', 'error', extractApiError(err).message);
    }
  };

  const rows = pageData?.content ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = rows.filter((u) => {
    if (roleFilter !== 'ALL' && !u.roles.includes(roleFilter)) return false;
    if (statusFilter === 'ACTIVE' && !u.active) return false;
    if (statusFilter === 'INACTIVE' && u.active) return false;
    if (!normalizedQuery) return true;
    return (
      u.email.toLowerCase().includes(normalizedQuery) ||
      u.roles.some((r) => formatRoleLabel(r).toLowerCase().includes(normalizedQuery))
    );
  });

  const totalAccounts = summaryMetrics?.total ?? pageData?.totalElements ?? 0;
  const activeAccounts = summaryMetrics?.active ?? rows.filter((u) => u.active).length;
  const inactiveAccounts = summaryMetrics?.inactive ?? rows.filter((u) => !u.active).length;
  const privilegedAccounts =
    summaryMetrics?.privileged ??
    rows.filter((u) => u.roles.includes('ROLE_ADMIN') || u.roles.includes('ROLE_HR')).length;
  const adminCount =
    summaryMetrics?.adminCount ?? rows.filter((u) => u.roles.includes('ROLE_ADMIN')).length;
  const hrCount = summaryMetrics?.hrCount ?? rows.filter((u) => u.roles.includes('ROLE_HR')).length;

  const activePct = totalAccounts > 0 ? Math.round((activeAccounts / totalAccounts) * 100) : 0;
  const inactivePct = totalAccounts > 0 ? Math.round((inactiveAccounts / totalAccounts) * 100) : 0;
  const privilegedPct =
    totalAccounts > 0 ? Math.round((privilegedAccounts / totalAccounts) * 100) : 0;

  const hasFilters = Boolean(roleFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery);

  const handleExportCsv = () => {
    if (visibleRows.length === 0) return;
    const headers = ['ID', 'Email', 'Roles', 'Active', 'Created At'];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...visibleRows.map((u) =>
        [
          u.id,
          u.email,
          u.roles.map(formatRoleLabel).join(' | '),
          u.active ? 'ACTIVE' : 'INACTIVE',
          u.createdAt,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ems-users-page-${(pageData?.page ?? 0) + 1}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            User Management
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Admin-controlled account onboarding, role assignment, and access revocation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadUsers();
              void loadSummaryMetrics();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh user accounts"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Export visible accounts to CSV"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              reset({ email: '', password: '', roles: ['ROLE_EMPLOYEE'], active: true });
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create User
          </button>
        </div>
      </div>

      {/* IAM Telemetry KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total User Accounts"
          value={totalAccounts}
          subtitle={
            pageData
              ? `Showing ${visibleRows.length} on page ${pageData.page + 1} of ${Math.max(1, pageData.totalPages)}`
              : 'Loading directory...'
          }
          badgeText="IAM Store"
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={totalAccounts > 0 ? 100 : 0}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          title="Active Accounts"
          value={activeAccounts}
          subtitle="Authorized for portal login"
          badgeText={`${activePct}% active`}
          badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          progressPercent={activePct}
          progressBarClass="bg-emerald-500"
          icon={<UserCheck className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Privileged Roles"
          value={privilegedAccounts}
          subtitle={`${adminCount} Admin · ${hrCount} HR accounts`}
          badgeText={`${privilegedPct}% elevated`}
          badgeClass="bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300"
          progressPercent={privilegedPct}
          progressBarClass="bg-violet-500"
          icon={<Shield className="h-5 w-5" />}
          accentClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
        />
        <StatCard
          title="Inactive / Revoked"
          value={inactiveAccounts}
          subtitle="Disabled or test accounts"
          badgeText={`${inactivePct}% revoked`}
          badgeClass="bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
          progressPercent={inactivePct}
          progressBarClass="bg-rose-500"
          icon={<UserX className="h-5 w-5" />}
          accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
        />
      </div>

      {/* Role Tabs + Status Filter + Search */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by user role">
          {ROLE_FILTERS.map((rf) => {
            const active = roleFilter === rf.id;
            return (
              <button
                key={rf.id}
                type="button"
                onClick={() => setRoleFilter(rf.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {rf.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search email or role"
              aria-label="Search user accounts"
              className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            aria-label="Filter by account status"
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/80"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setRoleFilter('ALL');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Identity &amp; Access Directory
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {visibleRows.length} shown
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Role assignments take effect immediately on API requests
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading user accounts..." />
        ) : error ? (
          <div className="p-6 text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : !pageData || visibleRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No users found"
              description={
                hasFilters
                  ? 'No accounts match your current search or role filter on this page.'
                  : 'Create user accounts to grant portal access.'
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Account</th>
                    <th className="px-5 py-3.5 font-semibold">Roles</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Created</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleRows.map((u) => {
                    const tone = AVATAR_TONES[u.id % AVATAR_TONES.length];
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr
                        key={u.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${tone}`}
                            >
                              {u.email.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-semibold text-slate-900 dark:text-white">
                                  {u.email}
                                </span>
                                {isSelf && (
                                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-[11px] text-slate-400">UID #{u.id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {u.roles.map((r) => (
                              <span
                                key={r}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[r]}`}
                              >
                                {r === 'ROLE_ADMIN' && <Shield className="h-3 w-3" />}
                                {formatRoleLabel(r)}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <BooleanBadge active={u.active} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDateTime(u.createdAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                              title="Edit User"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isSelf && u.active}
                              onClick={() => handleToggleStatus(u)}
                              title={
                                isSelf && u.active
                                  ? 'Cannot deactivate your active session'
                                  : u.active
                                  ? 'Revoke portal access'
                                  : 'Restore portal access'
                              }
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                u.active
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
                              }`}
                            >
                              {u.active ? 'Deactivate' : 'Activate'}
                            </button>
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
