import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { BioProvider } from "@/context/BioContext";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "BioPromoter AI | Bacterial DNA Promoter Prediction & Comparative Analysis",
  description:
    "M.Sc. Industrial Biotechnology research platform for AI-powered bacterial promoter prediction, motif analysis, explainable AI, and comparative genomics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased selection:bg-teal-500/30 selection:text-teal-200">
        <BioProvider>{children}</BioProvider>
      </body>
    </html>
  );
}
