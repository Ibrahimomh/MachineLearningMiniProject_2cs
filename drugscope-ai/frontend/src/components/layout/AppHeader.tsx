"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Atom,
  BarChart3,
  BookOpen,
  Dna,
  FlaskConical,
  Layers,
  Microscope,
  Moon,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/providers/ThemeProvider";

const NAV_ITEMS = [
  { href: "/", label: "Hypotheses", icon: Microscope },
  { href: "/families", label: "Families", icon: Layers },
  { href: "/rules", label: "Rules", icon: BookOpen },
  { href: "/molecules", label: "Molecules", icon: FlaskConical },
  { href: "/targets", label: "Targets", icon: Dna },
  { href: "/models", label: "Model Limits", icon: BarChart3 },
];

export function AppHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5 shrink-0">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/25 transition-transform duration-200 group-hover:scale-105">
            <Atom className="h-5 w-5" />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="bg-gradient-to-r from-slate-900 via-teal-800 to-indigo-800 bg-clip-text text-sm font-extrabold tracking-tight text-transparent dark:from-white dark:via-teal-300 dark:to-cyan-300">
                DrugScope AI
              </span>
              <span className="rounded-full bg-gradient-to-r from-teal-500/15 to-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-teal-700 border border-teal-300/70 dark:text-teal-300 dark:border-teal-500/40">
                Lab
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-none mt-0.5">
              Kinase Repurposing Engine
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 overflow-x-auto">
          <nav
            className="flex items-center gap-0.5 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900/80"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/"
                  ? pathname === "/" || pathname.startsWith("/hypotheses")
                  : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm shadow-teal-600/25 dark:from-teal-500 dark:to-cyan-500 dark:text-slate-950"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition-all hover:border-teal-400 hover:text-teal-700 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:border-teal-500"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
