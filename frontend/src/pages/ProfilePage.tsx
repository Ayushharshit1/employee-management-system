import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Shield,
  Building2,
  UserCheck,
  KeyRound,
  Activity,
  CalendarClock,
  RefreshCw,
  Copy,
  CheckCircle2,
  SlidersHorizontal,
  Users,
  Briefcase,
  Mail,
  Lock,
} from 'lucide-react';
import { employeesApi } from '../api/employees';
import { auditLogsApi } from '../api/auditLogs';
import { leavesApi } from '../api/leaves';
import { authApi } from '../api/auth';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusBadge } from '../components/Badge';
import type {
  AuditLogResponse,
  EmployeeResponse,
  LeaveBalanceResponse,
  RoleName,
} from '../types/api';
import { formatDate, formatDateTime, formatRoleLabel } from '../utils/format';

const ROLE_BADGE_STYLES: Record<RoleName, string> = {
  ROLE_ADMIN:
    'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300',
  ROLE_HR:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  ROLE_EMPLOYEE:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300',
};

const ownProfileSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\-\s()]{7,20}$/, 'Phone must be 7-20 digits or + - ( )'),
  address: z.string().max(255).optional(),
});

type OwnProfileValues = z.infer<typeof ownProfileSchema>;

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(100, 'New password must be at most 100 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function ProfilePage() {
  const { user, isAdmin, isPrivileged } = useAuth();
  const { showToast } = useToast();
  const currentYear = new Date().getFullYear();

  const [profile, setProfile] = useState<EmployeeResponse | null>(null);
  const [balances, setBalances] = useState<LeaveBalanceResponse[]>([]);
  const [recentActivity, setRecentActivity] = useState<AuditLogResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlinked, setUnlinked] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OwnProfileValues>({
    resolver: zodResolver(ownProfileSchema),
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors, isSubmitting: changingPassword },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setUnlinked(false);
    try {
      const [statusRes, logsRes] = await Promise.all([
        employeesApi.getMyLinkStatus(),
        isAdmin ? auditLogsApi.list({ page: 0, size: 30 }).catch(() => null) : Promise.resolve(null),
      ]);

      if (logsRes?.content) {
        const ownLogs = logsRes.content.filter(
          (log) => log.actorEmail.toLowerCase() === (user?.email ?? '').toLowerCase()
        );
        setRecentActivity((ownLogs.length > 0 ? ownLogs : logsRes.content).slice(0, 5));
      } else {
        setRecentActivity([]);
      }

      if (!statusRes.linked) {
        setProfile(null);
        setBalances([]);
        setUnlinked(true);
        return;
      }

      const [emp, bal] = await Promise.all([
        employeesApi.getMe(),
        leavesApi.getMyBalances(currentYear).catch(() => []),
      ]);
      setProfile(emp);
      setBalances(bal);
      reset({ phone: emp.phone, address: emp.address ?? '' });
    } catch (err) {
      const apiErr = extractApiError(err);
      if (apiErr.status === 404) {
        setUnlinked(true);
      } else {
        showToast('Failed to load profile', 'error', apiErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [currentYear, isAdmin, reset, showToast, user?.email]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const onSubmit = async (values: OwnProfileValues) => {
    try {
      const updated = await employeesApi.updateOwnProfile({
        phone: values.phone,
        address: values.address?.trim() || undefined,
      });
      setProfile(updated);
      showToast('Contact information updated', 'success');
    } catch (err) {
      showToast('Update failed', 'error', extractApiError(err).message);
    }
  };

  const onChangePassword = async (values: ChangePasswordValues) => {
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      resetPasswordForm();
      showToast(
        'Password updated',
        'success',
        'Prior sessions and refresh tokens have been invalidated.'
      );
    } catch (err) {
      showToast('Password change failed', 'error', extractApiError(err).message);
    }
  };

  const handleCopyEmail = async () => {
    if (!user?.email) return;
    try {
      await navigator.clipboard.writeText(user.email);
      showToast('Email copied to clipboard', 'success');
    } catch {
      showToast('Clipboard unavailable in this browser context', 'info');
    }
  };

  const handleVerifyToken = async () => {
    setVerifying(true);
    try {
      const me = await authApi.me();
      showToast('Token verified', 'success', `Signed in as ${me.email}`);
    } catch (err) {
      showToast('Token verification failed', 'error', extractApiError(err).message);
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your profile..." />;

  const primaryRole = user?.roles[0] ? formatRoleLabel(user.roles[0]) : 'USER';
  const totalRemainingDays = balances.reduce((sum, b) => sum + b.remainingDays, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Profile
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Account credentials, assigned roles, HR profile linkage, and recent activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadProfile()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Workspace Settings
          </Link>
        </div>
      </div>

      {/* Top Profile KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Account Status"
          value={user?.active ? 'ACTIVE' : 'INACTIVE'}
          subtitle={`User ID #${user?.id ?? '—'}`}
          badgeText="Verified"
          badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          progressPercent={user?.active ? 100 : 0}
          progressBarClass="bg-emerald-500"
          icon={<UserCheck className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          title="Primary Role"
          value={primaryRole}
          subtitle={`${user?.roles.length ?? 0} assigned security role(s)`}
          badgeText={isPrivileged ? 'Privileged' : 'Standard'}
          badgeClass="bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300"
          progressPercent={isAdmin ? 100 : isPrivileged ? 70 : 40}
          progressBarClass="bg-violet-500"
          icon={<Shield className="h-5 w-5" />}
          accentClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
        />
        <StatCard
          title="HR Linkage"
          value={profile ? profile.employeeCode : 'System'}
          subtitle={
            profile
              ? `${profile.department.departmentName} unit`
              : 'Bootstrap admin identity'
          }
          badgeText={profile ? 'Linked' : 'Unlinked'}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={profile ? 100 : 50}
          progressBarClass="bg-sky-500"
          icon={<Briefcase className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
        <StatCard
          title={profile ? 'Leave Balance' : 'Recent Audit Actions'}
          value={profile ? totalRemainingDays : recentActivity.length}
          subtitle={
            profile
              ? `Remaining days across ${balances.length} types`
              : 'Latest events triggered by you'
          }
          badgeText={profile ? `FY ${currentYear}` : 'Audit Stream'}
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={100}
          icon={profile ? <CalendarClock className="h-5 w-5" /> : <Activity className="h-5 w-5" />}
        />
      </div>

      {/* Main Profile Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Identity & Security Card */}
        <div className="min-w-0 space-y-6 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
            <div className="h-20 bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600" />
            <div className="px-6 pb-6">
              <div className="-mt-9 flex items-end justify-between gap-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-indigo-600 text-2xl font-bold text-white shadow-md dark:border-slate-900">
                  {user?.email.charAt(0).toUpperCase()}
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Active Session
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {profile ? `${profile.firstName} ${profile.lastName}` : user?.email}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                    title="Copy email"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Mail className="h-3.5 w-3.5" />
                  {user?.email}
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-400">User ID #{user?.id}</p>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Shield className="h-3.5 w-3.5" /> Assigned Roles
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {user?.roles.map((r) => (
                    <span
                      key={r}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${ROLE_BADGE_STYLES[r]}`}
                    >
                      {formatRoleLabel(r)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleVerifyToken()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-500" />
                  {verifying ? 'Verifying JWT...' : 'Verify Active JWT Session'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right HR / Admin Details & Activity */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
            {unlinked || !profile ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      System Administrator Identity
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      This login account operates as a dedicated platform administrator and is intentionally unlinked from HR payroll/employee tables.
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    System Account
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { title: 'User & RBAC Administration', desc: 'Onboard portal accounts and manage roles' },
                    { title: 'Department Structure Control', desc: 'Create and update organizational units' },
                    { title: 'Leave Approval & Balances', desc: 'Review team requests and allocate days' },
                    { title: 'Security Audit Oversight', desc: 'Inspect immutable append-only audit logs' },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {isPrivileged && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to="/employees"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Browse Employees Directory
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/users"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Open User Management
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {profile.firstName} {profile.lastName}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Building2 className="h-3.5 w-3.5" />
                      {profile.designation} · {profile.department.departmentName} ({profile.employeeCode})
                    </p>
                  </div>
                  <StatusBadge status={profile.employmentStatus} />
                </div>

                <div className="grid gap-4 text-sm sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                    <p className="text-xs text-slate-500">Date of Joining</p>
                    <p className="mt-1 font-semibold tabular-nums">{formatDate(profile.dateOfJoining)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                    <p className="text-xs text-slate-500">Date of Birth</p>
                    <p className="mt-1 font-semibold tabular-nums">{formatDate(profile.dateOfBirth)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                    <p className="text-xs text-slate-500">Department Code</p>
                    <p className="mt-1 font-mono font-semibold">{profile.department.departmentCode}</p>
                  </div>
                </div>

                {balances.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {balances.map((b) => (
                      <div
                        key={b.leaveType}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {b.leaveType} ({b.leaveYear})
                        </p>
                        <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                          {b.remainingDays}d left
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {b.usedDays} / {b.allocatedDays} used
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800"
                >
                  <h4 className="text-sm font-semibold">Update Contact Details</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Phone *</label>
                      <input
                        {...register('phone')}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Address</label>
                      <input
                        {...register('address')}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {isSubmitting ? 'Saving...' : 'Save Contact Info'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Security Password Rotation Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-start gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Password & Session Rotation
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Updating your password re-hashes credentials with BCrypt and revokes all other active JWT/refresh sessions.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handlePasswordSubmit(onChangePassword)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="current-password" className="mb-1 block text-xs font-semibold">
                    Current Password *
                  </label>
                  <input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    {...registerPassword('currentPassword')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  {passwordErrors.currentPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {passwordErrors.currentPassword.message}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="new-password" className="mb-1 block text-xs font-semibold">
                    New Password *
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    {...registerPassword('newPassword')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  {passwordErrors.newPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {passwordErrors.newPassword.message}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="confirm-password" className="mb-1 block text-xs font-semibold">
                    Confirm New Password *
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    {...registerPassword('confirmPassword')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  {passwordErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-600">
                      {passwordErrors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60"
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Admin Recent Audit Feed on Profile */}
          {isAdmin && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    My Recent Account Activity
                  </h3>
                </div>
                <Link
                  to="/audit-logs"
                  className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Full Audit Trail →
                </Link>
              </div>

              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No recent events recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recentActivity.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {log.action}
                        </span>
                        <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                          {log.details || `${log.targetType} #${log.targetId}`}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
