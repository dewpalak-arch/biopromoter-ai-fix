"use client";

import React, { useState } from "react";
import { GitCompareArrows, Upload, Loader2, XCircle, Download, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";

const SAMPLE_MULTI_FASTA = `>E_coli_lac_promoter
GCGCCCAATACGCAAACCGCCTCTCCCCGCGCGTTGGCCGATTCATTAATGCAGCTGGCACGACAGGTTTCCCGACTGGAAAGCGGGCAGTGAGCGCAACGCAATTAATGTGAGTTAGCTCACTCATTAGGCACCCCAGGCTTTACACTTTATGCTTCCGGCTCGTATGTTGTGTGGAATTGTGAGCGGATAACAATTTCACACAGGAAACAGCT
>Synthetic_AT_rich_promoter_like
TTTTGTTGACATTTTGATTGGTTGGGTATAATATTGGTTACGTCAATTGACAATTCCGGCTCGTATAATGTGTGGAATTGTGAGCGGATAACAATTTCACACAGGAAACAGCT
>High_GC_Pseudomonas_like
CGCGCGGCGGCGCTGATCGCGCTGGCCGCCGACGGCGTGCCGCTGATCGTGCGCGACGGCGGCGTGCTGACCGGCGAGCTGACCGTCGACGGCGTGCCGCTGATCGTGCGC`;

export function GenomicsSection() {
  const { genomicsResult, setGenomicsResult } = useBio();
  const [rawFasta, setRawFasta] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPairIdx, setSelectedPairIdx] = useState(0);

  const handleCompare = async (textOverride?: string) => {
    const text = (textOverride ?? rawFasta).trim();
    if (!text) {
      setError("Please paste or upload at least 2 FASTA sequences.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.comparativeGenomics(text);
      setGenomicsResult(res);
      setSelectedPairIdx(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Comparative genomics analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const contents = await Promise.all(Array.from(files).map((f) => f.text()));
    const combined = contents.join("\n");
    setRawFasta(combined);
    await handleCompare(combined);
    e.target.value = "";
  };

  const exportCsv = () => {
    if (!genomicsResult) return;
    const header = ["Sequence_ID", "Length_bp", "GC_pct", "AT_pct", "Total_Motifs", "-10_Hits", "-35_Hits"];
    const rows = genomicsResult.analyses.map((a, idx) => {
      const m = genomicsResult.motif_summaries[idx];
      return [a.id, a.length, a.gc_percent, a.at_percent, m.total_motif_hits, m.box10_hits, m.box35_hits].join(",");
    });
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "biopromoter_comparative_genomics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const gcChartData =
    genomicsResult?.analyses.map((a) => ({
      id: a.id,
      "GC %": a.gc_percent,
      "AT %": a.at_percent,
    })) || [];

  const selectedPair = genomicsResult?.pairwise_alignments[selectedPairIdx];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <GitCompareArrows className="w-5 h-5 text-cyan-400" />
              Comparative Genomics Module
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare multiple bacterial sequences: pairwise local alignment identity matrix, GC content, and motif distribution.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setRawFasta(SAMPLE_MULTI_FASTA)}
              className="px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-xs text-cyan-300"
            >
              Load Sample Multi-FASTA
            </button>
            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-xs text-slate-200 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-teal-400" />
              Upload Multi-FASTA
              <input type="file" accept=".fasta,.fa,.fna,.txt" multiple onChange={handleUpload} className="hidden" />
            </label>
          </div>
        </div>

        <textarea
          value={rawFasta}
          onChange={(e) => setRawFasta(e.target.value)}
          rows={5}
          placeholder=">Org_A&#10;ATGC...&#10;>Org_B&#10;ATGC..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-cyan-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
        />

        <div className="flex justify-end">
          <button
            onClick={() => handleCompare()}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompareArrows className="w-4 h-4" />}
            {loading ? "Comparing..." : "Run Comparative Analysis"}
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {genomicsResult && (
        <div className="space-y-5">
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{genomicsResult.scientific_note}</span>
            </div>
            <button
              onClick={exportCsv}
              className="px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-xs text-white flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" />
              Export CSV
            </button>
          </div>

          {/* Identity Matrix & GC Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-white mb-3">Pairwise Local Alignment Identity Matrix (%)</h3>
              <table className="w-full text-xs font-mono-dna text-center">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-slate-400">Sequence</th>
                    {genomicsResult.sequence_ids.map((id) => (
                      <th key={id} className="p-2 text-cyan-300 truncate max-w-[100px]">
                        {id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {genomicsResult.identity_matrix.map((row, i) => (
                    <tr key={i} className="border-t border-[#1e2d4a]">
                      <td className="p-2 text-left font-semibold text-white truncate max-w-[120px]">
                        {genomicsResult.sequence_ids[i]}
                      </td>
                      {row.map((val, j) => (
                        <td
                          key={j}
                          className="p-2"
                          style={{
                            backgroundColor:
                              i === j
                                ? "rgba(20, 184, 166, 0.25)"
                                : `rgba(56, 189, 248, ${(val / 100) * 0.35})`,
                          }}
                        >
                          {val.toFixed(1)}%
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">GC vs AT Content Comparison</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gcChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                    <XAxis dataKey="id" stroke="#94a3b8" fontSize={10} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} unit="%" />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="GC %" fill="#38bdf8" />
                    <Bar dataKey="AT %" fill="#34d399" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Motif Distribution Table & Pairwise Alignment Viewer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">Motif Distribution Summary</h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#1f2f52] text-slate-400">
                    <th className="py-2">Sequence</th>
                    <th className="py-2">Total Hits</th>
                    <th className="py-2">-10 Box</th>
                    <th className="py-2">-35 Box</th>
                    <th className="py-2">Spacer Pairs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#182542]">
                  {genomicsResult.motif_summaries.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 font-mono-dna text-white">{m.id}</td>
                      <td className="py-2 font-mono-dna text-teal-300">{m.total_motif_hits}</td>
                      <td className="py-2 font-mono-dna text-emerald-300">{m.box10_hits}</td>
                      <td className="py-2 font-mono-dna text-cyan-300">{m.box35_hits}</td>
                      <td className="py-2 font-mono-dna text-violet-300">{m.spacer_pairs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedPair && (
              <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">Pairwise Local Alignment</h3>
                  <select
                    value={selectedPairIdx}
                    onChange={(e) => setSelectedPairIdx(Number(e.target.value))}
                    className="rounded bg-[#091020] border border-[#24365b] px-2.5 py-1 text-xs text-white"
                  >
                    {genomicsResult.pairwise_alignments.map((p, idx) => (
                      <option key={idx} value={idx}>
                        {p.seq_a} vs {p.seq_b} ({p.alignment.identity_percent}%)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-xs text-slate-400">
                  Identity: <strong className="text-emerald-300">{selectedPair.alignment.identity_percent}%</strong> •
                  Matches: {selectedPair.alignment.matches} • Mismatches: {selectedPair.alignment.mismatches} • Score:{" "}
                  {selectedPair.alignment.score}
                </div>
                <div className="rounded-lg bg-[#091020] border border-[#1f2f52] p-3 overflow-x-auto font-mono-dna text-[11px] whitespace-pre">
                  <div className="text-cyan-300">A: {selectedPair.alignment.query_aligned}</div>
                  <div className="text-slate-400">   {selectedPair.alignment.match_line}</div>
                  <div className="text-emerald-300">B: {selectedPair.alignment.subject_aligned}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
