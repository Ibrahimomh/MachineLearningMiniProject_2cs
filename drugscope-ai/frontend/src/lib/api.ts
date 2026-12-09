import type {
  AlphaFoldStructureResponse,
  ChemicalFamiliesResponse,
  ChemicalFamilyDetail,
  Conformer3DResponse,
  FilterOptionsResponse,
  HypothesisDetail,
  HypothesisSummary,
  ModelBenchmarksResponse,
  MoleculeDetail,
  MoleculeSummary,
  PaginatedResponse,
  PaginatedRulesResponse,
  PlatformStatsResponse,
  ReviewCreateRequest,
  ReviewRecord,
  TargetDetail,
  TargetSummary,
} from "./types";

const API_PREFIX = "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_PREFIX}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let message = `API request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) message = String(body.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      sp.set(k, String(v));
    }
  });
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const api = {
  getStats: () => request<PlatformStatsResponse>("/api/stats"),

  getFilterOptions: () => request<FilterOptionsResponse>("/api/hypotheses/filters"),

  getHypotheses: (params: {
    search?: string;
    source?: string;
    tier?: string;
    disease?: string;
    target?: string;
    molecule_type?: string;
    review_status?: string;
    min_phase?: number;
    min_pchembl?: number;
    only_with_smiles?: boolean;
    sort_by?: string;
    page?: number;
    page_size?: number;
  }) => request<PaginatedResponse<HypothesisSummary>>(`/api/hypotheses${toQuery(params)}`),

  getHypothesisDetail: (id: string) =>
    request<HypothesisDetail>(`/api/hypotheses/${encodeURIComponent(id)}`),

  submitReview: (hypothesisId: string, payload: ReviewCreateRequest) =>
    request<ReviewRecord>(`/api/hypotheses/${encodeURIComponent(hypothesisId)}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMolecules: (params: {
    search?: string;
    molecule_type?: string;
    only_approved?: boolean;
    only_with_smiles?: boolean;
    page?: number;
    page_size?: number;
  }) => request<PaginatedResponse<MoleculeSummary>>(`/api/molecules${toQuery(params)}`),

  getMoleculeDetail: (id: string) =>
    request<MoleculeDetail>(`/api/molecules/${encodeURIComponent(id)}`),

  getMoleculeConformer: (id: string) =>
    request<Conformer3DResponse>(`/api/molecules/${encodeURIComponent(id)}/conformer`),

  getTargets: (params: {
    search?: string;
    only_with_hypotheses?: boolean;
    page?: number;
    page_size?: number;
  }) => request<PaginatedResponse<TargetSummary>>(`/api/targets${toQuery(params)}`),

  getTargetDetail: (id: string) =>
    request<TargetDetail>(`/api/targets/${encodeURIComponent(id)}`),

  getTargetAlphaFold: (id: string) =>
    request<AlphaFoldStructureResponse>(`/api/targets/${encodeURIComponent(id)}/structure`),

  getFamilies: (params?: { only_mined?: boolean; search?: string }) =>
    request<ChemicalFamiliesResponse>(`/api/families${toQuery(params ?? {})}`),

  getFamilyDetail: (familyId: number) =>
    request<ChemicalFamilyDetail>(`/api/families/${familyId}`),

  getRules: (params: {
    clustering_method?: "all" | "ward" | "hdbscan";
    family?: number;
    hdbscan_cluster?: number;
    search?: string;
    min_lift?: number;
    min_confidence?: number;
    only_target_rules?: boolean;
    sort_by?: "lift" | "confidence" | "n_molecules";
    sort_dir?: "asc" | "desc";
    page?: number;
    page_size?: number;
  }) => request<PaginatedRulesResponse>(`/api/rules${toQuery(params)}`),

  getModelBenchmarks: () => request<ModelBenchmarksResponse>("/api/models/benchmarks"),

};
