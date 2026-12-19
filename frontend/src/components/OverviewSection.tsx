"use client";

import React from "react";
import {
  Dna,
  BrainCircuit,
  Globe2,
  ScanSearch,
  Sparkles,
  FileText,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Microscope,
} from "lucide-react";
import { SectionId, useBio } from "@/context/BioContext";

const WORKFLOW_STEPS: { label: string; sub: string; target: SectionId; icon: React.ComponentType<{ className?: string }> }[] = [
  { label: "DNA Input", sub: "Raw / FASTA", target: "analyser", icon: Dna },
  { label: "Sequence Processing", sub: "IUPAC & QC", target: "analyser", icon: FlaskConical },
  { label: "Feature Extraction", sub: "k-mers & One-Hot", target: "prediction", icon: Microscope },
  { label: "ML Prediction", sub: "LR / SVM / RF / XGB", target: "prediction", icon: BrainCircuit },
  { label: "Biological Interpretation", sub: "Motifs & XAI", target: "xai", icon: Sparkles },
  { label: "Reference Comparison", sub: "NCBI RefSeq", target: "reference", icon: Globe2 },
  { label: "Research Report", sub: "PDF / CSV / JSON", target: "report", icon: FileText },
];

const RESEARCH_QUESTIONS = [
  "Can machine learning distinguish promoter and non-promoter DNA sequences?",
  "Which nucleotide patterns contribute most to promoter identification?",
  "Which promoter-associated motifs are present in the submitted DNA sequence?",
  "How similar is the submitted sequence to known reference sequences?",
  "Does the prediction remain reliable when analysing sequences from organisms other than the training organism?",
  "Which biological features influence the model's predictions?",
];

