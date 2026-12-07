import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserCircle, Shield, Building2 } from 'lucide-react';
import { employeesApi } from '../api/employees';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusBadge } from '../components/Badge';
import type { EmployeeResponse } from '../types/api';
import { formatDate, formatRoleLabel } from '../utils/format';

const ownProfileSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\-\s()]{7,20}$/, 'Phone must be 7-20 digits or + - ( )'),
  address: z.string().max(255).optional(),
});

type OwnProfileValues = z.infer<typeof ownProfileSchema>;

export function ProfilePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<EmployeeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlinked, setUnlinked] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OwnProfileValues>({
    resolver: zodResolver(ownProfileSchema),
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setUnlinked(false);
    try {
      const status = await employeesApi.getMyLinkStatus();
      if (!status.linked) {
        setProfile(null);
        setUnlinked(true);
        return;
      }
      const emp = await employeesApi.getMe();
      setProfile(emp);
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
  }, [reset, showToast]);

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

  if (loading) return <LoadingSpinner label="Loading your profile..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Profile
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Account credentials, assigned roles, and self-service contact details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">
              {user?.email.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">{user?.email}</p>
              <p className="text-xs text-slate-500">User ID #{user?.id}</p>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
              <Shield className="h-3.5 w-3.5" /> Assigned Roles
            </div>
            <div className="flex flex-wrap gap-1.5">
              {user?.roles.map((r) => (
                <span
                  key={r}
                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  {formatRoleLabel(r)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {unlinked || !profile ? (
            <div className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300">
              <UserCircle className="mt-0.5 h-5 w-5 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  No Employee Record Linked
                </p>
                <p className="mt-1">
                  This login account is not linked to an HR employee record (typical for bootstrap administrator accounts).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-semibold">
                    {profile.firstName} {profile.lastName}
                  </h3>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Building2 className="h-3.5 w-3.5" />
                    {profile.designation} · {profile.department.departmentName} ({profile.employeeCode})
                  </p>
                </div>
                <StatusBadge status={profile.employmentStatus} />
              </div>

              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Date of Joining</p>
                  <p className="font-medium">{formatDate(profile.dateOfJoining)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Date of Birth</p>
                  <p className="font-medium">{formatDate(profile.dateOfBirth)}</p>
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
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
      </div>
    </div>
  );
}
