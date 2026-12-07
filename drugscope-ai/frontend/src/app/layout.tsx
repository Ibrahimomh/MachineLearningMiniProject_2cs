import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppHeader } from "@/components/layout/AppHeader";
import { ResearchDisclaimer } from "@/components/layout/ResearchDisclaimer";

export const metadata: Metadata = {
  title: "DrugScope AI — Kinase Drug-Repurposing Hypothesis Platform",
  description:
    "Modern scientific platform for biology and pharmacology researchers to inspect, explain, and review AI-generated Molecule → Kinase → Disease repurposing hypotheses.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans min-h-screen flex flex-col bg-slate-50 bg-lab-grid dark:bg-slate-950">
        <ThemeProvider>
          <QueryProvider>
            <AppHeader />
            <ResearchDisclaimer />
            <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
              {children}
            </main>
            <footer className="border-t border-slate-200/80 bg-white/80 py-4 text-center text-xs text-slate-500 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/80 dark:text-slate-400">
              <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
                <span>
                  DrugScope AI • ChEMBL Human Kinase Dataset &amp; Association-Rule Engine
                </span>
                <span>
                  For academic &amp; laboratory research use only — Not for clinical decision-making
                </span>
              </div>
            </footer>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
