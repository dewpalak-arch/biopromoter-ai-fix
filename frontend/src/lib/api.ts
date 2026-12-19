const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      detail = errJson.detail || JSON.stringify(errJson);
    } catch {
      detail = await res.text();
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  baseUrl: API_BASE,
  health: () => request<{ status: string; models_trained: boolean; best_model_key: string | null; organisms_available: string[] }>("/api/health"),
  analyzeSequence: (raw_input: string, window_size = 15) =>
    request<import("@/types/bio").AnalyzeResponse>("/api/analyze-sequence", {
      method: "POST",
      body: JSON.stringify({ raw_input, window_size }),
    }),
  mlStatus: () => request<import("@/types/bio").MLTrainReport>("/api/ml/status"),
  mlDatasets: () => request<{ datasets: import("@/types/bio").TrainingDatasetOption[] }>("/api/ml/datasets"),
  mlTrain: (params: {
    dataset_key?: string;
    force_download?: boolean;
    n_splits?: number;
    n_repeats?: number;
    max_samples_per_class?: number;
    custom_pos_fasta?: string;
    custom_neg_fasta?: string;
    custom_organism_name?: string;
  } = {}) =>
    request<import("@/types/bio").MLTrainReport>("/api/ml/train", {
      method: "POST",
      body: JSON.stringify({
        dataset_key: params.dataset_key ?? "uci_ecoli",
        force_download: params.force_download ?? false,
        n_splits: params.n_splits ?? 5,
        n_repeats: params.n_repeats ?? 2,
        max_samples_per_class: params.max_samples_per_class ?? 250,
        custom_pos_fasta: params.custom_pos_fasta,
        custom_neg_fasta: params.custom_neg_fasta,
        custom_organism_name: params.custom_organism_name,
      }),
    }),
  mlSamples: () =>
    request<{ samples: { name: string; label: number; label_str: string; sequence: string; length: number }[] }>("/api/ml/sample-sequences"),
  mlPredict: (sequence: string, model_key?: string) =>
    request<import("@/types/bio").PredictionResult>("/api/ml/predict", {
      method: "POST",
      body: JSON.stringify({ sequence, model_key }),
    }),
  mlExplain: (sequence: string, model_key?: string) =>
    request<import("@/types/bio").XAIResult>("/api/ml/explain", {
      method: "POST",
      body: JSON.stringify({ sequence, model_key }),
    }),
  scanMotifs: (sequence: string, max_mismatches = 1, organism = "Escherichia coli K-12") =>
    request<import("@/types/bio").MotifScanResult>("/api/motifs/scan", {
      method: "POST",
      body: JSON.stringify({ sequence, max_mismatches, organism }),
    }),
  listOrganisms: () =>
    request<{ organisms: { key: string; organism: string; has_curated_promoter_annotation: boolean; reference_count: number }[] }>("/api/reference/organisms"),
  compareReference: (sequence: string, organism: string, custom_fasta?: string) =>
    request<import("@/types/bio").ReferenceCompareResult>("/api/reference/compare", {
      method: "POST",
      body: JSON.stringify({ sequence, organism, custom_fasta }),
    }),
  comparativeGenomics: (raw_fasta: string) =>
    request<import("@/types/bio").ComparativeGenomicsResult>("/api/comparative-genomics", {
      method: "POST",
      body: JSON.stringify({ raw_fasta }),
    }),
  ncbiPresets: () =>
    request<{ presets: import("@/types/bio").NcbiPresetSample[] }>("/api/ncbi/presets"),
  ncbiSearch: (term: string, retmax = 6) =>
    request<{ term: string; results: { uid: string; accession: string; title: string; organism: string; length: number }[] }>(
      `/api/ncbi/search?term=${encodeURIComponent(term)}&retmax=${retmax}`
    ),
  ncbiFetchSample: (accession: string, seq_start?: number, seq_stop?: number, strand = 1) =>
    request<import("@/types/bio").NcbiSampleResult>("/api/ncbi/fetch-sample", {
      method: "POST",
      body: JSON.stringify({ accession, seq_start, seq_stop, strand }),
    }),
  predictOrfs: (sequence: string, min_aa = 15) =>
    request<import("@/types/bio").OrfPredictResult>("/api/protein/predict-orfs", {
      method: "POST",
      body: JSON.stringify({ sequence, min_aa }),
    }),
  uniprotSearch: (query: string, organism?: string, size = 5) =>
    request<import("@/types/bio").UniProtSearchResult>("/api/uniprot/search", {
      method: "POST",
      body: JSON.stringify({ query, organism, size }),
    }),
};
