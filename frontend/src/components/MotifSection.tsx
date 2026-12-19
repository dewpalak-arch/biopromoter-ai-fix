"use client";

import React, { useState } from "react";
import { ScanSearch, Loader2, AlertTriangle, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";

export function MotifSection() {
  const { activeSequenceText, setActiveSequenceText, motifResult, setMotifResult } = useBio();
  const [seqInput, setSeqInput] = useState(activeSequenceText || "");
  const [maxMismatches, setMaxMismatches] = useState(1);
  const [organism, setOrganism] = useState("Escherichia coli K-12");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async () => {
    const seq = (seqInput || activeSequenceText).trim();
    if (!seq) {
      setError("Please provide a DNA sequence to scan for promoter motifs.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.scanMotifs(seq, maxMismatches, organism);
      setMotifResult(res);
      setActiveSequenceText(seq);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Motif scan failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ScanSearch className="w-5 h-5 text-violet-400" />
            Promoter Motif Explorer
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Scan for -10 (TATAAT), -35 (TTGACA), extended -10 (TGnTATAAT), and AT-rich UP-element motifs with
            adjustable mismatch thresholds.
          </p>
        </div>

        <textarea
          value={seqInput}
          onChange={(e) => setSeqInput(e.target.value)}
          rows={4}
          placeholder="Paste DNA sequence..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-violet-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 text-slate-300">
              Max Mismatches:
              <select
                value={maxMismatches}
                onChange={(e) => setMaxMismatches(Number(e.target.value))}
                className="rounded bg-[#091020] border border-[#24365b] px-2.5 py-1.5 text-white font-mono-dna"
              >
                <option value={0}>0 (Exact consensus)</option>
                <option value={1}>1 mismatch</option>
                <option value={2}>2 mismatches</option>
                <option value={3}>3 mismatches</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-slate-300">
              Organism Context:
              <select
                value={organism}
                onChange={(e) => setOrganism(e.target.value)}
                className="rounded bg-[#091020] border border-[#24365b] px-2.5 py-1.5 text-white"
              >
                <option>Escherichia coli K-12</option>
                <option>Bacillus subtilis</option>
                <option>Salmonella enterica</option>
                <option>Pseudomonas aeruginosa</option>
                <option>Staphylococcus aureus</option>
                <option>Lactobacillus plantarum</option>
              </select>
            </label>
          </div>

          <button
            onClick={handleScan}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
            {loading ? "Scanning..." : "Scan Promoter Motifs"}
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {motifResult && (
        <div className="space-y-5">
          {/* Disclaimer & Organism Context */}
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-200 space-y-1.5">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Biological Context & Scientific Caveat ({motifResult.organism_context})
            </div>
            <p>{motifResult.organism_note}</p>
            <p className="text-amber-100/90">{motifResult.disclaimer}</p>
          </div>

          {/* Spacer Pairs (-35 to -10) */}
          {motifResult.spacer_pairs.length > 0 && (
            <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Candidate -35 / -10 Spacer Pairs ({motifResult.spacer_pairs.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {motifResult.spacer_pairs.map((sp, i) => (
                  <div key={i} className="rounded-lg bg-[#0b1326] border border-[#24365b] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-dna text-cyan-300">
                        -35: {sp.box35_seq} (@{sp.box35_start})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          sp.is_optimal_spacer
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        Spacer: {sp.spacer_length} bp {sp.is_optimal_spacer ? "(Optimal 15-19 bp)" : ""}
                      </span>
                      <span className="font-mono-dna text-teal-300">
                        -10: {sp.box10_seq} (@{sp.box10_start})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Motif Hits Table */}
          <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Detected Consensus Motif Matches ({motifResult.hits.length})
            </h3>
            {motifResult.hits.length === 0 ? (
              <p className="text-xs text-slate-400">
                No motif matches found at max_mismatches={motifResult.max_mismatches}. Try increasing mismatch threshold.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[#1f2f52] text-slate-400">
                      <th className="py-2 pr-3">Motif</th>
                      <th className="py-2 px-3">Position</th>
                      <th className="py-2 px-3">Consensus</th>
                      <th className="py-2 px-3">Observed</th>
                      <th className="py-2 px-3">Mismatches</th>
                      <th className="py-2 px-3">Identity</th>
                      <th className="py-2 pl-3">Biological Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#182542]">
                    {motifResult.hits.map((h, i) => (
                      <tr key={i} className="hover:bg-[#14203b]">
                        <td className="py-2 pr-3 font-medium text-white">{h.motif_name}</td>
                        <td className="py-2 px-3 font-mono-dna text-cyan-300">
                          {h.start}–{h.end}
                        </td>
                        <td className="py-2 px-3 font-mono-dna text-slate-300">{h.consensus}</td>
                        <td className="py-2 px-3 font-mono-dna font-bold text-teal-300">{h.matched_sequence}</td>
                        <td className="py-2 px-3 font-mono-dna text-amber-300">{h.mismatches}</td>
                        <td className="py-2 px-3 font-mono-dna text-emerald-300">{h.identity_percent}%</td>
                        <td className="py-2 pl-3 text-slate-400 max-w-md">{h.biological_role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
