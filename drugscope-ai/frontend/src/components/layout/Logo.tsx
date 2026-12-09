import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The DrugScope mark: a hexagonal ring (the chemistry) read through a lens
 * (the search), with one amber vertex for the lead being looked at.
 *
 * It takes its colour from the theme, so it works on a light and on a dark
 * header. Standalone copies for slides or a document live in
 * `public/logo-light.svg`, `public/logo-dark.svg` and `public/logo-mark.svg`.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-8 w-8", className)}
    >
      {/* Hexagonal ring */}
      <path
        d="M13 3.6 20.4 7.8v8.4L13 20.4 5.6 16.2V7.8z"
        className="stroke-brand-800 dark:stroke-brand-300"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Lens, cut out of the ring so both stay readable at 16px */}
      <circle
        cx="19.4"
        cy="19.4"
        r="7.1"
        className="fill-white dark:fill-slate-950"
      />
      <circle
        cx="19.4"
        cy="19.4"
        r="6"
        className="stroke-brand-800 dark:stroke-brand-300"
        strokeWidth="2"
      />
      {/* Handle */}
      <path
        d="m24 24 4.2 4.2"
        className="stroke-brand-800 dark:stroke-brand-300"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* The lead under the lens */}
      <circle cx="19.4" cy="19.4" r="2.3" className="fill-warm-500 dark:fill-warm-400" />
    </svg>
  );
}

/** The mark with the name beside it, as used in the header. */
export function Logo({ subtitle }: { subtitle?: string }) {
  return (
    <>
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
          DrugScope
        </span>
        {subtitle && (
          <span className="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
            {subtitle}
          </span>
        )}
      </span>
    </>
  );
}
