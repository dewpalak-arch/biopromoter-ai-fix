"use client";

import React, { useState, useEffect } from "react";
import {
  BrainCircuit,
  Play,
  Loader2,
  Award,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Sparkles,
  Database,
  Upload,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
} from "recharts";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";

const MODEL_COLORS: Record<string, string> = {
  logistic_regression: "#34d399",
  svm: "#38bdf8",
  random_forest: "#a78bfa",
  xgboost: "#f59e0b",
};

export function PredictionLabSection() {
  const {
    mlReport,
    setMlReport,
    activeSequenceText,
    setActiveSequenceText,
    predictionResult,
    setPredictionResult,
    recordPrediction,
    setActiveSection,
    setXaiResult,
  } = useBio();

  const [training, setTraining] = useState(false);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [datasetKey, setDatasetKey] = useState<string>("uci_ecoli");
  const [datasets, setDatasets] = useState<import("@/types/bio").TrainingDatasetOption[]>([
    { key: "uci_ecoli", label: "Escherichia coli (UCI Benchmark, 57 bp)", organism: "Escherichia coli", source: "UCI ML Repository" },
    { key: "regulondb_ecoli", label: "Escherichia coli K-12 (RegulonDB / CNNPromoterData, 81 bp)", organism: "Escherichia coli K-12", source: "RegulonDB" },
    { key: "bsubtilis_dbtbs", label: "Bacillus subtilis (DBTBS / CNNPromoterData, 81 bp)", organism: "Bacillus subtilis", source: "DBTBS" },
    { key: "salmonella_typhimurium", label: "Salmonella enterica Typhimurium SL1344 (TIMER, 81 bp)", organism: "Salmonella enterica serovar Typhimurium", source: "TIMER" },
    { key: "bacillus_amyloliquefaciens", label: "Bacillus amyloliquefaciens (TIMER, 81 bp)", organism: "Bacillus amyloliquefaciens", source: "TIMER" },
    { key: "custom", label: "Custom Organism (Upload Positive & Negative FASTA)", organism: "Custom Bacterial Organism", source: "User Upload" },
  ]);
  const [customOrganismName, setCustomOrganismName] = useState<string>("");
  const [customPosFasta, setCustomPosFasta] = useState<string>("");
  const [customNegFasta, setCustomNegFasta] = useState<string>("");
  const [selectedModelKey, setSelectedModelKey] = useState<string>("");
  const [seqInput, setSeqInput] = useState<string>(activeSequenceText || "");
  const [predicting, setPredicting] = useState(false);
  const [predError, setPredError] = useState<string | null>(null);
  const [samples, setSamples] = useState<{ name: string; label: number; sequence: string }[]>([]);

  useEffect(() => {
    api.mlDatasets().then((res) => {
      if (res.datasets?.length) setDatasets(res.datasets);
    }).catch(() => {});
  }, []);

  const handleTrain = async () => {
    setTraining(true);
    setTrainError(null);
    try {
      const report = await api.mlTrain({
        dataset_key: datasetKey,
        force_download: false,
        n_splits: 5,
        n_repeats: 2,
        max_samples_per_class: 250,
        custom_pos_fasta: datasetKey === "custom" ? customPosFasta : undefined,
        custom_neg_fasta: datasetKey === "custom" ? customNegFasta : undefined,
        custom_organism_name: datasetKey === "custom" ? customOrganismName : undefined,
      });
      setMlReport(report);
      if (report.best_model_key) {
        setSelectedModelKey(report.best_model_key);
      }
      const sRes = await api.mlSamples();
      setSamples(sRes.samples || []);
    } catch (err: unknown) {
      setTrainError(err instanceof Error ? err.message : "Training failed.");
    } finally {
      setTraining(false);
    }
  };

  const handlePredict = async () => {
    const seq = (seqInput || activeSequenceText).trim();
    if (!seq) {
      setPredError("Please enter a DNA sequence (>= 57 bp) to run prediction.");
      return;
    }
    setPredicting(true);
    setPredError(null);
    try {
      const modelToUse = selectedModelKey || mlReport?.best_model_key || undefined;
      const res = await api.mlPredict(seq, modelToUse);
      setPredictionResult(res);
      setActiveSequenceText(seq);
      setXaiResult(null); // reset stale XAI for previous prediction
      recordPrediction(res.predicted_class);
    } catch (err: unknown) {
      setPredError(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setPredicting(false);
    }
  };

  const activeEvalModel =
    mlReport?.models.find((m) => m.model_key === (selectedModelKey || mlReport.best_model_key)) ||
    mlReport?.models[0];

  const comparisonChartData =
    mlReport?.models.map((m) => ({
      name: m.model_name.replace(" (SciPy L-BFGS-B)", "").replace(" (RBF Kernel)", "").replace(" (XGBoost RF)", " (RF)"),
      Accuracy: Number((m.accuracy * 100).toFixed(1)),
      F1: Number((m.f1_score * 100).toFixed(1)),
      MCC: Number((m.mcc * 100).toFixed(1)),
      "ROC-AUC": Number((m.roc_auc * 100).toFixed(1)),
    })) || [];

  return (
    <div className="space-y-6">
      {/* Header & Training Control */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-cyan-400" />
              AI Promoter Prediction Lab
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a reference bacterial species dataset (or upload your own) to train, cross-validate, and classify.
            </p>
          </div>
          <button
            onClick={handleTrain}
            disabled={training}
            className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center gap-2 shrink-0 transition-colors"
          >
            {training ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {training
              ? "Loading Dataset & Training..."
              : mlReport?.status === "trained"
              ? "Train Selected Organism Models"
              : "Load Dataset & Train Models"}
          </button>
        </div>

        {/* Organism / Training Dataset Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">
              Select Training Organism / Reference Dataset
            </label>
            <select
              value={datasetKey}
              onChange={(e) => setDatasetKey(e.target.value)}
              className="w-full rounded-lg bg-[#091020] border border-[#24365b] px-3 py-2 text-xs text-white"
            >
              {datasets.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-lg bg-[#091020] border border-[#1f2f52] px-3 py-2 text-[11px] text-slate-400 flex items-center">
            <span>
              <strong className="text-slate-200">Source:</strong>{" "}
              {datasets.find((d) => d.key === datasetKey)?.source}
            </span>
          </div>
        </div>

        {datasetKey === "custom" && (
          <div className="rounded-lg bg-[#091020] border border-[#24365b] p-4 space-y-3">
            <input
              type="text"
              value={customOrganismName}
              onChange={(e) => setCustomOrganismName(e.target.value)}
              placeholder="Organism name (e.g., Pseudomonas aeruginosa PAO1)"
              className="w-full rounded bg-[#10192e] border border-[#24365b] px-3 py-1.5 text-xs text-white"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-emerald-300">
                  <span>Positive Promoters (FASTA)</span>
                  <label className="cursor-pointer flex items-center gap-1 hover:underline">
                    <Upload className="w-3 h-3" /> Upload
                    <input
                      type="file"
                      accept=".fa,.fasta,.txt"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setCustomPosFasta(await f.text());
                      }}
                    />
                  </label>
                </div>
                <textarea
                  value={customPosFasta}
                  onChange={(e) => setCustomPosFasta(e.target.value)}
                  rows={3}
                  placeholder=">prom_1&#10;ATGC..."
                  className="w-full rounded bg-[#10192e] border border-[#24365b] p-2 text-[11px] font-mono-dna text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-red-300">
                  <span>Negative Non-Promoters (FASTA)</span>
                  <label className="cursor-pointer flex items-center gap-1 hover:underline">
                    <Upload className="w-3 h-3" /> Upload
                    <input
                      type="file"
                      accept=".fa,.fasta,.txt"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setCustomNegFasta(await f.text());
                      }}
                    />
                  </label>
                </div>
                <textarea
                  value={customNegFasta}
                  onChange={(e) => setCustomNegFasta(e.target.value)}
                  rows={3}
                  placeholder=">nonprom_1&#10;ATGC..."
                  className="w-full rounded bg-[#10192e] border border-[#24365b] p-2 text-[11px] font-mono-dna text-slate-100"
                />
              </div>
            </div>
          </div>
        )}

        {trainError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{trainError}</span>
          </div>
        )}

        {/* Dataset Verification & Leakage Audit */}
        {mlReport?.dataset && (
          <div className="rounded-lg bg-[#091020] border border-[#1f2f52] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Database className="w-4 h-4" />
                {mlReport.dataset.dataset_name} ({mlReport.dataset.organism})
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Verified: {mlReport.dataset.total_records} sequences ({mlReport.dataset.promoter_count} + /{" "}
                {mlReport.dataset.non_promoter_count} -)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
              <div>
                <span className="text-slate-400">Sequence Length:</span>{" "}
                <span className="font-mono-dna text-white">{mlReport.dataset.sequence_lengths.join(", ")} bp</span>
              </div>
              <div>
                <span className="text-slate-400">Features Extracted:</span>{" "}
                <span className="font-mono-dna text-white">{mlReport.dataset.feature_count}</span>
              </div>
              <div>
                <span className="text-slate-400">Exact Duplicates:</span>{" "}
                <span className="font-mono-dna text-white">{mlReport.dataset.exact_duplicates}</span>
              </div>
              <div>
                <span className="text-slate-400">Max Pairwise Identity:</span>{" "}
                <span className="font-mono-dna text-white">{mlReport.dataset.max_pairwise_identity_pct}%</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-[#182644]">
              <strong>Data Leakage Audit:</strong> {mlReport.dataset.leakage_note}
            </p>
          </div>
        )}
      </div>

      {/* Model Comparison & Evaluation */}
      {mlReport?.status === "trained" && mlReport.models.length > 0 && (
        <div className="space-y-5">
          {/* Comparison Table */}
          <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Cross-Validated Model Comparison</h3>
                <p className="text-xs text-slate-400">
                  {mlReport.cv_config || "5-fold Stratified CV & Repeated Stratified CV"} — Ranked by MCC
                </p>
              </div>
              {mlReport.best_model_name && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                  <Award className="w-4 h-4" />
                  Best Performing: {mlReport.best_model_name}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#1f2f52] text-slate-400">
                    <th className="py-2.5 pr-4">Algorithm</th>
                    <th className="py-2.5 px-3">Accuracy</th>
                    <th className="py-2.5 px-3">Precision</th>
                    <th className="py-2.5 px-3">Recall</th>
                    <th className="py-2.5 px-3">F1-Score</th>
                    <th className="py-2.5 px-3">MCC</th>
                    <th className="py-2.5 px-3">ROC-AUC</th>
                    <th className="py-2.5 pl-3">Repeated CV Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#182542]">
                  {mlReport.models.map((m) => {
                    const isBest = m.model_key === mlReport.best_model_key;
                    return (
                      <tr
                        key={m.model_key}
                        onClick={() => setSelectedModelKey(m.model_key)}
                        className={`cursor-pointer transition-colors ${
                          (selectedModelKey || mlReport.best_model_key) === m.model_key
                            ? "bg-teal-500/10"
                            : "hover:bg-[#14203b]"
                        }`}
                      >
                        <td className="py-2.5 pr-4 font-medium text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: MODEL_COLORS[m.model_key] || "#38bdf8" }}
                          />
                          {m.model_name}
                          {isBest && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                              BEST
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono-dna text-slate-200">{(m.accuracy * 100).toFixed(1)}%</td>
                        <td className="py-2.5 px-3 font-mono-dna text-slate-200">{(m.precision * 100).toFixed(1)}%</td>
                        <td className="py-2.5 px-3 font-mono-dna text-slate-200">{(m.recall * 100).toFixed(1)}%</td>
                        <td className="py-2.5 px-3 font-mono-dna text-slate-200">{m.f1_score.toFixed(3)}</td>
                        <td className="py-2.5 px-3 font-mono-dna font-semibold text-teal-300">{m.mcc.toFixed(3)}</td>
                        <td className="py-2.5 px-3 font-mono-dna text-cyan-300">{m.roc_auc.toFixed(3)}</td>
                        <td className="py-2.5 pl-3 font-mono-dna text-slate-300">
                          {(m.repeated_cv_accuracy_mean * 100).toFixed(1)}% ±{" "}
                          {(m.repeated_cv_accuracy_std * 100).toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Evaluation Charts: Bar Comparison, ROC Curve, Confusion Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">Metric Comparison (%)</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="Accuracy" fill="#34d399" />
                    <Bar dataKey="MCC" fill="#38bdf8" />
                    <Bar dataKey="ROC-AUC" fill="#a78bfa" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-1">
                ROC Curve ({activeEvalModel?.model_name})
              </h3>
              <p className="text-[11px] text-slate-400 mb-2">
                Out-of-fold AUC = {activeEvalModel?.roc_auc.toFixed(3)}
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={activeEvalModel?.roc_curve || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                    <XAxis dataKey="fpr" type="number" domain={[0, 1]} stroke="#94a3b8" fontSize={11} />
                    <YAxis dataKey="tpr" type="number" domain={[0, 1]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }} />
                    <Line type="monotone" dataKey="tpr" stroke="#34d399" strokeWidth={2} dot={false} name="TPR" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Confusion Matrix ({activeEvalModel?.model_name})
              </h3>
              <p className="text-[11px] text-slate-400">Click any row in the table above to inspect its matrix.</p>
              {activeEvalModel?.confusion_matrix && (
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 text-center">
                    <div className="text-[11px] text-slate-400">True Negative</div>
                    <div className="text-2xl font-bold font-mono-dna text-emerald-300">
                      {activeEvalModel.confusion_matrix[0][0]}
                    </div>
                  </div>
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-center">
                    <div className="text-[11px] text-slate-400">False Positive</div>
                    <div className="text-2xl font-bold font-mono-dna text-amber-300">
                      {activeEvalModel.confusion_matrix[0][1]}
                    </div>
                  </div>
                  <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-center">
                    <div className="text-[11px] text-slate-400">False Negative</div>
                    <div className="text-2xl font-bold font-mono-dna text-red-300">
                      {activeEvalModel.confusion_matrix[1][0]}
                    </div>
                  </div>
                  <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/30 p-3 text-center">
                    <div className="text-[11px] text-slate-400">True Positive</div>
                    <div className="text-2xl font-bold font-mono-dna text-cyan-300">
                      {activeEvalModel.confusion_matrix[1][1]}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Prediction Interface */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">Run Promoter Classification</h3>
            <p className="text-xs text-slate-400">
              Requires at least {mlReport?.dataset?.sequence_lengths?.[0] ?? 57} bp of strict A/T/G/C DNA. Longer
              sequences are scanned with a sliding window.
            </p>
          </div>
          {samples.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {samples.slice(0, 3).map((s) => (
                <button
                  key={s.name}
                  onClick={() => setSeqInput(s.sequence)}
                  className="px-2.5 py-1 rounded bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-[11px] text-slate-300"
                >
                  Sample {s.label === 1 ? "+" : "-"}: {s.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <textarea
          value={seqInput}
          onChange={(e) => setSeqInput(e.target.value)}
          rows={3}
          placeholder="Paste DNA sequence (>= 57 bp) or FASTA..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-cyan-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Selected Model:</span>
            <select
              value={selectedModelKey || mlReport?.best_model_key || ""}
              onChange={(e) => setSelectedModelKey(e.target.value)}
              disabled={!mlReport || mlReport.status !== "trained"}
              className="rounded-lg bg-[#091020] border border-[#24365b] px-3 py-1.5 text-xs text-white"
            >
              {mlReport?.models.map((m) => (
                <option key={m.model_key} value={m.model_key}>
                  {m.model_name}
                </option>
              ))}
              {(!mlReport || mlReport.models.length === 0) && <option value="">Train models first</option>}
            </select>
          </div>

          <button
            onClick={handlePredict}
            disabled={predicting || mlReport?.status !== "trained"}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center gap-2"
          >
            {predicting ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
            {predicting ? "Classifying..." : "Predict Promoter Class"}
          </button>
        </div>

        {predError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{predError}</span>
          </div>
        )}

        {predictionResult && (
          <div className="rounded-xl bg-[#0b1326] border border-[#24365b] p-5 space-y-4 mt-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                {predictionResult.predicted_class === "Promoter" ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-8 h-8 text-red-400 shrink-0" />
                )}
                <div>
                  <div className="text-xs text-slate-400">Computational Classification</div>
                  <div
                    className={`text-xl font-bold ${
                      predictionResult.predicted_class === "Promoter" ? "text-emerald-300" : "text-red-300"
                    }`}
                  >
                    {predictionResult.predicted_class}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-xs text-slate-400">Decision Score</div>
                  <div className="text-xl font-bold font-mono-dna text-cyan-300">
                    {predictionResult.decision_score.toFixed(4)}
                  </div>
                </div>
                <button
                  onClick={() => setActiveSection("xai")}
                  className="px-3.5 py-2 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Explain with XAI
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#1b2949]">
              <div>
                <span className="text-slate-400">Model:</span>{" "}
                <span className="text-white font-medium">{predictionResult.model_name}</span>
              </div>
              <div>
                <span className="text-slate-400">Best 57-bp Window:</span>{" "}
                <span className="font-mono-dna text-white">
                  {predictionResult.evaluated_window.start}–{predictionResult.evaluated_window.end} bp
                </span>
              </div>
              <div>
                <span className="text-slate-400">-10 Box Similarity:</span>{" "}
                <span className="font-mono-dna text-teal-300">
                  {(predictionResult.evaluated_window.box10_similarity * 100).toFixed(0)}%
                </span>
              </div>
              <div>
                <span className="text-slate-400">-35 Box Similarity:</span>{" "}
                <span className="font-mono-dna text-cyan-300">
                  {(predictionResult.evaluated_window.box35_similarity * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 text-[11px] text-amber-200/90 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                Interpretation & Model Limitations
              </div>
              <p>{predictionResult.score_note}</p>
              {predictionResult.limitations.map((lim, i) => (
                <p key={i}>• {lim}</p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
