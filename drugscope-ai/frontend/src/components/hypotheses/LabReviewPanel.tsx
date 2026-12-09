"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FlaskConical, MessageSquare, Send, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { DecisionType, ReviewRecord } from "@/lib/types";
import { cn, getReviewStatusMeta } from "@/lib/utils";
import { useExplorerStore } from "@/store/useExplorerStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, fieldClass } from "@/components/ui/input";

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
    label: "Plausible",
    sub: "Reasoning holds up; worth keeping",
    icon: CheckCircle2,
    activeClass:
      "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-200",
  },
  {
    value: "needs_experiment",
    label: "Needs experiment",
    sub: "Queue a wet-lab assay",
    icon: FlaskConical,
    activeClass:
      "border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500 dark:bg-amber-500/10 dark:text-amber-200",
  },
  {
    value: "reject",
    label: "Reject",
    sub: "Weak reasoning or data artefact",
    icon: XCircle,
    activeClass:
      "border-rose-600 bg-rose-50 text-rose-900 ring-1 ring-rose-600 dark:bg-rose-500/10 dark:text-rose-200",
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
        reviewer_name: reviewerName.trim(),
        reviewer_role: reviewerRole.trim(),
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
    <Card className="lg:sticky lg:top-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
          Lab review
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div role="radiogroup" aria-label="Decision" className="grid grid-cols-1 gap-2">
            {DECISIONS.map((d) => {
              const Icon = d.icon;
              const selected = decision === d.value;
              return (
                <button
                  key={d.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDecision(d.value)}
                  className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                    selected
                      ? d.activeClass
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold leading-none">{d.label}</p>
                    <p className="mt-1 text-xs opacity-80">{d.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="rv-name" className="field-label">
                Your name
              </label>
              <Input
                id="rv-name"
                autoComplete="name"
                value={reviewerName}
                onChange={(e) => setReviewerProfile(e.target.value, reviewerRole)}
                placeholder="e.g. A. Benali"
                required
              />
            </div>
            <div>
              <label htmlFor="rv-role" className="field-label">
                Role
              </label>
              <Input
                id="rv-role"
                value={reviewerRole}
                onChange={(e) => setReviewerProfile(reviewerName, e.target.value)}
                placeholder="e.g. Pharmacologist"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rv-comment" className="field-label">
              Notes and follow-up assays
            </label>
            <textarea
              id="rv-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="e.g. Check selectivity against the wild-type kinase in a Ba/F3 panel"
              className={cn(fieldClass, "h-auto py-2")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {mutation.isPending ? "Saving…" : "Save decision"}
          </Button>

          {savedBanner && (
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              Decision saved.
            </p>
          )}
          {mutation.isError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              Could not save the decision: {(mutation.error as Error)?.message}
            </p>
          )}
        </form>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3.5">
          <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
            Review history ({reviews.length})
          </h3>
          {reviews.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No reviews yet. Yours will be the first.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {reviews.map((rev) => {
                const meta = getReviewStatusMeta(rev.decision);
                return (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(rev.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-slate-800 dark:text-slate-100">
                      {rev.reviewer_name}{" "}
                      {rev.reviewer_role && (
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          ({rev.reviewer_role})
                        </span>
                      )}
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
