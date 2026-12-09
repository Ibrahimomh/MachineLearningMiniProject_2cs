import * as React from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared look for every text field, select and search box. */
export const fieldClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm transition-[border-color,box-shadow,background-color] placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-600 dark:focus-visible:border-brand-400 dark:focus-visible:ring-brand-400/20";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldClass, className)} {...props} />
));
Input.displayName = "Input";

/** Select with our own chevron, so it matches the other fields in both themes. */
export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <span className="relative block">
    <select
      ref={ref}
      className={cn(fieldClass, "cursor-pointer appearance-none pr-9", className)}
      {...props}
    />
    <ChevronDown
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
    />
  </span>
));
Select.displayName = "Select";

export function Checkbox({
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode }) {
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 py-1.5 -mx-2 text-sm leading-snug text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60",
        className
      )}
    >
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 dark:border-slate-600 dark:accent-brand-400"
        {...props}
      />
      {label}
    </label>
  );
}

/** Search box with a magnifier and, once there is text, a clear button. */
export function SearchInput({
  className,
  onClear,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { onClear?: () => void }) {
  const hasValue = typeof props.value === "string" && props.value.length > 0;

  const clear = () => {
    if (onClear) {
      onClear();
      return;
    }
    // Fall back to firing a normal change event with an empty value, so the
    // page's own onChange handler clears its state.
    props.onChange?.({
      target: { value: "" },
      currentTarget: { value: "" },
    } as React.ChangeEvent<HTMLInputElement>);
  };

  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
      />
      <Input
        type="text"
        className={cn("pl-9", hasValue && "pr-9")}
        {...props}
      />
      {hasValue && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          title="Clear search"
          className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
