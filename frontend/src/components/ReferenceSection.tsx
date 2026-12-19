"use client";

import React, { useState } from "react";
import {
  Globe2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Upload,
  Info,
} from "lucide-react";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";

const ORGANISMS = [
  "Escherichia coli K-12",
  "Bacillus subtilis",
  "Salmonella enterica",
  "Pseudomonas aeruginosa",
  "Staphylococcus aureus",
  "Lactobacillus plantarum",
  "Custom organism",
];

export function ReferenceSection() {
  const { activeSequenceText, setActiveSequenceText, referenceResult, setReferenceResult } = useBio();
  const [seqInput, setSeqInput] = useState(activeSequenceText || "");
  const [organism, setOrganism] = useState("Escherichia coli K-12");
  const [customFasta, setCustomFasta] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCompare = async () => {
    const q = (seqInput || activeSequenceText).trim();
    if (!q) {
      setError("Please enter a query DNA sequence to compare.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.compareReference(q, organism, organism === "Custom organism" ? customFasta : undefined);
      setReferenceResult(res);
      setActiveSequenceText(q);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Reference comparison failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCustomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCustomFasta(text);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-teal-400" />
            Reference Organism Comparison
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Retrieves real reference sequences from NCBI RefSeq (E-utilities) and runs Smith-Waterman local alignment.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2">
            <label className="text-xs font-medium text-slate-300">Query DNA Sequence</label>
            <textarea
              value={seqInput}
              onChange={(e) => setSeqInput(e.target.value)}
              rows={4}
              placeholder="Paste query DNA sequence or FASTA..."
              className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-teal-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
            />
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Reference Organism</label>
              <select
                value={organism}
                onChange={(e) => setOrganism(e.target.value)}
                className="w-full rounded-lg bg-[#091020] border border-[#24365b] px-3 py-2 text-xs text-white"
              >
                {ORGANISMS.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>
            </div>

            {organism === "Custom organism" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300">Custom Reference FASTA</span>
                  <label className="cursor-pointer text-[11px] text-teal-300 hover:text-teal-200 flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    Upload FASTA
                    <input type="file" accept=".fasta,.fa,.fna,.txt" onChange={handleCustomUpload} className="hidden" />
                  </label>
                </div>
                <textarea
                  value={customFasta}
                  onChange={(e) => setCustomFasta(e.target.value)}
                  rows={3}
                  placeholder=">custom_ref&#10;ATGC..."
                  className="w-full rounded-lg bg-[#091020] border border-[#24365b] p-2 text-xs font-mono-dna text-slate-100"
                />
              </div>
            )}

            <button
              onClick={handleCompare}
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe2 className="w-4 h-4" />}
              {loading ? "Fetching & Aligning..." : "Fetch Reference & Run Alignment"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {referenceResult && (
        <div className="space-y-5">
          {/* Annotation Warning & Scientific Distinction */}
          <div
            className={`rounded-xl p-4 border space-y-2 ${
              referenceResult.has_curated_promoter_annotation
                ? "bg-emerald-500/10 border-emerald-500/30"
                : "bg-amber-500/10 border-amber-500/30"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              {referenceResult.has_curated_promoter_annotation ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              <span>
                {referenceResult.selected_organism}
                {referenceResult.organism_full_name ? ` — ${referenceResult.organism_full_name}` : ""}
              </span>
            </div>
            <p className="text-xs text-slate-200">{referenceResult.annotation_warning}</p>
            <p className="text-[11px] text-slate-300 flex items-start gap-1.5 pt-1 border-t border-white/10">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-300" />
              <span>{referenceResult.scientific_distinction}</span>
            </p>
          </div>

          {/* Alignment Results */}
          {referenceResult.comparisons.map((comp, idx) => (
            <div key={idx} className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{comp.reference_name}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Accession: <span className="font-mono-dna text-cyan-300">{comp.accession}</span> • Source:{" "}
                    {comp.source} • {comp.annotation_type}
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 text-right">
                  <div>Retrieved: {new Date(comp.retrieval_date).toLocaleString()}</div>
                  <div>{comp.from_cache ? "Served from local NCBI cache" : "Live NCBI E-utilities fetch"}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                <AlnStat label="Ref Length" value={`${comp.reference_length} bp`} />
                <AlnStat label="Identity" value={`${comp.alignment.identity_percent}%`} accent="text-emerald-300" />
                <AlnStat label="Query Cov." value={`${comp.alignment.query_coverage_percent}%`} accent="text-cyan-300" />
                <AlnStat label="Aln Length" value={`${comp.alignment.alignment_length} bp`} />
                <AlnStat label="Matches" value={String(comp.alignment.matches)} />
                <AlnStat label="Mismatches" value={String(comp.alignment.mismatches)} />
                <AlnStat
                  label="Indels (Ins/Del)"
                  value={`${comp.alignment.insertions} / ${comp.alignment.deletions}`}
                />
              </div>

              {comp.alignment.alignment_length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">
                    Local Alignment (Query {comp.alignment.query_start}..{comp.alignment.query_end} vs Subject{" "}
                    {comp.alignment.subject_start}..{comp.alignment.subject_end}, Score: {comp.alignment.score})
                  </div>
                  <div className="rounded-lg bg-[#091020] border border-[#1f2f52] p-3 overflow-x-auto font-mono-dna text-[11px] leading-relaxed whitespace-pre">
                    <div className="text-cyan-300">Query  : {comp.alignment.query_aligned}</div>
                    <div className="text-slate-400">         {comp.alignment.match_line}</div>
                    <div className="text-emerald-300">Subject: {comp.alignment.subject_aligned}</div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AlnStat({ label, value, accent = "text-white" }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg bg-[#0b1326] border border-[#1f2f52] p-2.5">
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className={`text-sm font-bold font-mono-dna mt-0.5 ${accent}`}>{value}</div>
    </div>
  );
}
