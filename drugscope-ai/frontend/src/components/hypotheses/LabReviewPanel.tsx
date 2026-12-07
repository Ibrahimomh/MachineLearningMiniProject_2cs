"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FlaskConical, MessageSquare, Send, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { DecisionType, ReviewRecord } from "@/lib/types";
import { getReviewStatusMeta } from "@/lib/utils";
import { useExplorerStore } from "@/store/useExplorerStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface LabReviewPanelProps {
  hypothesisId: string;
  reviews: ReviewRecord[];
}

const DECISIONS: {
  value: DecisionType;
  label: string;
  sub: string;
  icon: typeof CheckCircle2;
  activeClass: string;
}[] = [
  {
    value: "validate",
    label: "Validate",
    sub: "Biologically plausible",
    icon: CheckCircle2,
    activeClass:
      "border-emerald-500 bg-emerald-500/15 text-emerald-900 ring-1 ring-emerald-500 dark:text-emerald-200",
  },
  {
    value: "needs_experiment",
    label: "Needs Experiment",
    sub: "Queue wet-lab assay",
    icon: FlaskConical,
    activeClass:
      "border-amber-500 bg-amber-500/15 text-amber-900 ring-1 ring-amber-500 dark:text-amber-200",
  },
  {
    value: "reject",
    label: "Reject",
    sub: "Insufficient / artifact",
    icon: XCircle,
    activeClass:
      "border-rose-500 bg-rose-500/15 text-rose-900 ring-1 ring-rose-500 dark:text-rose-200",
  },
];

export function LabReviewPanel({ hypothesisId, reviews }: LabReviewPanelProps) {
  const queryClient = useQueryClient();
  const { reviewerName, reviewerRole, setReviewerProfile } = useExplorerStore();

  const [decision, setDecision] = useState<DecisionType>("needs_experiment");
  const [comment, setComment] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      api.submitReview(hypothesisId, {
        decision,
        reviewer_name: reviewerName.trim() || "Lab Reviewer",
        reviewer_role: reviewerRole.trim() || "Pharmacology Researcher",
        comment,
      }),
    onSuccess: () => {
      setComment("");
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
      queryClient.invalidateQueries({ queryKey: ["hypothesis", hypothesisId] });
      queryClient.invalidateQueries({ queryKey: ["hypotheses"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Card className="sticky top-20 overflow-hidden shadow-md">
      <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          Laboratory Decision &amp; Review
        </CardTitle>
        <CardDescription>
          Record your scientific evaluation. Decisions are persisted in the lab SQLite audit log.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-2">
            {DECISIONS.map((d) => {
              const Icon = d.icon;
              const selected = decision === d.value;
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDecision(d.value)}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                    selected
                      ? d.activeClass
                      : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <div>
                    <p className="text-xs font-bold leading-none">{d.label}</p>
                    <p className="mt-1 text-[11px] opacity-80">{d.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Reviewer Name
              </label>
              <Input
                value={reviewerName}
                onChange={(e) => setReviewerProfile(e.target.value, reviewerRole)}
                placeholder="Dr. A. Benali"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Lab / Clinical Role
              </label>
              <Input
                value={reviewerRole}
                onChange={(e) => setReviewerProfile(reviewerName, e.target.value)}
                placeholder="Oncology Pharmacology"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Scientific Rationale / Follow-Up Assay Notes
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="e.g. Confirm selectivity against wild-type kinase in Ba/F3 panel; check achievable plasma Cmax..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            <Send className="h-3.5 w-3.5" />
            {mutation.isPending ? "Saving Decision..." : "Save Lab Decision"}
          </Button>

          {savedBanner && (
            <p className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              Decision recorded in laboratory review log.
            </p>
          )}
          {mutation.isError && (
            <p className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-800 dark:text-rose-300">
              Failed to save: {(mutation.error as Error)?.message}
            </p>
          )}
        </form>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
            Review History ({reviews.length})
          </p>
          {reviews.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic">
              No laboratory reviews recorded for this hypothesis yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {reviews.map((rev) => {
                const meta = getReviewStatusMeta(rev.decision);
                return (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(rev.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-slate-800 dark:text-slate-100">
                      {rev.reviewer_name}{" "}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        ({rev.reviewer_role})
                      </span>
                    </p>
                    {rev.comment && (
                      <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
