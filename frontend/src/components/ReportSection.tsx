"use client";

import React from "react";
import { FileText, Download, AlertCircle } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useBio } from "@/context/BioContext";

export function ReportSection() {
  const {
    activeSequenceText,
    activeSequenceId,
    selectedAnalysis,
    mlReport,
    predictionResult,
    motifResult,
    referenceResult,
    xaiResult,
  } = useBio();

  const analysisDate = new Date().toISOString();
  const hasAnyData = Boolean(selectedAnalysis || predictionResult || motifResult || referenceResult || xaiResult);

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const payload = {
      project_title: "BioPromoter AI — Bacterial DNA Promoter Prediction & Comparative Analysis Report",
      analysis_date: analysisDate,
      sequence_id: activeSequenceId,
      submitted_sequence: activeSequenceText || null,
      sequence_analysis: selectedAnalysis,
      ml_evaluation: mlReport,
      ml_prediction: predictionResult,
      motif_analysis: motifResult,
      reference_comparison: referenceResult,
      explainable_ai: xaiResult,
      limitations: [
        "Computational predictions are not experimentally validated promoter annotations.",
        "ML models are trained on the UCI E. coli 57-bp benchmark (106 sequences) and may not generalise across all bacterial species.",
        "Sequence similarity or motif presence alone does not confirm promoter activity in vivo.",
      ],
      data_sources: [
        "UCI Machine Learning Repository: Molecular Biology (Promoter Gene Sequences) Dataset",
        "NCBI RefSeq / E-utilities (eutils.ncbi.nlm.nih.gov)",
        "RegulonDB E. coli K-12 regulatory context",
      ],
    };
    downloadBlob(JSON.stringify(payload, null, 2), "biopromoter_research_report.json", "application/json");
  };

  const handleExportFASTA = () => {
    const seq = selectedAnalysis?.sequence || activeSequenceText;
    if (!seq) return;
    const fasta = `>${activeSequenceId || "submitted_sequence"} | length=${seq.length}bp | gc=${
      selectedAnalysis?.gc_percent ?? "NA"
    }%\n${seq}`;
    downloadBlob(fasta, `${activeSequenceId || "sequence"}.fasta`, "text/plain");
  };

  const handleExportCSV = () => {
    const rows: string[][] = [
      ["Field", "Value"],
      ["Project", "BioPromoter AI"],
      ["Analysis Date", analysisDate],
      ["Sequence ID", activeSequenceId || "N/A"],
      ["Length (bp)", String(selectedAnalysis?.length ?? activeSequenceText.length ?? "N/A")],
      ["GC (%)", String(selectedAnalysis?.gc_percent ?? "N/A")],
      ["AT (%)", String(selectedAnalysis?.at_percent ?? "N/A")],
      ["Ambiguous IUPAC Count", String(selectedAnalysis?.validation.ambiguous_count ?? "N/A")],
      ["ML Predicted Class", predictionResult?.predicted_class ?? "Not run"],
      ["ML Decision Score", predictionResult ? String(predictionResult.decision_score) : "N/A"],
      ["ML Model Used", predictionResult?.model_name ?? "N/A"],
      ["Motif Hits", motifResult ? String(motifResult.hits.length) : "Not run"],
      ["Reference Organism", referenceResult?.selected_organism ?? "Not run"],
      [
        "Top Reference Identity (%)",
        referenceResult?.comparisons[0] ? String(referenceResult.comparisons[0].alignment.identity_percent) : "N/A",
      ],
      ["XAI Method", xaiResult?.xai_method ?? "Not run"],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadBlob(csv, "biopromoter_summary.csv", "text/csv");
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("BioPromoter AI — Scientific Research Report", 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(`M.Sc. Industrial Biotechnology | Generated: ${new Date(analysisDate).toLocaleString()}`, 14, 25);

    const summaryRows: string[][] = [
      ["Sequence ID", activeSequenceId || "submitted_sequence"],
      ["Sequence Length", `${selectedAnalysis?.length ?? activeSequenceText.length ?? 0} bp`],
      ["GC / AT Content", selectedAnalysis ? `${selectedAnalysis.gc_percent}% / ${selectedAnalysis.at_percent}%` : "Not analysed"],
      [
        "Quality / IUPAC Checks",
        selectedAnalysis
          ? `${selectedAnalysis.validation.ambiguous_count} ambiguous bases; ${selectedAnalysis.validation.warnings.length} warning(s)`
          : "Not run",
      ],
      ["ML Prediction", predictionResult ? `${predictionResult.predicted_class} (Score: ${predictionResult.decision_score})` : "Not run"],
      ["ML Model Used", predictionResult?.model_name || "Not run"],
      ["Motif Hits", motifResult ? `${motifResult.hits.length} hit(s) (max_mismatches=${motifResult.max_mismatches})` : "Not run"],
      ["Reference Organism", referenceResult?.selected_organism || "Not run"],
      [
        "Reference Alignment",
        referenceResult?.comparisons[0]
          ? `${referenceResult.comparisons[0].accession}: ${referenceResult.comparisons[0].alignment.identity_percent}% identity, ${referenceResult.comparisons[0].alignment.query_coverage_percent}% coverage`
          : "Not run",
      ],
      ["XAI Method", xaiResult?.xai_method || "Not run"],
    ];

    autoTable(doc, {
      startY: 32,
      head: [["Analysis Section", "Result / Status"]],
      body: summaryRows,
      theme: "grid",
      headStyles: { fillColor: [15, 35, 66] },
      styles: { fontSize: 9 },
    });

    let y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
    y += 10;

    if (mlReport?.status === "trained" && mlReport.models.length > 0) {
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text("Model Evaluation (UCI E. coli Benchmark)", 14, y);
      autoTable(doc, {
        startY: y + 4,
        head: [["Model", "Accuracy", "Precision", "Recall", "F1", "MCC", "ROC-AUC"]],
        body: mlReport.models.map((m) => [
          m.model_name,
          `${(m.accuracy * 100).toFixed(1)}%`,
          `${(m.precision * 100).toFixed(1)}%`,
          `${(m.recall * 100).toFixed(1)}%`,
          m.f1_score.toFixed(3),
          m.mcc.toFixed(3),
          m.roc_auc.toFixed(3),
        ]),
        theme: "striped",
        headStyles: { fillColor: [20, 120, 110] },
        styles: { fontSize: 8 },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 40) + 10;
    }

    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text("Scientific Interpretation & Limitations", 14, Math.min(y, 250));
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    const notes = [
      "1. Uncalibrated ML decision scores are not true biological probabilities or experimental proof.",
      "2. Models were trained on the UCI E. coli 57-bp promoter benchmark (106 sequences); cross-species generalisation requires independent datasets.",
      "3. Motif presence (-10/-35) and RefSeq sequence similarity do not confirm promoter activity in vivo.",
      "4. Data sources: UCI ML Repository (Promoter Gene Sequences), NCBI RefSeq E-utilities, RegulonDB context.",
    ];
    doc.text(notes, 14, Math.min(y + 6, 258), { maxWidth: 180 });
    doc.save("biopromoter_research_report.pdf");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-400" />
            Research Report Generator
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Aggregates all computed results from your active session into an academic report. Zero fabricated metrics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportPDF}
            className="px-3.5 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#07101f] font-semibold text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-white text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            CSV
          </button>
          <button
            onClick={handleExportFASTA}
            disabled={!activeSequenceText && !selectedAnalysis?.sequence}
            className="px-3.5 py-2 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] disabled:opacity-40 border border-[#2a3e68] text-white text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            FASTA
          </button>
          <button
            onClick={handleExportJSON}
            className="px-3.5 py-2 rounded-lg bg-[#16223b] hover:bg-[#1e2f52] border border-[#2a3e68] text-white text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-violet-400" />
            JSON
          </button>
        </div>
      </div>

      {!hasAnyData && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            No sequence analyses have been run in this session yet. Run the Sequence Analyser, ML Prediction Lab,
            Motif Explorer, or Reference Comparison to populate all report sections.
          </span>
        </div>
      )}

      {/* Structured Report Preview */}
      <div className="rounded-xl bg-[#10192e] border border-[#1f2f52] p-6 space-y-5 text-xs text-slate-300">
        <div className="border-b border-[#1f2f52] pb-4">
          <h3 className="text-base font-bold text-white">
            1. Project Title: BioPromoter AI — Bacterial Promoter Prediction & Comparative Analysis
          </h3>
          <p className="text-slate-400 mt-1">2. Analysis Date: {new Date(analysisDate).toLocaleString()}</p>
        </div>

        <ReportBlock title="3–5. Submitted Sequence, Quality Checks & Statistics">
          {selectedAnalysis ? (
            <div className="space-y-1.5">
              <div>
                <strong>ID:</strong> {selectedAnalysis.id} | <strong>Length:</strong> {selectedAnalysis.length} bp |{" "}
                <strong>GC%:</strong> {selectedAnalysis.gc_percent}% | <strong>AT%:</strong> {selectedAnalysis.at_percent}%
              </div>
              <div>
                <strong>Ambiguous IUPAC Bases:</strong> {selectedAnalysis.validation.ambiguous_count} |{" "}
                <strong>Warnings:</strong>{" "}
                {selectedAnalysis.validation.warnings.length > 0
                  ? selectedAnalysis.validation.warnings.join("; ")
                  : "None"}
              </div>
              <div className="font-mono-dna text-[11px] bg-[#091020] p-2.5 rounded border border-[#1f2f52] break-all">
                {selectedAnalysis.sequence}
              </div>
            </div>
          ) : (
            <span className="text-slate-500">Not yet analysed in this session.</span>
          )}
        </ReportBlock>

        <ReportBlock title="6–8. Machine-Learning Prediction & Model Evaluation">
          {predictionResult ? (
            <div className="space-y-1">
              <div>
                <strong>Predicted Class:</strong>{" "}
                <span className={predictionResult.predicted_class === "Promoter" ? "text-emerald-300" : "text-red-300"}>
                  {predictionResult.predicted_class}
                </span>{" "}
                | <strong>Decision Score:</strong> {predictionResult.decision_score} | <strong>Model:</strong>{" "}
                {predictionResult.model_name}
              </div>
              {mlReport?.status === "trained" && mlReport.best_model_name && (
                <div className="text-slate-400">
                  Benchmark CV: {mlReport.cv_config} — Best model: {mlReport.best_model_name}
                </div>
              )}
            </div>
          ) : (
            <span className="text-slate-500">No ML prediction executed yet.</span>
          )}
        </ReportBlock>

        <ReportBlock title="9. Promoter Motif Analysis">
          {motifResult ? (
            <div>
              Scanned with max_mismatches={motifResult.max_mismatches} ({motifResult.organism_context}):{" "}
              <strong>{motifResult.hits.length}</strong> consensus hit(s),{" "}
              <strong>{motifResult.spacer_pairs.length}</strong> -35/-10 spacer pair(s).
            </div>
          ) : (
            <span className="text-slate-500">No motif scan executed yet.</span>
          )}
        </ReportBlock>

        <ReportBlock title="10–11. Reference Organism & Local Alignment Results">
          {referenceResult ? (
            <div className="space-y-1">
              <div>
                <strong>Organism:</strong> {referenceResult.selected_organism}
              </div>
              {referenceResult.comparisons.map((c, i) => (
                <div key={i}>
                  • <strong>{c.accession}</strong> ({c.reference_name}): {c.alignment.identity_percent}% identity,{" "}
                  {c.alignment.query_coverage_percent}% query coverage, {c.alignment.matches} matches,{" "}
                  {c.alignment.mismatches} mismatches.
                </div>
              ))}
            </div>
          ) : (
            <span className="text-slate-500">No reference comparison executed yet.</span>
          )}
        </ReportBlock>

        <ReportBlock title="12. Explainable AI (XAI) Summary">
          {xaiResult ? (
            <div>
              <strong>Method:</strong> {xaiResult.xai_method}. Top pro-promoter features:{" "}
              {xaiResult.top_positive_features
                .slice(0, 4)
                .map((f) => `${f.feature} (+${f.contribution})`)
                .join(", ")}
              .
            </div>
          ) : (
            <span className="text-slate-500">No XAI explanation generated yet.</span>
          )}
        </ReportBlock>

        <ReportBlock title="14–16. Scientific Interpretation, Limitations & Data Sources">
          <ul className="list-disc pl-4 space-y-1 text-slate-400">
            <li>
              Computational predictions and uncalibrated decision scores do not constitute experimental promoter
              confirmation.
            </li>
            <li>
              The supervised models are trained on the UCI <em>E. coli</em> 57-bp promoter benchmark (106 sequences);
              cross-organism generalisation requires independent labelled datasets.
            </li>
            <li>
              Data sources: UCI Machine Learning Repository (Molecular Biology Promoter Gene Sequences), NCBI RefSeq
              E-utilities, and RegulonDB regulatory context.
            </li>
          </ul>
        </ReportBlock>
      </div>
    </div>
  );
}

function ReportBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 border-b border-[#182542] pb-4 last:border-none last:pb-0">
      <h4 className="text-xs font-semibold text-teal-300 uppercase tracking-wider">{title}</h4>
      <div>{children}</div>
    </div>
  );
}
