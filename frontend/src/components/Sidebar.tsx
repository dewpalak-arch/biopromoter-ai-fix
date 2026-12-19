"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  Dna,
  BrainCircuit,
  Globe2,
  ScanSearch,
  Sparkles,
  GitCompareArrows,
  FlaskConical,
  FileText,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { SectionId, useBio } from "@/context/BioContext";

const NAV_ITEMS: { id: SectionId; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Research Overview", short: "Dashboard", icon: LayoutDashboard },
  { id: "analyser", label: "DNA Sequence Analyser", short: "Analyser", icon: Dna },
  { id: "prediction", label: "AI Prediction Lab", short: "ML Lab", icon: BrainCircuit },
  { id: "reference", label: "Reference Comparison", short: "Organisms", icon: Globe2 },
  { id: "motifs", label: "Promoter Motif Explorer", short: "Motifs", icon: ScanSearch },
  { id: "xai", label: "Explainable AI (XAI)", short: "XAI", icon: Sparkles },
  { id: "genomics", label: "Comparative Genomics", short: "Genomics", icon: GitCompareArrows },
  { id: "protein", label: "Protein & UniProt", short: "UniProt", icon: FlaskConical },
  { id: "report", label: "Research Report", short: "Report", icon: FileText },
];

export function Sidebar() {
  const { activeSection, setActiveSection, backendOnline, checkBackend, mlReport } = useBio();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: SectionId) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#0b1326] border-b border-[#1e2d4a] sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <DnaLogo />
          <div>
            <div className="text-sm font-semibold text-white tracking-tight">BioPromoter AI</div>
            <div className="text-[11px] text-teal-400/90">Bacterial Promoter Platform</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-slate-300 hover:bg-[#16223b]"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0b1326] border-r border-[#1e2d4a] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:h-screen ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="p-5 border-b border-[#1e2d4a]">
          <div className="flex items-center gap-3">
            <DnaLogo />
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">BioPromoter AI</h1>
              <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
                Decoding Bacterial Promoters Through Artificial Intelligence
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Research Modules
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? "bg-teal-500/15 text-teal-300 border border-teal-500/30"
                    : "text-slate-300 hover:bg-[#131f3a] hover:text-white border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-teal-400" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Backend & Model Status Footer */}
        <div className="p-4 border-t border-[#1e2d4a] bg-[#091020] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Compute Engine</span>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendOnline === true
                    ? "bg-emerald-400"
                    : backendOnline === false
                    ? "bg-red-400"
                    : "bg-amber-400 animate-pulse"
                }`}
              />
              <span className={backendOnline ? "text-emerald-400 font-medium" : "text-red-400 font-medium"}>
                {backendOnline === true ? "Online" : backendOnline === false ? "Offline" : "Checking..."}
              </span>
              <button
                onClick={checkBackend}
                title="Refresh API status"
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">ML Pipeline</span>
            <span className={mlReport?.status === "trained" ? "text-cyan-300 font-medium truncate max-w-[130px]" : "text-amber-400"}>
              {mlReport?.status === "trained" ? `Trained (${mlReport.dataset?.organism || "E. coli"})` : "Not Trained"}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 pt-1 border-t border-[#1a2742]">
            M.Sc. Industrial Biotechnology Research Platform
          </div>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  );
}

function DnaLogo() {
  return (
    <div className="w-9 h-9 rounded-lg bg-[#12223d] border border-teal-500/40 flex items-center justify-center shrink-0">
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M9 5C9 11 23 11 23 16C23 21 9 21 9 27"
          stroke="#34d399"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M23 5C23 11 9 11 9 16C9 21 23 21 23 27"
          stroke="#38bdf8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line x1="11" y1="8.5" x2="21" y2="8.5" stroke="#a78bfa" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="12" y1="16" x2="20" y2="16" stroke="#2dd4bf" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="11" y1="23.5" x2="21" y2="23.5" stroke="#a78bfa" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}
