import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { accessRequestsApi } from '../api/accessRequests';
import { extractApiError } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { PublicAuthLayout } from '../components/PublicAuthLayout';
import type { InvitationValidationResponse } from '../types/api';
import { formatDateTime } from '../utils/format';

const acceptSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password cannot exceed 100 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type AcceptValues = z.infer<typeof acceptSchema>;

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [validating, setValidating] = useState(true);
  const [validation, setValidation] = useState<InvitationValidationResponse | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [activatedMessage, setActivatedMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AcceptValues>({
    resolver: zodResolver(acceptSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const passwordVal = watch('password') ?? '';
  const confirmVal = watch('confirmPassword') ?? '';

  const passwordChecks = [
    { label: 'At least 8 characters', met: passwordVal.length >= 8 },
    {
      label: 'Mixed case letters',
      met: /[a-z]/.test(passwordVal) && /[A-Z]/.test(passwordVal),
    },
    { label: 'Number or symbol', met: /[\d\W_]/.test(passwordVal) },
    {
      label: 'Confirmation matches',
      met: passwordVal.length > 0 && passwordVal === confirmVal,
    },
  ];

  useEffect(() => {
    let active = true;
    async function validate() {
      if (!token) {
        if (active) {
          setValidation({
            valid: false,
            status: 'INVALID',
            maskedEmail: null,
            expiresAt: null,
            message: 'Missing invitation token in link.',
          });
          setValidating(false);
        }
        return;
      }
      try {
        const res = await accessRequestsApi.validateInvitation(token);
        if (active) setValidation(res);
      } catch (err) {
        if (active) {
          setValidation({
            valid: false,
            status: 'INVALID',
            maskedEmail: null,
            expiresAt: null,
            message: extractApiError(err).message,
          });
        }
      } finally {
        if (active) setValidating(false);
      }
    }
    void validate();
    return () => {
      active = false;
    };
  }, [token]);

  const onSubmit = async (values: AcceptValues) => {
    setServerError(null);
    try {
      const msg = await accessRequestsApi.acceptInvitation({
        token,
        password: values.password,
      });
      setActivatedMessage(msg);
    } catch (err) {
      setServerError(extractApiError(err).message);
    }
  };

  return (
    <PublicAuthLayout
      badge="Single-Use Invitation Activation"
      headline="Complete your account onboarding safely."
      description="Invitation tokens are hashed with SHA-256 at rest, expire automatically, and invalidate immediately after your password is configured."
      highlights={[
        {
          icon: 'security',
          title: 'Hashed Token Verification',
          detail: 'Raw invitation tokens are never persisted in the database or application logs.',
        },
        {
          icon: 'onboarding',
          title: 'Zero Plaintext Passwords',
          detail: 'Choose your own password directly; credentials are BCrypt-hashed server-side.',
        },
        {
          icon: 'telemetry',
          title: 'Explicit Sign-In Required',
          detail: 'Activation never issues automatic sessions — authenticate cleanly on /login after setup.',
        },
      ]}
    >
      <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-7 shadow-2xl shadow-slate-200/60 backdrop-blur-xl dark:border-slate-800/90 dark:bg-slate-900/90 dark:shadow-indigo-950/20 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Activate Your Account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Set a strong password using your single-use administrator invitation.
          </p>
        </div>

        {validating ? (
          <LoadingSpinner label="Validating invitation..." />
        ) : activatedMessage ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Account Activated
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{activatedMessage}</p>
            </div>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <KeyRound className="h-4 w-4" />
              Proceed to Sign In
            </Link>
          </div>
        ) : !validation?.valid ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Invitation Unavailable ({validation?.status ?? 'INVALID'})
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {validation?.message ?? 'This invitation link cannot be used.'}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Link
                to="/request-access"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Request New Access
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Account: {validation.maskedEmail}</span>
              </div>
              {validation.expiresAt && (
                <p className="mt-1 text-indigo-700/90 dark:text-indigo-300">
                  Link expires: {formatDateTime(validation.expiresAt)}
                </p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    {...register('password')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle secret visibility"
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    {...register('confirmPassword')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-[11px] dark:border-slate-800 dark:bg-slate-950/50">
                {passwordChecks.map((check) => (
                  <div
                    key={check.label}
                    className={`flex items-center gap-1.5 ${
                      check.met ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Check className="h-3 w-3 shrink-0" />
                    <span>{check.label}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:from-indigo-500 hover:to-indigo-600 disabled:opacity-60"
              >
                {isSubmitting ? 'Activating Account...' : 'Activate Account'}
              </button>
            </form>
          </>
        )}
      </div>
    </PublicAuthLayout>
  );
}
