"use client";

import React, { useState, useEffect } from "react";
import {
  Dna,
  Upload,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Copy,
  Check,
  BrainCircuit,
  ScanSearch,
  Globe2,
  FlaskConical,
  Loader2,
  DownloadCloud,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Cell,
} from "recharts";
import { api } from "@/lib/api";
import { useBio } from "@/context/BioContext";
import type { SequenceAnalysis } from "@/types/bio";

const BASE_COLORS: Record<string, string> = {
  A: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
  T: "text-amber-300 bg-amber-500/15 border-amber-500/30",
  G: "text-cyan-300 bg-cyan-500/15 border-cyan-500/30",
  C: "text-violet-300 bg-violet-500/15 border-violet-500/30",
};

const SAMPLE_PROMOTER_FASTA = `>ecoli_lac_promoter_region
GCGCCCAATACGCAAACCGCCTCTCCCCGCGCGTTGGCCGATTCATTAATGCAGCTGGCACGACAGGTTTCCCGACTGGAAAGCGGGCAGTGAGCGCAACGCAATTAATGTGAGTTAGCTCACTCATTAGGCACCCCAGGCTTTACACTTTATGCTTCCGGCTCGTATGTTGTGTGGAATTGTGAGCGGATAACAATTTCACACAGGAAACAGCT`;

