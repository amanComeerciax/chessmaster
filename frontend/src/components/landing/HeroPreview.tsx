"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Chessboard } from "react-chessboard";
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Zap,
  Shield,
} from "lucide-react";
import { playChessClickSound } from "@/lib/chessSound";

const FEN_POSITION = "R4rk1/pp1p1p1p/2n3p1/8/3q4/4P3/P3K3/7Q b - - 0 1";

export default function HeroPreview() {
  const t = useTranslations("landing");
  const [mounted, setMounted] = useState(false);
  const [showBestMove, setShowBestMove] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const arrows = showBestMove
    ? [
        {
          startSquare: "e3",
          endSquare: "d4",
          color: "rgba(34, 197, 94, 0.95)",
        },
      ]
    : [
        {
          startSquare: "d4",
          endSquare: "e5",
          color: "rgba(239, 68, 68, 0.9)",
        },
      ];

  const squareStyles: Record<string, React.CSSProperties> = {
    d4: {
      backgroundColor: showBestMove ? "rgba(34, 197, 94, 0.35)" : "rgba(239, 68, 68, 0.4)",
      boxShadow: showBestMove
        ? "inset 0 0 0 2px rgba(34, 197, 94, 0.9)"
        : "inset 0 0 0 2px rgba(239, 68, 68, 0.9)",
    },
    e3: showBestMove
      ? {
          backgroundColor: "rgba(223, 168, 104, 0.35)",
          boxShadow: "inset 0 0 0 2px rgba(223, 168, 104, 0.9)",
        }
      : {},
  };

  return (
    <div className="relative w-full max-w-[760px] mx-auto">
      {/* Outer Glow effect with Champagne Gold radiance */}
      <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#dfa868]/20 via-amber-500/10 to-[#dfa868]/15 opacity-60 blur-2xl pointer-events-none" />

      {/* Main Mockup Card */}
      <div className="relative rounded-2xl border border-white/10 bg-[#0d1622]/95 shadow-2xl backdrop-blur-2xl p-4 sm:p-6 text-white overflow-hidden ring-1 ring-white/5">
        {/* Top Header inside mockup */}
        <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 mr-2">
              <span className="w-2 h-2 rounded-full bg-white/20" />
              <span className="w-2 h-2 rounded-full bg-white/20" />
              <span className="w-2 h-2 rounded-full bg-white/20" />
            </div>
            <span className="text-xs font-semibold text-gray-200">
              {t("previewHeader")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono text-[#dfa868] bg-[#dfa868]/10 border border-[#dfa868]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#dfa868] animate-pulse" />
              {t("previewEngineBadge")}
            </span>
            <div className="flex items-center bg-[#080d14] rounded-lg p-0.5 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => playChessClickSound()}
                className="h-5 w-5 rounded hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-colors"
                aria-label={t("previewPrevGame")}
              >
                <ChevronLeft className="h-3 w-3" aria-hidden="true" />
              </button>
              <span className="text-[10px] font-mono text-gray-400 px-1.5 select-none">
                3 / 12
              </span>
              <button
                type="button"
                onClick={() => playChessClickSound()}
                className="h-5 w-5 rounded hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-colors"
                aria-label={t("previewNextGame")}
              >
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Board & Analysis Container */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Left: Eval Bar + Chessboard */}
          <div className="md:col-span-7 flex items-center gap-2.5 justify-center">
            {/* Live Vertical Evaluation Bar */}
            <div className="relative w-3.5 h-[215px] sm:h-[235px] rounded-full bg-[#151f2b] border border-white/[0.08] overflow-hidden flex flex-col justify-end p-0.5 shadow-inner shrink-0">
              <div
                className="w-full rounded-full bg-gradient-to-t from-[#dfa868] to-[#f7d8a6] transition-all duration-500 shadow-[0_0_8px_rgba(223,168,104,0.4)]"
                style={{ height: showBestMove ? "72%" : "35%" }}
              />
              <span className="absolute top-1 left-0 right-0 text-[8px] font-mono font-bold text-center text-gray-400">
                {showBestMove ? "+3.4" : "-2.5"}
              </span>
            </div>

            {/* Chessboard View */}
            <div className="relative w-[215px] sm:w-[235px] aspect-square rounded-xl overflow-hidden border border-white/10 shadow-xl bg-[#080d14]">
              {mounted ? (
                <Chessboard
                  options={{
                    position: FEN_POSITION,
                    boardOrientation: "white",
                    allowDragging: false,
                    squareStyles,
                    arrows,
                    showAnimations: false,
                    darkSquareStyle: { backgroundColor: "#9c6e3b" },
                    lightSquareStyle: { backgroundColor: "#e2be8e" },
                  }}
                />
              ) : (
                <div className="w-full h-full bg-[#080d14] animate-pulse" />
              )}

              {/* Move Indicator Badge overlay */}
              {!showBestMove ? (
                <div
                  className="absolute pointer-events-none z-20 flex items-center justify-center bg-red-600/90 text-white font-bold text-[9px] px-2 py-0.5 rounded shadow-lg backdrop-blur-sm"
                  style={{ top: "48%", left: "47%" }}
                >
                  {t("previewBlunderPin")}
                </div>
              ) : (
                <div
                  className="absolute pointer-events-none z-20 flex items-center justify-center bg-[#dfa868] text-[#080d14] font-black text-[9px] px-2 py-0.5 rounded shadow-lg"
                  style={{ top: "60%", left: "47%" }}
                >
                  {t("previewBestPin")}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: AI Analysis Card */}
          <div className="md:col-span-5 flex flex-col justify-between h-full space-y-3">
            {/* Blunder Diagnosis Card */}
            <div className="p-3.5 rounded-xl bg-[#080d14]/85 border border-white/[0.06] shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  {t("previewDiagnosisLabel")}
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                    showBestMove
                      ? "text-[#dfa868] bg-[#dfa868]/10 border-[#dfa868]/30"
                      : "text-red-400 bg-red-500/10 border-red-500/20"
                  }`}
                >
                  {showBestMove ? t("previewRefutedTag") : t("previewBlunderTag")}
                </span>
              </div>

              <p className="text-xs text-gray-300 leading-relaxed mb-3">
                {showBestMove ? t("previewRefutedDesc") : t("previewBlunderDesc")}
              </p>

              {/* Interactive Toggle Button */}
              <button
                type="button"
                onClick={() => {
                  playChessClickSound();
                  setShowBestMove(!showBestMove);
                }}
                className={`w-full rounded-xl text-xs font-bold py-2 px-3 transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5 ${
                  showBestMove
                    ? "bg-white/[0.06] hover:bg-white/[0.1] text-gray-300 border border-white/10"
                    : "bg-gradient-to-r from-[#dfa868] to-[#c28c4e] hover:brightness-105 active:scale-95 text-[#080d14]"
                }`}
              >
                <span>{showBestMove ? t("previewResetBtn") : t("previewShowBestBtn")}</span>
                <span>→</span>
              </button>
            </div>

            {/* Engine Specs Footer - Clean stat chips */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { icon: Cpu, label: t("previewDepth"), color: "text-[#dfa868]" },
                { icon: Zap, label: t("previewMode"), color: "text-[#dfa868]" },
                { icon: Shield, label: t("previewLocal"), color: "text-[#dfa868]" },
              ].map(({ icon: Icon, label, color }) => (
                <div
                  key={label}
                  className="flex items-center justify-center gap-1.5 p-2 rounded-lg bg-[#080d14]/70 border border-white/[0.05]"
                >
                  <Icon className={`w-3 h-3 shrink-0 ${color}`} />
                  <span className="text-[10px] font-semibold text-gray-300 font-mono">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
