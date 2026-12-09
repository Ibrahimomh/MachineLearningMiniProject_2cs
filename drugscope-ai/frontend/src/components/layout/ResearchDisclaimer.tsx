import { Info } from "lucide-react";

export function ResearchDisclaimer() {
  return (
    <div className="border-b border-warm-200 bg-warm-50 text-warm-700 dark:border-warm-400/25 dark:bg-warm-400/10 dark:text-warm-200">
      <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2 text-xs sm:items-center sm:px-6">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:mt-0" aria-hidden="true" />
        <p className="leading-snug">
          <span className="font-semibold">Research use only.</span> Every lead is a hypothesis to
          test in the lab, not evidence of activity.
        </p>
      </div>
    </div>
  );
}