export function AnalyserSection() {
  const {
    activeSequenceText,
    setActiveSequenceText,
    setActiveSequenceId,
    analyzeResponse,
    setAnalyzeResponse,
    selectedAnalysis,
    setSelectedAnalysis,
    recordSequenceAnalysis,
    setActiveSection,
  } = useBio();

  const [inputText, setInputText] = useState<string>(activeSequenceText || "");
  const [windowSize, setWindowSize] = useState<number>(15);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedRC, setCopiedRC] = useState<boolean>(false);
  const [ncbiPresets, setNcbiPresets] = useState<import("@/types/bio").NcbiPresetSample[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [customAccession, setCustomAccession] = useState<string>("");
  const [fetchingNcbi, setFetchingNcbi] = useState<boolean>(false);

  useEffect(() => {
    api.ncbiPresets().then((r) => {
      if (r.presets?.length) {
        setNcbiPresets(r.presets);
        setSelectedPresetId(r.presets[0].id);
      }
    }).catch(() => {});
  }, []);

  const handleFetchNcbi = async (useCustomAcc = false) => {
    setFetchingNcbi(true);
    setError(null);
    try {
      let res;
      if (useCustomAcc && customAccession.trim()) {
        res = await api.ncbiFetchSample(customAccession.trim());
      } else {
        const preset = ncbiPresets.find((p) => p.id === selectedPresetId);
        if (!preset) throw new Error("Select an NCBI preset or enter an accession.");
        res = await api.ncbiFetchSample(preset.accession, preset.seq_start, preset.seq_stop, preset.strand);
      }
      const fasta = `${res.header}\n${res.sequence}`;
      setInputText(fasta);
      await handleAnalyze(fasta);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch sample from NCBI.");
    } finally {
      setFetchingNcbi(false);
    }
  };

  const handleAnalyze = async (textToAnalyze?: string) => {
    const raw = (textToAnalyze ?? inputText).trim();
    if (!raw) {
      setError("Please paste a DNA sequence or upload a FASTA file before running analysis.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeSequence(raw, windowSize);
      setAnalyzeResponse(res);
      if (res.sequences.length > 0) {
        const first = res.sequences[0];
        setSelectedAnalysis(first);
        setActiveSequenceText(first.sequence);
        setActiveSequenceId(first.id);
      }
      recordSequenceAnalysis(res.count);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to analyse sequence.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const contents = await Promise.all(Array.from(files).map((f) => f.text()));
      const combined = contents.join("\n");
      setInputText(combined);
      await handleAnalyze(combined);
    } catch {
      setError("Could not read uploaded FASTA file(s).");
    }
    e.target.value = "";
  };

  const copyReverseComplement = (rc: string) => {
    navigator.clipboard.writeText(rc);
    setCopiedRC(true);
    setTimeout(() => setCopiedRC(false), 1800);
  };

  const active: SequenceAnalysis | null = selectedAnalysis;

  const nucleotideData = active?.nucleotide_counts
    ? [
        { base: "A", count: active.nucleotide_counts.A || 0, pct: active.nucleotide_percentages?.A || 0, fill: "#34d399" },
        { base: "T", count: active.nucleotide_counts.T || 0, pct: active.nucleotide_percentages?.T || 0, fill: "#fbbf24" },
        { base: "G", count: active.nucleotide_counts.G || 0, pct: active.nucleotide_percentages?.G || 0, fill: "#38bdf8" },
        { base: "C", count: active.nucleotide_counts.C || 0, pct: active.nucleotide_percentages?.C || 0, fill: "#a78bfa" },
        ...(active.nucleotide_counts.Ambiguous > 0
          ? [{ base: "Ambiguous", count: active.nucleotide_counts.Ambiguous, pct: active.nucleotide_percentages?.Ambiguous || 0, fill: "#f87171" }]
          : []),
      ]
    : [];

  const dinucleotideData = active?.dinucleotide_frequencies
    ? Object.entries(active.dinucleotide_frequencies).map(([di, freq]) => ({
        dinucleotide: di,
        frequency: freq,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Dna className="w-5 h-5 text-teal-400" />
              DNA Sequence Analyser
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Paste raw DNA or upload single/multiple FASTA files. Ambiguous IUPAC bases are preserved transparently.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputText(SAMPLE_PROMOTER_FASTA)}
              className="px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1d2d4f] border border-[#2a3e68] text-xs text-cyan-300 font-medium"
            >
              Load Sample E. coli lac Promoter
            </button>
            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#16223b] hover:bg-[#1d2d4f] border border-[#2a3e68] text-xs text-slate-200 font-medium flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-teal-400" />
              Upload FASTA (Single / Multi)
              <input
                type="file"
                accept=".fasta,.fa,.fna,.txt"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={5}
          placeholder=">seq_1&#10;TTGACAATTAATCATCCGGCTCGTATAATGTGTGGAATTGTGAGCGGATAACAATTTCACACAGG..."
          className="w-full rounded-lg bg-[#091020] border border-[#24365b] focus:border-teal-500 focus:outline-none p-3 text-xs font-mono-dna text-slate-100 placeholder:text-slate-600"
        />

        {/* Fetch Test Sample Directly from NCBI */}
        <div className="rounded-lg bg-[#091020] border border-[#1f2f52] p-3 flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1.5 shrink-0">
            <DownloadCloud className="w-3.5 h-3.5" />
            Fetch Test Sample from NCBI:
          </div>
          <div className="flex flex-wrap flex-1 items-center gap-2">
            <select
              value={selectedPresetId}
              onChange={(e) => setSelectedPresetId(e.target.value)}
              className="flex-1 min-w-[200px] rounded bg-[#10192e] border border-[#24365b] px-2.5 py-1.5 text-xs text-white"
            >
              {ncbiPresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={fetchingNcbi || !selectedPresetId}
              onClick={() => handleFetchNcbi(false)}
              className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-medium shrink-0"
            >
              {fetchingNcbi ? "Fetching..." : "Load NCBI Preset"}
            </button>
            <input
              type="text"
              value={customAccession}
              onChange={(e) => setCustomAccession(e.target.value)}
              placeholder="Or Accession (e.g. NC_000913.3)"
              className="w-44 rounded bg-[#10192e] border border-[#24365b] px-2.5 py-1.5 text-xs text-white font-mono-dna"
            />
            <button
              type="button"
              disabled={fetchingNcbi || !customAccession.trim()}
              onClick={() => handleFetchNcbi(true)}
              className="px-3 py-1.5 rounded bg-[#16223b] hover:bg-[#1e2f52] disabled:opacity-40 border border-[#2a3e68] text-slate-200 text-xs shrink-0"
            >
              Fetch Accession
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-400 flex items-center gap-2">
              GC Sliding Window (bp):
              <input
                type="number"
                min={5}
                max={100}
                value={windowSize}
                onChange={(e) => setWindowSize(Math.max(5, Math.min(100, Number(e.target.value) || 15)))}
                className="w-16 rounded bg-[#091020] border border-[#24365b] px-2 py-1 text-xs text-white font-mono-dna"
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setInputText("");
                setError(null);
              }}
              className="px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-[#16223b]"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleAnalyze()}
              className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-[#07101f] font-semibold text-xs flex items-center gap-2 transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dna className="w-4 h-4" />}
              {loading ? "Analysing..." : "Run Sequence Analysis"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 flex items-start gap-2.5 text-xs text-red-300">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Multi-FASTA selector & duplicate alert */}
      {analyzeResponse && analyzeResponse.sequences.length > 1 && (
        <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-white">
              Parsed {analyzeResponse.count} FASTA Sequences — Select one to inspect:
            </div>
            {analyzeResponse.duplicates.length > 0 && (
              <span className="text-xs text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded">
                {analyzeResponse.duplicates.length} Duplicate Sequence(s) Detected
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {analyzeResponse.sequences.map((s, idx) => (
              <button
                key={`${s.id}-${idx}`}
                onClick={() => {
                  setSelectedAnalysis(s);
                  setActiveSequenceText(s.sequence);
                  setActiveSequenceId(s.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono-dna border transition-colors ${
                  active?.id === s.id
                    ? "bg-teal-500/20 border-teal-500/40 text-teal-300"
                    : "bg-[#0b1326] border-[#24365b] text-slate-300 hover:text-white"
                }`}
              >
                {s.id} ({s.validation.length} bp)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {active && (
        <div className="space-y-5">
          {/* Validation & Quality Warnings */}
          {!active.validation.is_valid ? (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-300">
                <XCircle className="w-4 h-4 text-red-400" />
                Sequence Validation Failed ({active.id})
              </div>
              {active.validation.errors.map((e, i) => (
                <p key={i} className="text-xs text-red-200">{e}</p>
              ))}
            </div>
          ) : (
            <>
              {/* Action Bar to forward sequence to other modules */}
              <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    Validated <strong>{active.id}</strong> ({active.length} bp)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setActiveSection("prediction")}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-medium flex items-center gap-1.5"
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    Predict in ML Lab
                  </button>
                  <button
                    onClick={() => setActiveSection("motifs")}
                    className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-medium flex items-center gap-1.5"
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    Scan Motifs
                  </button>
                  <button
                    onClick={() => setActiveSection("reference")}
                    className="px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Globe2 className="w-3.5 h-3.5" />
                    Compare Organism
                  </button>
                  <button
                    onClick={() => setActiveSection("protein")}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1.5"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    ORFs & UniProt
                  </button>
                </div>
              </div>

              {active.validation.warnings.length > 0 && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Sequence Quality & IUPAC Notices
                  </div>
                  {active.validation.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-amber-200/90">• {w}</p>
                  ))}
                </div>
              )}

              {/* Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4">
                  <div className="text-xs text-slate-400">Sequence Length</div>
                  <div className="text-2xl font-bold text-white font-mono-dna mt-1">{active.length} bp</div>
                </div>
                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4">
                  <div className="text-xs text-slate-400">GC Content</div>
                  <div className="text-2xl font-bold text-cyan-300 font-mono-dna mt-1">{active.gc_percent}%</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">((G + C) / Total) × 100</div>
                </div>
                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4">
                  <div className="text-xs text-slate-400">AT Content</div>
                  <div className="text-2xl font-bold text-emerald-300 font-mono-dna mt-1">{active.at_percent}%</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">((A + T) / Total) × 100</div>
                </div>
                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-4">
                  <div className="text-xs text-slate-400">Ambiguous IUPAC</div>
                  <div className="text-2xl font-bold text-amber-300 font-mono-dna mt-1">
                    {active.validation.ambiguous_count}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Preserved without conversion</div>
                </div>
              </div>

              {/* Charts Row 1: Nucleotide Composition & Sliding Window GC */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
                  <h3 className="text-sm font-semibold text-white mb-4">Nucleotide Composition</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={nucleotideData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                        <XAxis dataKey="base" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }}
                          formatter={(val: number, _name, props) => [`${val} bp (${props.payload.pct}%)`, "Count"]}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {nucleotideData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
                  <h3 className="text-sm font-semibold text-white mb-1">
                    Sliding-Window GC Distribution ({active.gc_window_size} bp window)
                  </h3>
                  <p className="text-[11px] text-slate-400 mb-3">
                    AT-rich dips often correlate with bacterial -10 promoter regions.
                  </p>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={active.gc_distribution || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                        <XAxis dataKey="position" stroke="#94a3b8" fontSize={11} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} unit="%" />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }}
                          formatter={(val: number) => [`${val}%`, "GC%"]}
                          labelFormatter={(l) => `Start pos: ${l}`}
                        />
                        <Area
                          type="monotone"
                          dataKey="gc_percent"
                          stroke="#38bdf8"
                          fill="#38bdf8"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Dinucleotide & Trinucleotide Frequencies */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
                  <h3 className="text-sm font-semibold text-white mb-4">Dinucleotide Frequencies (%)</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dinucleotideData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                        <XAxis dataKey="dinucleotide" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#0b1326", borderColor: "#24365b", fontSize: "12px" }}
                          formatter={(val: number) => [`${val}%`, "Frequency"]}
                        />
                        <Bar dataKey="frequency" fill="#2dd4bf" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5">
                  <h3 className="text-sm font-semibold text-white mb-3">Top Trinucleotides</h3>
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {(active.top_trinucleotides || []).map((t) => (
                      <div
                        key={t.kmer}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#0b1326] border border-[#1c2b4a]"
                      >
                        <span className="font-mono-dna font-semibold text-teal-300">{t.kmer}</span>
                        <span className="text-slate-300 font-mono-dna">
                          {t.count} ({t.frequency_pct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sequence Visualisation & Reverse Complement */}
              <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-white">Nucleotide Track Visualisation</h3>
                <div className="flex flex-wrap gap-1 p-3 rounded-lg bg-[#091020] border border-[#1e2d4a] max-h-48 overflow-y-auto">
                  {active.sequence.split("").map((ch, idx) => (
                    <span
                      key={idx}
                      title={`Pos ${idx + 1}: ${ch}`}
                      className={`inline-flex items-center justify-center w-5 h-5 text-[11px] font-mono-dna rounded border ${
                        BASE_COLORS[ch] || "text-red-300 bg-red-500/15 border-red-500/30"
                      }`}
                    >
                      {ch}
                    </span>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Reverse Complement (5&apos; → 3&apos;)</span>
                    <button
                      onClick={() => copyReverseComplement(active.reverse_complement || "")}
                      className="text-xs text-teal-300 hover:text-teal-200 flex items-center gap-1"
                    >
                      {copiedRC ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedRC ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="p-3 rounded-lg bg-[#091020] border border-[#1e2d4a] text-xs font-mono-dna text-slate-300 break-all max-h-28 overflow-y-auto">
                    {active.reverse_complement}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
