import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  Send,
  User,
} from 'lucide-react';
import { accessRequestsApi } from '../api/accessRequests';
import { extractApiError } from '../api/client';
import { PublicAuthLayout } from '../components/PublicAuthLayout';

const requestAccessSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name cannot exceed 120 characters'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(150, 'Email cannot exceed 150 characters'),
  organization: z
    .string()
    .trim()
    .max(150, 'Organization cannot exceed 150 characters')
    .optional()
    .or(z.literal('')),
  reason: z
    .string()
    .trim()
    .min(10, 'Please describe your reason for requesting access (at least 10 characters)')
    .max(1000, 'Reason cannot exceed 1000 characters'),
});

type RequestAccessValues = z.infer<typeof requestAccessSchema>;

export function RequestAccessPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RequestAccessValues>({
    resolver: zodResolver(requestAccessSchema),
    defaultValues: {
      fullName: '',
      email: '',
      organization: '',
      reason: '',
    },
  });

  const reasonText = watch('reason') ?? '';

  const onSubmit = async (values: RequestAccessValues) => {
    setServerError(null);
    try {
      const ack = await accessRequestsApi.submitPublicRequest({
        fullName: values.fullName,
        email: values.email,
        organization: values.organization || undefined,
        reason: values.reason,
      });
      setSubmittedMessage(ack.message);
    } catch (err) {
      setServerError(extractApiError(err).message);
    }
  };

  return (
    <PublicAuthLayout
      badge="Controlled Onboarding Workflow"
      headline="Request controlled portal access in under a minute."
      description="Every onboarding request enters an administrator review queue. No account is activated until reviewed and paired with a single-use setup token."
      highlights={[
        {
          icon: 'onboarding',
          title: '1. Submit Visitor Request',
          detail: 'Inputs are validated, sanitized, and rate-limited against spam or account enumeration.',
        },
        {
          icon: 'security',
          title: '2. Explicit Administrator Role Review',
          detail: 'Admins verify your request and assign least-privilege access (Employee or HR).',
        },
        {
          icon: 'telemetry',
          title: '3. Single-Use Invitation Setup',
          detail: 'Activate your account via a short-lived cryptographic setup link — zero plaintext passwords emailed.',
        },
      ]}
    >
      <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-7 shadow-2xl shadow-slate-200/60 backdrop-blur-xl dark:border-slate-800/90 dark:bg-slate-900/90 dark:shadow-indigo-950/20 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Request Enterprise EMS Access
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Submit your details for administrator review. Approved visitors receive a single-use onboarding link.
          </p>
        </div>

        {submittedMessage ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Request Received
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{submittedMessage}</p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Sign In
            </Link>
          </div>
        ) : (
          <>
            {serverError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="fullName"
                    type="text"
                    placeholder="Ada Lovelace"
                    {...register('fullName')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                  />
                </div>
                {errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.fullName.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    placeholder="ada@organization.edu"
                    {...register('email')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="organization"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Organization or College <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="organization"
                    type="text"
                    placeholder="University or Company"
                    {...register('organization')}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                  />
                </div>
                {errors.organization && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {errors.organization.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="reason"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                  >
                    Reason for Requesting Access
                  </label>
                  <span className="font-mono text-[11px] text-slate-400">
                    {reasonText.length}/1000
                  </span>
                </div>
                <textarea
                  id="reason"
                  rows={4}
                  placeholder="Briefly explain why you need access to the EMS workspace..."
                  {...register('reason')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/80 dark:text-white"
                />
                {errors.reason && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.reason.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:from-indigo-500 hover:to-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {isSubmitting ? 'Submitting Request...' : 'Submit Access Request'}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200/80 pt-4 text-center dark:border-slate-800">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Already have an active account? Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </PublicAuthLayout>
  );
}
