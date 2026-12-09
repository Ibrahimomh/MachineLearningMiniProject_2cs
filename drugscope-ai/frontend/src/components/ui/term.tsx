"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import { TERMS, type TermKey } from "@/lib/terms";
import { cn } from "@/lib/utils";

/** Small ⓘ button that explains a term in plain words. */
export function HelpTip({
  term,
  className,
  align = "center",
}: {
  term: TermKey;
  className?: string;
  align?: "center" | "end" | "start";
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const def = TERMS[term];

  return (
    <span
      className={cn("relative inline-flex align-middle", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`What does “${def.plain}” mean?`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:text-brand-700 dark:hover:text-brand-400"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            "absolute top-full z-40 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
            align === "center" && "left-1/2 -translate-x-1/2",
            align === "end" && "right-0",
            align === "start" && "left-0"
          )}
        >
          <span className="block font-semibold text-slate-900 dark:text-white">{def.plain}</span>
          <span className="mt-1 block">{def.help}</span>
        </span>
      )}
    </span>
  );
}

/** A term label followed by its help tip. */
export function Term({
  term,
  className,
  align,
}: {
  term: TermKey;
  className?: string;
  align?: "center" | "end" | "start";
}) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {TERMS[term].plain}
      <HelpTip term={term} align={align} />
    </span>
  );
}
