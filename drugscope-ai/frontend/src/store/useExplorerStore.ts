import { create } from "zustand";

interface ExplorerState {
  search: string;
  source: string;
  tier: string;
  disease: string;
  target: string;
  moleculeType: string;
  reviewStatus: string;
  minPhase: number | undefined;
  onlyWithSmiles: boolean;
  sortBy: string;
  page: number;
  reviewerName: string;
  reviewerRole: string;

  setFilter: <K extends keyof ExplorerState>(key: K, value: ExplorerState[K]) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
  setReviewerProfile: (name: string, role: string) => void;
}

const DEFAULT_FILTERS = {
  search: "",
  source: "",
  tier: "",
  disease: "",
  target: "",
  moleculeType: "",
  reviewStatus: "",
  minPhase: undefined as number | undefined,
  onlyWithSmiles: false,
  sortBy: "confidence_score",
  page: 1,
};

export const useExplorerStore = create<ExplorerState>((set) => ({
  ...DEFAULT_FILTERS,
  reviewerName: "Dr. Lab Reviewer",
  reviewerRole: "Oncology / Pharmacology Researcher",

  setFilter: (key, value) =>
    set((state) => ({
      ...state,
      [key]: value,
      page: key === "page" ? (value as number) : 1,
    })),

  setPage: (page) => set({ page }),

  resetFilters: () => set({ ...DEFAULT_FILTERS }),

  setReviewerProfile: (reviewerName, reviewerRole) =>
    set({ reviewerName, reviewerRole }),
}));
