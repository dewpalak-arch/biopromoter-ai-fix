"use client";

import React from "react";
import { Sidebar } from "@/components/Sidebar";
import { OverviewSection } from "@/components/OverviewSection";
import { AnalyserSection } from "@/components/AnalyserSection";
import { PredictionLabSection } from "@/components/PredictionLabSection";
import { ReferenceSection } from "@/components/ReferenceSection";
import { MotifSection } from "@/components/MotifSection";
import { XaiSection } from "@/components/XaiSection";
import { GenomicsSection } from "@/components/GenomicsSection";
import { ProteinSection } from "@/components/ProteinSection";
import { ReportSection } from "@/components/ReportSection";
import { useBio } from "@/context/BioContext";

export default function Home() {
  const { activeSection, backendOnline } = useBio();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#070d1a] text-slate-100">
      <Sidebar />
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {backendOnline === false && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <strong>Python Compute Backend Offline:</strong> Could not reach{" "}
                <code className="font-mono-dna text-red-300">
                  {process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}
                </code>
                . Ensure the FastAPI server is running for ML, alignment, and NCBI queries.
              </div>
            </div>
          )}

          {activeSection === "overview" && <OverviewSection />}
          {activeSection === "analyser" && <AnalyserSection />}
          {activeSection === "prediction" && <PredictionLabSection />}
          {activeSection === "reference" && <ReferenceSection />}
          {activeSection === "motifs" && <MotifSection />}
          {activeSection === "xai" && <XaiSection />}
          {activeSection === "genomics" && <GenomicsSection />}
          {activeSection === "protein" && <ProteinSection />}
          {activeSection === "report" && <ReportSection />}
        </div>
      </main>
    </div>
  );
}
