"use client";

import React, { useState } from "react";
import { FlaskConical, Search, Loader2, XCircle, ExternalLink, Info, Dna } from "lucide-react";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";
import type { OrfPredictResult, UniProtSearchResult } from "@/types/bio";

export function ProteinSection() {
  const { activeSequenceText } = useBio();
  const [dnaInput, setDnaInput] = useState(activeSequenceText || "");
  const [minAa, setMinAa] = useState(15);
  const [orfResult, setOrfResult] = useState<OrfPredictResult | null>(null);
  const [orfLoading, setOrfLoading] = useState(false);
  const [orfError, setOrfError] = useState<string | null>(null);

  const [uniQuery, setUniQuery] = useState("lacZ");
  const [uniOrganism, setUniOrganism] = useState("Escherichia coli K-12");
  const [uniResult, setUniResult] = useState<UniProtSearchResult | null>(null);
  const [uniLoading, setUniLoading] = useState(false);
  const [uniError, setUniError] = useState<string | null>(null);

  const handlePredictOrfs = async () => {
    const seq = (dnaInput || activeSequenceText).trim();
    if (!seq) {
      setOrfError("Please provide a DNA sequence (ideally including downstream coding bases) to scan for bacterial ORFs.");
      return;
    }
    setOrfLoading(true);
    setOrfError(null);
    try {
      const res = await api.predictOrfs(seq, minAa);
      setOrfResult(res);
    } catch (err: unknown) {
      setOrfError(err instanceof Error ? err.message : "ORF prediction failed.");
    } finally {
      setOrfLoading(false);
    }
  };

  const handleUniProtSearch = async (qOverride?: string) => {
    const q = (qOverride ?? uniQuery).trim();
    if (!q) {
      setUniError("Please enter a gene name, protein name, or UniProt accession (e.g. lacZ, dnaA, P00722).");
      return;
    }
    setUniLoading(true);
    setUniError(null);
    try {
      const res = await api.uniprotSearch(q, uniOrganism || undefined, 5);
      setUniResult(res);
    } catch (err: unknown) {
      setUniError(err instanceof Error ? err.message : "UniProtKB search failed.");
    } finally {
      setUniLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Part A: Bacterial ORF & Protein Translation */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-emerald-400" />
            Bacterial Gene ORF & Protein Prediction (NCBI Table 11)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Translates 6 reading frames using the Bacterial Genetic Code (ATG/GTG/TTG start codons) to predict coding
            ORFs and physicochemical properties.
          </p>
        </div>

        <textarea
          value={dnaInput}
          onChange={(e) => setDnaInput(e.target.value)}
          rows={3}
          placeholder="Paste bacterial DNA sequence (promoter + downstream coding sequence) or use active sequence..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-emerald-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-xs text-slate-300 flex items-center gap-2">
            Minimum ORF Length (aa):
            <input
              type="number"
              min={5}
              max={100}
              value={minAa}
              onChange={(e) => setMinAa(Math.max(5, Math.min(100, Number(e.target.value) || 15)))}
              className="w-16 rounded bg-[#091020] border border-[#24365b] px-2 py-1 text-xs text-white font-mono-dna"
            />
          </label>
          <button
            onClick={handlePredictOrfs}
            disabled={orfLoading}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center gap-2"
          >
            {orfLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dna className="w-4 h-4" />}
            {orfLoading ? "Scanning 6 Frames..." : "Predict Bacterial ORFs"}
          </button>
        </div>

        {orfError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{orfError}</span>
          </div>
        )}

        {orfResult && (
          <div className="space-y-3 pt-2 border-t border-[#1e2d4a]">
            <div className="flex items-start gap-2 text-[11px] text-slate-300 bg-[#0b1326] p-3 rounded-lg border border-[#1f2f52]">
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                <strong>{orfResult.genetic_code}:</strong> Found <strong>{orfResult.orfs_found}</strong> ORF(s) &ge;{" "}
                {minAa} aa in {orfResult.dna_length} bp. {orfResult.note}
              </span>
            </div>

            {orfResult.orfs.map((orf, idx) => (
              <div key={idx} className="rounded-lg bg-[#0b1326] border border-[#24365b] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-300">
                    ORF #{idx + 1} • Strand ({orf.strand}) • Frame {orf.frame} ({orf.nt_start}–{orf.nt_end} bp, Start:{" "}
                    {orf.start_codon})
                  </span>
                  <span className="font-mono-dna text-cyan-300">
                    {orf.properties.length_aa} aa • {orf.properties.molecular_weight_kda} kDa • GRAVY:{" "}
                    {orf.properties.gravy_hydropathy}
                  </span>
                </div>
                <div className="font-mono-dna text-[11px] text-slate-200 bg-[#070d1a] p-2.5 rounded border border-[#1c2b4a] break-all">
                  {orf.protein_sequence}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Part B: Live UniProtKB Protein Annotation Explorer */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-cyan-400" />
              UniProtKB Protein & Gene Annotation Lookup
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Queries the official UniProtKB REST API (<code>rest.uniprot.org</code>) for curated Swiss-Prot/TrEMBL
              protein sequences, functions, and GO annotations.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["lacZ", "trpE", "dnaA", "rpoD"].map((g) => (
              <button
                key={g}
                onClick={() => {
                  setUniQuery(g);
                  handleUniProtSearch(g);
                }}
                className="px-2.5 py-1 rounded bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-[11px] text-cyan-300 font-mono-dna"
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={uniQuery}
            onChange={(e) => setUniQuery(e.target.value)}
            placeholder="Gene name, protein, or UniProt accession (e.g. lacZ, P00722)"
            className="rounded-lg bg-[#091020] border border-[#24365b] px-3 py-2 text-xs text-white"
          />
          <select
            value={uniOrganism}
            onChange={(e) => setUniOrganism(e.target.value)}
            className="rounded-lg bg-[#091020] border border-[#24365b] px-3 py-2 text-xs text-white"
          >
            <option value="Escherichia coli K-12">Escherichia coli K-12</option>
            <option value="Bacillus subtilis">Bacillus subtilis</option>
            <option value="Salmonella enterica">Salmonella enterica</option>
            <option value="Pseudomonas aeruginosa">Pseudomonas aeruginosa</option>
            <option value="Staphylococcus aureus">Staphylococcus aureus</option>
            <option value="Lactobacillus plantarum">Lactobacillus plantarum</option>
            <option value="">All Bacteria (No organism filter)</option>
          </select>
          <button
            onClick={() => handleUniProtSearch()}
            disabled={uniLoading}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center justify-center gap-2"
          >
            {uniLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {uniLoading ? "Querying UniProtKB..." : "Search UniProtKB"}
          </button>
        </div>

        {uniError && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-start gap-2">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{uniError}</span>
          </div>
        )}

        {uniResult && (
          <div className="space-y-4 pt-2">
            <div className="text-xs text-slate-400">
              Retrieved <strong>{uniResult.count}</strong> record(s) from {uniResult.source} (
              {new Date(uniResult.retrieval_date).toLocaleString()})
            </div>
            {uniResult.entries.map((entry) => (
              <div key={entry.accession} className="rounded-xl bg-[#0b1326] border border-[#24365b] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-dna font-bold text-cyan-300 text-sm">{entry.accession}</span>
                      <span className="text-xs text-slate-400">({entry.uniprot_id})</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                          entry.reviewed
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        {entry.review_status}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-white mt-1">{entry.protein_name}</h4>
                    <div className="text-xs text-slate-400">
                      Organism: <em>{entry.organism}</em> • Genes: {entry.gene_names.join(", ") || "N/A"} •{" "}
                      {entry.length_aa} aa • {entry.molecular_mass_kda} kDa
                    </div>
                  </div>
                  <a
                    href={entry.uniprot_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-xs text-teal-300 flex items-center gap-1.5 shrink-0 self-start"
                  >
                    Open in UniProt
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-slate-200">Function:</strong> {entry.function}
                </p>

                {entry.go_terms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {entry.go_terms.map((go, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#14203b] border border-[#24365b] text-slate-300"
                      >
                        {go}
                      </span>
                    ))}
                  </div>
                )}

                <details className="text-xs">
                  <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200 font-medium">
                    View Protein Sequence ({entry.length_aa} aa) & Physicochemical Properties
                  </summary>
                  <div className="mt-2 space-y-2">
                    <div className="text-[11px] text-slate-400 font-mono-dna">
                      GRAVY Hydropathy: {entry.properties.gravy_hydropathy} | Aromaticity:{" "}
                      {entry.properties.aromaticity_pct}% | Basic (K/R/H): {entry.properties.basic_residues_KRH} |
                      Acidic (D/E): {entry.properties.acidic_residues_DE}
                    </div>
                    <div className="font-mono-dna text-[11px] text-slate-300 bg-[#070d1a] p-2.5 rounded border border-[#1c2b4a] break-all max-h-32 overflow-y-auto">
                      {entry.sequence}
                    </div>
                  </div>
                </details>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