export function OverviewSection() {
  const {
    setActiveSection,
    totalSequencesAnalysed,
    totalPromoterPredictions,
    totalNonPromoterPredictions,
    mlReport,
  } = useBio();

  const bestModel =
    mlReport?.status === "trained" && mlReport.best_model_key
      ? mlReport.models.find((m) => m.model_key === mlReport.best_model_key)
      : undefined;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-teal-500/10 border border-teal-500/25 text-teal-300 text-xs font-medium">
              M.Sc. Industrial Biotechnology Research Platform
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              BioPromoter AI: Decoding Bacterial Promoters Through Artificial Intelligence
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              An integrated bioinformatics and explainable machine-learning workbench designed to investigate bacterial
              promoter sequence architecture, evaluate supervised classifiers on the UCI <em>E. coli</em> benchmark,
              scan regulatory consensus motifs, and perform local sequence alignments against reference genomes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => setActiveSection("analyser")}
              className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#07101f] font-semibold text-sm transition-colors flex items-center gap-2"
            >
              <Dna className="w-4 h-4" />
              Analyse Sequence
            </button>
            <button
              onClick={() => setActiveSection("prediction")}
              className="px-4 py-2.5 rounded-lg bg-[#16223b] hover:bg-[#1c2b4a] border border-[#2a3e68] text-slate-200 font-medium text-sm transition-colors flex items-center gap-2"
            >
              <BrainCircuit className="w-4 h-4 text-cyan-400" />
              Open ML Lab
            </button>
          </div>
        </div>
      </div>

      {/* Live Session Metrics (Zero fabricated counts) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Sequences Analysed (Session)"
          value={totalSequencesAnalysed === 0 ? "0" : String(totalSequencesAnalysed)}
          sub={totalSequencesAnalysed === 0 ? "No sequences analysed yet" : "Validated & profiled"}
          accent="text-cyan-300"
        />
        <StatCard
          label="Promoter Predictions"
          value={totalPromoterPredictions === 0 ? "0" : String(totalPromoterPredictions)}
          sub={totalPromoterPredictions === 0 ? "Run ML Lab to classify" : "Computational predictions"}
          accent="text-emerald-400"
        />
        <StatCard
          label="Non-Promoter Predictions"
          value={totalNonPromoterPredictions === 0 ? "0" : String(totalNonPromoterPredictions)}
          sub={totalNonPromoterPredictions === 0 ? "Run ML Lab to classify" : "Computational predictions"}
          accent="text-violet-300"
        />
        <StatCard
          label="Reference Organisms"
          value="6 + Custom"
          sub="NCBI RefSeq & custom FASTA"
          accent="text-teal-300"
        />
      </div>

      {/* Workflow Visualisation */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            End-to-End Research Pipeline
          </h3>
          <span className="text-xs text-slate-400">Click any stage to open module</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {WORKFLOW_STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <React.Fragment key={step.label}>
                <button
                  onClick={() => setActiveSection(step.target)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#14203b] hover:bg-[#1a2a4d] border border-[#24365b] transition-colors text-left"
                >
                  <Icon className="w-4 h-4 text-teal-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{step.label}</div>
                    <div className="text-[11px] text-slate-400">{step.sub}</div>
                  </div>
                </button>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-slate-500 hidden sm:block shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Model Performance Indicators (Actual Evaluation Only) */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">Model Performance Indicators</h3>
            <p className="text-xs text-slate-400">
              Populated exclusively from actual Stratified Cross-Validation on the UCI <em>E. coli</em> dataset.
            </p>
          </div>
          {mlReport?.status === "trained" && bestModel && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Best Model: {bestModel.model_name}
            </span>
          )}
        </div>

        {mlReport?.status === "trained" && bestModel ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <MetricBox label="Accuracy" value={(bestModel.accuracy * 100).toFixed(1) + "%"} />
            <MetricBox label="Precision" value={(bestModel.precision * 100).toFixed(1) + "%"} />
            <MetricBox label="Recall" value={(bestModel.recall * 100).toFixed(1) + "%"} />
            <MetricBox label="F1-Score" value={bestModel.f1_score.toFixed(3)} />
            <MetricBox label="MCC" value={bestModel.mcc.toFixed(3)} />
            <MetricBox label="ROC-AUC" value={bestModel.roc_auc.toFixed(3)} />
          </div>
        ) : (
          <div className="rounded-lg bg-[#0b1326] border border-dashed border-[#273a61] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-slate-200">
                  No ML Evaluation Performed Yet
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  To uphold scientific integrity, BioPromoter AI does not display placeholder or fabricated accuracy
                  metrics. Train and cross-validate the classifiers in the AI Prediction Lab to view real metrics.
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveSection("prediction")}
              className="px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold shrink-0"
            >
              Train & Evaluate Models
            </button>
          </div>
        )}
      </div>

      {/* Biology + Research Questions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <ScanSearch className="w-4 h-4 text-teal-400" />
            Bacterial Promoter Biology & AI Methodology
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Bacterial promoters are cis-regulatory DNA regions located immediately upstream of transcription start sites
            (TSS) that recruit RNA polymerase holoenzyme via sigma ($\sigma$) factors. In <em>E. coli</em> $\sigma^{70}$
            promoters, two canonical consensus elements are the <strong>-35 box</strong> (<code>TTGACA</code>) and the{" "}
            <strong>-10 Pribnow box</strong> (<code>TATAAT</code>), typically separated by a 15–19 bp spacer.
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            BioPromoter AI combines positional one-hot nucleotide encoding, mono-/di-/trinucleotide composition, and
            motif-derived features across Logistic Regression, Support Vector Machine, Random Forest, and XGBoost models.
            All predictions are explicitly separated from experimentally validated biological annotations.
          </p>
        </div>

        <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
          <h3 className="text-base font-semibold text-white">Core Research Questions</h3>
          <ol className="space-y-2">
            {RESEARCH_QUESTIONS.map((q, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs text-slate-300">
                <span className="w-5 h-5 rounded bg-[#16223b] border border-[#273a61] text-teal-300 font-mono-dna text-[11px] flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{q}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4">
      <div className="text-xs text-slate-400 font-medium">{label}</div>
      <div className={`text-2xl font-bold mt-1 font-mono-dna ${accent}`}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-1">{sub}</div>
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#0b1326] border border-[#1f2f52] p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-lg font-bold text-white font-mono-dna mt-0.5">{value}</div>
    </div>
  );
}
