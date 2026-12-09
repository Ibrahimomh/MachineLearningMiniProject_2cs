import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "outline" | "muted";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[0.6875rem] font-medium leading-5",
        variant === "default" &&
          "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300",
        variant === "secondary" &&
          "border-transparent bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
        variant === "outline" &&
          "border-slate-200 bg-transparent text-slate-600 dark:border-slate-700 dark:text-slate-300",
        variant === "muted" &&
          "border-transparent bg-slate-100/80 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400",
        className
      )}
      {...props}
    />
  );
}
