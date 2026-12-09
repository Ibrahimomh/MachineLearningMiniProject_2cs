import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppHeader } from "@/components/layout/AppHeader";
import { ResearchDisclaimer } from "@/components/layout/ResearchDisclaimer";

export const metadata: Metadata = {
  title: {
    default: "DrugScope · Kinase repurposing hypotheses",
    template: "%s · DrugScope",
  },
  description:
    "Explore, inspect and review Molecule → Kinase → Disease repurposing hypotheses built from ChEMBL bioactivity data and chemical patterns found within compound groups. Every lead is a hypothesis for lab testing.",
  openGraph: {
    title: "DrugScope · Kinase repurposing hypotheses",
    description:
      "59 leads and 7,382 chemical patterns from ChEMBL human kinase data, ranked for lab testing.",
    images: ["/og-image.png"],
    type: "website",
  },
};

const themeInitScript = `(function(){try{var t=localStorage.getItem("drugscope-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark",t==="dark")}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-700 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <QueryProvider>
            <AppHeader />
            <ResearchDisclaimer />
            <main
              id="main-content"
              tabIndex={-1}
              className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 focus:outline-none sm:px-6 sm:py-6"
            >
              {children}
            </main>
            <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span>DrugScope · ChEMBL human kinase data and chemical patterns</span>
                <span>For research use only. Not for clinical decisions.</span>
              </div>
            </footer>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
