export interface ValidationResult {
  is_valid: boolean;
  length: number;
  invalid_chars: { char: string; position: number }[];
  ambiguous_bases: Record<string, number>;
  ambiguous_count: number;
  has_ambiguous: boolean;
  warnings: string[];
  errors: string[];
}

export interface SequenceAnalysis {
  id: string;
  sequence: string;
  reverse_complement?: string;
  length?: number;
  gc_percent?: number;
  at_percent?: number;
  nucleotide_counts?: Record<string, number>;
  nucleotide_percentages?: Record<string, number>;
  dinucleotide_frequencies?: Record<string, number>;
  dinucleotide_counts?: Record<string, number>;
  trinucleotide_frequencies?: Record<string, number>;
  top_trinucleotides?: { kmer: string; count: number; frequency_pct: number }[];
  gc_distribution?: { position: number; end: number; gc_percent: number; at_percent: number }[];
  gc_window_size?: number;
  validation: ValidationResult;
}

export interface AnalyzeResponse {
  count: number;
  duplicates: { duplicate_id: string; matches_id: string }[];
  sequences: SequenceAnalysis[];
}

export interface TrainingDatasetOption {
  key: string;
  label: string;
  organism: string;
  source: string;
}

export interface DatasetInfo {
  dataset_key?: string;
  dataset_name: string;
  source_url: string;
  source_status: string;
  organism: string;
  total_available_records?: number;
  total_records: number;
  promoter_count: number;
  non_promoter_count: number;
  sequence_lengths: number[];
  invalid_or_skipped: number;
  exact_duplicates: number;
  max_pairwise_identity_pct: number;
  high_similarity_pairs_ge70pct: number;
  feature_count: number;
  leakage_note: string;
}

export interface ModelEvaluation {
  model_key: string;
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  mcc: number;
  roc_auc: number;
  repeated_cv_accuracy_mean: number;
  repeated_cv_accuracy_std: number;
  repeated_cv_mcc_mean: number;
  repeated_cv_auc_mean: number;
  confusion_matrix: number[][];
  roc_curve: { fpr: number; tpr: number }[];
  pr_curve: { recall: number; precision: number }[];
}

export interface MLTrainReport {
  status: string;
  trained_at?: string;
  cv_config?: string;
  selection_metric?: string;
  best_model_key: string | null;
  best_model_name?: string;
  xgboost_available?: boolean;
  shap_available?: boolean;
  dataset: DatasetInfo | null;
  models: ModelEvaluation[];
}

export interface PredictionResult {
  predicted_class: "Promoter" | "Non-promoter";
  decision_score: number;
  score_note: string;
  model_key: string;
  model_name: string;
  evaluated_window: {
    sequence: string;
    start: number;
    end: number;
    total_input_length: number;
    scanned_windows: number;
    gc_percent: number;
    at_percent: number;
    box10_similarity: number;
    box35_similarity: number;
    optimal_spacer_detected: boolean;
    minus10_region_at_content: number;
  };
  window_profile: { start: number; end: number; score: number }[];
  limitations: string[];
}

export interface MotifHit {
  motif_name: string;
  consensus: string;
  matched_sequence: string;
  start: number;
  end: number;
  mismatches: number;
  mismatch_details: { offset: number; expected: string; observed: string }[];
  identity_percent: number;
  sigma_factor: string;
  biological_role: string;
}

export interface MotifScanResult {
  sequence_length: number;
  organism_context: string;
  organism_note: string;
  max_mismatches: number;
  hits: MotifHit[];
  spacer_pairs: {
    box35_start: number;
    box35_seq: string;
    box10_start: number;
    box10_seq: string;
    spacer_length: number;
    is_optimal_spacer: boolean;
    combined_mismatches: number;
  }[];
  at_rich_regions: { start: number; end: number; at_percent: number; sequence: string }[];
  disclaimer: string;
}

export interface AlignmentMetrics {
  score: number;
  alignment_length: number;
  matches: number;
  mismatches: number;
  insertions: number;
  deletions: number;
  identity_percent: number;
  query_coverage_percent: number;
  query_aligned: string;
  match_line: string;
  subject_aligned: string;
  query_start: number;
  query_end: number;
  subject_start: number;
  subject_end: number;
}

export interface ReferenceComparisonItem {
  reference_name: string;
  accession: string;
  source: string;
  annotation_type: string;
  retrieval_date: string;
  reference_length: number;
  from_cache: boolean;
  alignment: AlignmentMetrics;
}

export interface ReferenceCompareResult {
  selected_organism: string;
  organism_full_name?: string;
  has_curated_promoter_annotation: boolean;
  annotation_warning: string;
  comparisons: ReferenceComparisonItem[];
  partial_errors?: string[];
  scientific_distinction: string;
}

export interface XAIResult {
  prediction: PredictionResult;
  xai_method: string;
  top_positive_features: { feature: string; value: number; contribution: number }[];
  top_negative_features: { feature: string; value: number; contribution: number }[];
  top_kmer_features: { feature: string; value: number; contribution: number }[];
  positional_heatmap: { position: number; base: string; contribution: number; abs_importance: number }[];
  scientific_explanation: string;
}

export interface ComparativeGenomicsResult {
  sequence_ids: string[];
  analyses: SequenceAnalysis[];
  motif_summaries: {
    id: string;
    total_motif_hits: number;
    box10_hits: number;
    box35_hits: number;
    spacer_pairs: number;
  }[];
  identity_matrix: number[][];
  pairwise_alignments: {
    seq_a: string;
    seq_b: string;
    alignment: AlignmentMetrics;
  }[];
  scientific_note: string;
}

export interface NcbiPresetSample {
  id: string;
  label: string;
  accession: string;
  seq_start: number;
  seq_stop: number;
  strand: number;
  gene: string;
  organism: string;
}

export interface NcbiSampleResult {
  accession: string;
  header: string;
  sequence: string;
  length: number;
  seq_start: number;
  seq_stop: number;
  strand: number;
  source: string;
  retrieval_date: string;
}

export interface PredictedOrf {
  strand: string;
  frame: number;
  nt_start: number;
  nt_end: number;
  start_codon: string;
  has_stop_codon: boolean;
  protein_sequence: string;
  properties: {
    length_aa: number;
    molecular_weight_kda: number;
    gravy_hydropathy: number;
    aromaticity_pct: number;
    basic_residues_KRH: number;
    acidic_residues_DE: number;
  };
}

export interface OrfPredictResult {
  dna_length: number;
  genetic_code: string;
  orfs_found: number;
  orfs: PredictedOrf[];
  note: string;
}

export interface UniProtEntry {
  accession: string;
  uniprot_id: string;
  reviewed: boolean;
  review_status: string;
  protein_name: string;
  gene_names: string[];
  organism: string;
  taxon_id: number | null;
  length_aa: number;
  molecular_mass_kda: number;
  function: string;
  subcellular_location: string[];
  go_terms: string[];
  sequence: string;
  properties: PredictedOrf["properties"];
  uniprot_url: string;
}

export interface UniProtSearchResult {
  query: string;
  source: string;
  retrieval_date: string;
  count: number;
  entries: UniProtEntry[];
}
