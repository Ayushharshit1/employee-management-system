import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accentClass?: string;
  badgeText?: string;
  badgeClass?: string;
  progressPercent?: number;
  progressBarClass?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accentClass = 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
  badgeText,
  badgeClass = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  progressPercent,
  progressBarClass = 'bg-indigo-600 dark:bg-indigo-500',
}: StatCardProps) {
  const clampedProgress =
    typeof progressPercent === 'number'
      ? Math.max(0, Math.min(100, Math.round(progressPercent)))
      : null;

  return (
    <div className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all duration-150 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {title}
            </p>
            {badgeText && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${badgeClass}`}
              >
                {badgeText}
              </span>
            )}
          </div>
          <p className="mt-2.5 text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        <div className={`shrink-0 rounded-xl p-3 transition-transform duration-150 group-hover:scale-105 ${accentClass}`}>
          {icon}
        </div>
      </div>

      {clampedProgress !== null && (
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressBarClass}`}
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
      )}
    </div>
  );
}
