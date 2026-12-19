"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type {
  AnalyzeResponse,
  ComparativeGenomicsResult,
  MLTrainReport,
  MotifScanResult,
  PredictionResult,
  ReferenceCompareResult,
  SequenceAnalysis,
  XAIResult,
} from "@/types/bio";

export type SectionId =
  | "overview"
  | "analyser"
  | "prediction"
  | "reference"
  | "motifs"
  | "xai"
  | "genomics"
  | "protein"
  | "report";

interface BioContextValue {
  activeSection: SectionId;
  setActiveSection: (s: SectionId) => void;
  backendOnline: boolean | null;
  checkBackend: () => Promise<void>;

  // Shared active sequence across modules
  activeSequenceText: string;
  setActiveSequenceText: (seq: string) => void;
  activeSequenceId: string;
  setActiveSequenceId: (id: string) => void;

  // Analysis state
  analyzeResponse: AnalyzeResponse | null;
  setAnalyzeResponse: (r: AnalyzeResponse | null) => void;
  selectedAnalysis: SequenceAnalysis | null;
  setSelectedAnalysis: (a: SequenceAnalysis | null) => void;

  // ML state
  mlReport: MLTrainReport | null;
  setMlReport: (r: MLTrainReport | null) => void;
  predictionResult: PredictionResult | null;
  setPredictionResult: (p: PredictionResult | null) => void;
  xaiResult: XAIResult | null;
  setXaiResult: (x: XAIResult | null) => void;

  // Motif, Reference, Comparative Genomics state
  motifResult: MotifScanResult | null;
  setMotifResult: (m: MotifScanResult | null) => void;
  referenceResult: ReferenceCompareResult | null;
  setReferenceResult: (r: ReferenceCompareResult | null) => void;
  genomicsResult: ComparativeGenomicsResult | null;
  setGenomicsResult: (g: ComparativeGenomicsResult | null) => void;

  // Live dashboard counters (computed strictly from actual user analyses)
  totalSequencesAnalysed: number;
  totalPromoterPredictions: number;
  totalNonPromoterPredictions: number;
  recordSequenceAnalysis: (count: number) => void;
  recordPrediction: (predictedClass: "Promoter" | "Non-promoter") => void;
}

const BioContext = createContext<BioContextValue | undefined>(undefined);

export function BioProvider({ children }: { children: React.ReactNode }) {
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const [activeSequenceText, setActiveSequenceText] = useState<string>("");
  const [activeSequenceId, setActiveSequenceId] = useState<string>("submitted_sequence");

  const [analyzeResponse, setAnalyzeResponse] = useState<AnalyzeResponse | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<SequenceAnalysis | null>(null);

  const [mlReport, setMlReport] = useState<MLTrainReport | null>(null);
  const [predictionResult, setPredictionResult] = useState<PredictionResult | null>(null);
  const [xaiResult, setXaiResult] = useState<XAIResult | null>(null);

  const [motifResult, setMotifResult] = useState<MotifScanResult | null>(null);
  const [referenceResult, setReferenceResult] = useState<ReferenceCompareResult | null>(null);
  const [genomicsResult, setGenomicsResult] = useState<ComparativeGenomicsResult | null>(null);

  const [totalSequencesAnalysed, setTotalSequencesAnalysed] = useState<number>(0);
  const [totalPromoterPredictions, setTotalPromoterPredictions] = useState<number>(0);
  const [totalNonPromoterPredictions, setTotalNonPromoterPredictions] = useState<number>(0);

  const checkBackend = useCallback(async () => {
    try {
      await api.health();
      setBackendOnline(true);
      const status = await api.mlStatus();
      if (status.status === "trained") {
        setMlReport(status);
      }
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  const recordSequenceAnalysis = useCallback((count: number) => {
    setTotalSequencesAnalysed((prev) => prev + count);
  }, []);

  const recordPrediction = useCallback((predictedClass: "Promoter" | "Non-promoter") => {
    if (predictedClass === "Promoter") {
      setTotalPromoterPredictions((prev) => prev + 1);
    } else {
      setTotalNonPromoterPredictions((prev) => prev + 1);
    }
  }, []);

  return (
    <BioContext.Provider
      value={{
        activeSection,
        setActiveSection,
        backendOnline,
        checkBackend,
        activeSequenceText,
        setActiveSequenceText,
        activeSequenceId,
        setActiveSequenceId,
        analyzeResponse,
        setAnalyzeResponse,
        selectedAnalysis,
        setSelectedAnalysis,
        mlReport,
        setMlReport,
        predictionResult,
        setPredictionResult,
        xaiResult,
        setXaiResult,
        motifResult,
        setMotifResult,
        referenceResult,
        setReferenceResult,
        genomicsResult,
        setGenomicsResult,
        totalSequencesAnalysed,
        totalPromoterPredictions,
        totalNonPromoterPredictions,
        recordSequenceAnalysis,
        recordPrediction,
      }}
    >
      {children}
    </BioContext.Provider>
  );
}

export function useBio() {
  const ctx = useContext(BioContext);
  if (!ctx) {
    throw new Error("useBio must be used within BioProvider");
  }
  return ctx;
}
