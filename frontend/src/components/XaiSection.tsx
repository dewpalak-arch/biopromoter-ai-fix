"use client";

import React, { useState } from "react";
import { Sparkles, Loader2, XCircle, Info } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from "recharts";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";

export function XaiSection() {
  const {
    mlReport,
    activeSequenceText,
    setActiveSequenceText,
    predictionResult,
    xaiResult,
    setXaiResult,
  } = useBio();

  const [seqInput, setSeqInput] = useState(activeSequenceText || "");
  const [modelKey, setModelKey] = useState(predictionResult?.model_key || mlReport?.best_model_key || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExplain = async () => {
    const seq = (seqInput || activeSequenceText).trim();
    if (!seq) {
      setError("Please enter a DNA sequence (>= 57 bp) to explain.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const chosen = modelKey || mlReport?.best_model_key || undefined;
      const res = await api.mlExplain(seq, chosen);
      setXaiResult(res);
      setActiveSequenceText(seq);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Explainability computation failed.");
    } finally {
      setLoading(false);
    }
  };

  const combinedContribs = xaiResult
    ? [
        ...xaiResult.top_positive_features.slice(0, 7),
        ...xaiResult.top_negative_features.slice(0, 7),
      ].sort((a, b) => b.contribution - a.contribution)
    : [];

  const maxAbsHeat = xaiResult
    ? Math.max(1e-6, ...xaiResult.positional_heatmap.map((p) => p.abs_importance))
    : 1;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-400" />
            Explainable AI (XAI) Feature Attribution
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect model-specific feature attributions, influential k-mers, and per-position sequence heatmaps.
          </p>
        </div>

        <textarea
          value={seqInput}
          onChange={(e) => setSeqInput(e.target.value)}
          rows={3}
          placeholder="Paste DNA sequence (>= 57 bp)..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-violet-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Model to Explain:</span>
            <select
              value={modelKey || mlReport?.best_model_key || ""}
              onChange={(e) => setModelKey(e.target.value)}
              disabled={!mlReport || mlReport.status !== "trained"}
              className="rounded-lg bg-[#091020] border border-[#24365b] px-3 py-1.5 text-xs text-white"
            >
              {mlReport?.models.map((m) => (
                <option key={m.model_key} value={m.model_key}>
                  {m.model_name}
                </option>
              ))}
              {(!mlReport || mlReport.models.length === 0) && <option value="">Train models in ML Lab first</option>}
            </select>
          </div>

          <button
            onClick={handleExplain}
            disabled={loading || mlReport?.status !== "trained"}
            className="px-4 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? "Computing Attributions..." : "Generate XAI Explanation"}
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {xaiResult && (
        <div className="space-y-5">
          {/* Method & Disclaimer */}
          <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-violet-300">Method: {xaiResult.xai_method}</span>
              <span className="font-mono-dna text-slate-300">
                Prediction: <strong>{xaiResult.prediction.predicted_class}</strong> (Score:{" "}
                {xaiResult.prediction.decision_score.toFixed(4)})
              </span>
            </div>
            <p className="text-[11px] text-slate-300 flex items-start gap-1.5 pt-1 border-t border-[#1e2d4a]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-300" />
              <span>{xaiResult.scientific_explanation}</span>
            </p>
          </div>

          {/* 57-bp Sequence Position Heatmap */}
          <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                57-bp Nucleotide Position Attribution Heatmap (Window {xaiResult.prediction.evaluated_window.start}–
                {xaiResult.prediction.evaluated_window.end})
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-500/70 inline-block" /> Pro-Promoter (+)
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-red-500/70 inline-block" /> Anti-Promoter (-)
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 p-3 rounded-lg bg-[#091020] border border-[#1f2f52]">
              {xaiResult.positional_heatmap.map((cell) => {
                const intensity = Math.min(0.9, Math.max(0.12, cell.abs_importance / maxAbsHeat));
                const bg =
                  cell.contribution > 0
                    ? `rgba(52, 211, 153, ${intensity.toFixed(2)})`
                    : cell.contribution < 0
                    ? `rgba(248, 113, 113, ${intensity.toFixed(2)})`
                    : "rgba(30, 45, 74, 0.5)";
                return (
                  <div
                    key={cell.position}
                    title={`Pos ${cell.position} (${cell.base}): ${cell.contribution >= 0 ? "+" : ""}${cell.contribution}`}
                    style={{ backgroundColor: bg }}
                    className="w-7 h-9 rounded border border-white/10 flex flex-col items-center justify-center font-mono-dna"
                  >
                    <span className="text-xs font-bold text-white leading-none">{cell.base}</span>
                    <span className="text-[9px] text-slate-200/80 leading-none mt-1">{cell.position}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Feature Contribution Bar Chart & Top K-mers */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">
                Top Positive & Negative Feature Contributions
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={combinedContribs} layout="vertical" margin={{ left: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                    <YAxis dataKey="feature" type="category" stroke="#cbd5e1" fontSize={10} width={110} />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }} />
                    <ReferenceLine x={0} stroke="#475569" />
                    <Bar dataKey="contribution" radius={[0, 3, 3, 0]}>
                      {combinedContribs.map((entry, idx) => (
                        <Cell key={idx} fill={entry.contribution >= 0 ? "#34d399" : "#f87171"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">Influential k-mer Patterns</h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {xaiResult.top_kmer_features.map((k) => (
                  <div
                    key={k.feature}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded bg-[#0b1326] border border-[#1f2f52]"
                  >
                    <span className="font-mono-dna text-cyan-300 font-semibold">{k.feature}</span>
                    <span
                      className={`font-mono-dna font-semibold ${
                        k.contribution >= 0 ? "text-emerald-300" : "text-red-300"
                      }`}
                    >
                      {k.contribution >= 0 ? "+" : ""}
                      {k.contribution.toFixed(4)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
