import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-1">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="text-xl font-semibold leading-tight text-slate-900 sm:text-[1.5rem] dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="text-sm leading-snug text-slate-600 dark:text-slate-400">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">{actions}</div>
        )}
      </div>
      {children}
    </header>
  );
}

/**
 * A single headline number. `accent` draws a brand-coloured rule on the left so the one
 * or two numbers that matter most on a page stand out from the rest.
 */
export function Stat({
  label,
  value,
  hint,
  accent = false,
  meter,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  accent?: boolean;
  /** 0 to 1: draws a small bar under the number. */
  meter?: number;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-slate-200 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-slate-900",
        accent && "border-brand-600/25 dark:border-brand-400/25"
      )}
    >
      {accent && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[3px] bg-brand-600 dark:bg-brand-400"
        />
      )}
      <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="num mt-1.5 text-[1.5rem] font-semibold leading-none tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
      {meter !== undefined && (
        <span className="meter mt-2.5" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(1, meter)) * 100}%` }} />
        </span>
      )}
      {hint && (
        <p className="mt-1 text-[0.6875rem] leading-snug text-slate-500 dark:text-slate-400">{hint}</p>
      )}
    </div>
  );
}
