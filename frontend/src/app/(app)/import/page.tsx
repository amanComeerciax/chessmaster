"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { runAnalysis } from "@/lib/analyze";
import type { ImportResult } from "@/lib/types";
import { isAnalysisBusyError } from "@/lib/analysisBusy";
import { emitDataRefresh } from "@/lib/useDataRefresh";
import { PageHeader } from "@/components/ui/page-kit";
import NextStep from "@/components/insight/NextStep";

/** A second submit (with a player name) re-sends the same file; the server skips what
 *  the first one added, so fold the two answers into one. */
function mergeResults(prev: ImportResult, next: ImportResult): ImportResult {
  return {
    ...next,
    imported: prev.imported + next.imported,
    skipped: Math.max(0, next.skipped - prev.imported),
    imported_ids: [...(prev.imported_ids ?? []), ...(next.imported_ids ?? [])],
  };
}

type AnalysisState =
  | { status: "idle" }
  | { status: "running"; done: number; total: number }
  | { status: "done"; total: number }
  | { status: "busy" }
  | { status: "failed" };

export default function ImportPage() {
  const t = useTranslations("import");
  const { user } = useAuth();
  const [pgnText, setPgnText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [connectionFailed, setConnectionFailed] = useState(false);
  const [chosenName, setChosenName] = useState("");
  const [typedName, setTypedName] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);

  const hasNames = Boolean(user?.lichess_username || user?.chesscom_username);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPgnText(text);
    setFileName(file.name);
  };

  const handleImport = async (playerName?: string) => {
    if (!pgnText.trim()) return;
    const carry = playerName && result ? result : null;
    setLoading(true);
    setResult(null);
    setConnectionFailed(false);
    setAnalysis({ status: "idle" });

    try {
      const next = await api.importPgnText(pgnText, playerName);
      setResult(carry ? mergeResults(carry, next) : next);
      setChosenName("");
      setTypedName("");
    } catch {
      setConnectionFailed(true);
      if (carry) setResult(carry);
    } finally {
      setLoading(false);
    }
  };

  const pickedName = (typedName.trim() || chosenName).trim();

  const handleAnalyze = async () => {
    setAnalysis({ status: "running", done: 0, total: 0 });
    let total = 0;
    try {
      await runAnalysis(
        (done, tot) => {
          total = tot;
          setAnalysis({ status: "running", done, total: tot });
        },
        // Only the games just added, not the whole backlog.
        result?.imported_ids ? { gameIds: result.imported_ids } : undefined,
      );
      emitDataRefresh();
      setAnalysis({ status: "done", total });
    } catch (err) {
      if (isAnalysisBusyError(err)) {
        setAnalysis({ status: "busy" });
      } else {
        emitDataRefresh();
        setAnalysis({ status: "failed" });
      }
    }
  };

  // Backend sends English text; only "Parse error" lines are worth showing raw.
  const parseErrors = (result?.errors ?? []).filter((e) => e.startsWith("Parse error"));
  const problemCount = result?.errors.length ?? 0;
  const detected = pgnText ? pgnText.split("[Event").length - 1 : 0;
  const steps = [1, 2, 3] as const;

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {/* Three-step explainer */}
      <section aria-labelledby="import-steps" className="surface-card p-5">
        <h2 id="import-steps" className="text-sm font-semibold text-white mb-3">
          {t("stepsTitle")}
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {steps.map((n) => (
            <li key={n} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-sm font-semibold text-accent-300"
              >
                {n}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">{t(`step${n}Title`)}</p>
                <p className="text-xs text-white/55 mt-0.5">{t(`step${n}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* File upload */}
        <div className="surface-card bg-ink-800 p-8 border border-dashed border-white/10 text-center flex flex-col items-center justify-center">
          <input
            ref={fileRef}
            id="pgn-file"
            type="file"
            accept=".pgn"
            onChange={handleFileUpload}
            className="hidden"
            tabIndex={-1}
            aria-label={t("uploadTitle")}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-11 flex flex-col items-center rounded-xl px-4 py-2 hover:bg-white/5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
          >
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-500/10 border border-accent-500/20">
              <Upload className="w-6 h-6 text-accent-300" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="text-white font-medium">{t("uploadTitle")}</span>
            <span className="text-white/45 text-xs mt-1">{t("uploadHint")}</span>
          </button>
          {fileName && (
            <p className="mt-3 text-xs text-white/70 break-all">{t("fileChosen", { name: fileName })}</p>
          )}
        </div>

        {/* Or paste */}
        <div className="surface-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-white/45" aria-hidden="true" />
            <label htmlFor="pgn-text" className="text-sm text-white/55">
              {t("pasteLabel")}
            </label>
          </div>
          <textarea
            id="pgn-text"
            value={pgnText}
            onChange={(e) => {
              setPgnText(e.target.value);
              setFileName(null);
            }}
            placeholder={t("pastePlaceholder")}
            className="w-full h-40 bg-ink-800 border border-white/10 rounded-lg px-4 py-3 text-gray-300 text-sm font-mono resize-none transition-colors focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500/30"
          />
        </div>
      </div>

      {/* How we tell which side you played */}
      <p className="text-xs text-white/55 max-w-2xl">
        {t("matchNote")}{" "}
        {!hasNames && (
          <Link
            href="/settings"
            className="text-accent-300 underline underline-offset-2 hover:text-accent-200"
          >
            {t("settingsLink")}
          </Link>
        )}
      </p>

      {/* Import button */}
      <div className="flex flex-wrap items-center gap-4">
        <button
          onClick={() => handleImport()}
          disabled={loading || !pgnText.trim()}
          className="min-h-11 px-6 py-2.5 bg-accent-600 hover:bg-accent-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg btn-press"
        >
          {loading ? t("submitting") : t("submit")}
        </button>
        {pgnText.trim() && <p className="text-xs text-white/45">{t("detected", { count: detected })}</p>}
      </div>

      {connectionFailed && (
        <p role="alert" className="text-sm text-red-400">
          {t("connectionFailed")}
        </p>
      )}

      {/* Result, in words */}
      {result && (
        <section aria-labelledby="import-result" className="surface-card p-6 space-y-3">
          <h2 id="import-result" className="text-base font-semibold text-white">
            {t("resultTitle")}
          </h2>
          <ul className="space-y-2 text-sm">
            {result.imported > 0 && (
              <li className="flex items-center gap-2 text-green-400">
                <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t("imported", { imported: result.imported })}
              </li>
            )}
            {result.skipped > 0 && (
              <li className="text-white/70">{t("skipped", { skipped: result.skipped })}</li>
            )}
            {(result.unfinished ?? 0) > 0 && (
              <li className="text-white/70">{t("unfinished", { count: result.unfinished ?? 0 })}</li>
            )}
            {(result.unmatched ?? 0) > 0 && (
              <li className="text-amber-400">{t("unmatched", { count: result.unmatched ?? 0 })}</li>
            )}
            {problemCount > 0 && (
              <li className="flex items-center gap-2 text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t("problems", { problems: problemCount })}
              </li>
            )}
            {result.imported === 0 && (
              <li className="text-white/70">{t("nothingAdded")}</li>
            )}
          </ul>

          {(result.unmatched ?? 0) > 0 && (
            <div className="border-t border-white/5 pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">{t("whichTitle")}</h3>
              <p className="text-xs text-white/55">{t("whichBody")}</p>
              {(result.names ?? []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(result.names ?? []).map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={chosenName === name && !typedName.trim()}
                      onClick={() => {
                        setChosenName(name);
                        setTypedName("");
                      }}
                      className={`min-h-11 rounded-lg border px-3 text-sm ${
                        chosenName === name && !typedName.trim()
                          ? "border-accent-500 bg-accent-500/15 text-white"
                          : "border-white/10 text-white/80 hover:bg-white/5"
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <div>
                <label htmlFor="player-name" className="block text-xs text-white/55 mb-1">
                  {t("whichOther")}
                </label>
                <input
                  id="player-name"
                  type="text"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  className="w-full max-w-xs min-h-11 bg-ink-800 border border-white/10 rounded-lg px-3 text-sm text-gray-300 focus:outline-none focus:border-accent-500"
                />
              </div>
              <button
                type="button"
                onClick={() => handleImport(pickedName)}
                disabled={loading || !pickedName}
                className="min-h-11 px-5 py-2 bg-accent-600 hover:bg-accent-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg btn-press"
              >
                {t("whichSubmit")}
              </button>
            </div>
          )}

          {parseErrors.length > 0 && (
            <details className="border-t border-white/5 pt-3">
              <summary className="cursor-pointer min-h-11 inline-flex items-center text-sm text-accent-300">
                {t("details")}
              </summary>
              <div className="space-y-1 mt-1">
                {parseErrors.map((err, i) => (
                  <p key={i} className="text-xs text-white/55 font-mono break-words">
                    {err}
                  </p>
                ))}
              </div>
            </details>
          )}

          {result.imported > 0 && (
            <div className="border-t border-white/5 pt-4 space-y-3">
              {analysis.status === "idle" && (
                <NextStep
                  label={t("analyzeNext", { count: result.imported })}
                  reason={t("analyzeReason")}
                  onClick={handleAnalyze}
                />
              )}
              {analysis.status === "running" && (
                <p role="status" className="flex items-center gap-2 text-sm text-white/80">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {analysis.total > 0
                    ? t("analyzing", { done: analysis.done, total: analysis.total })
                    : t("analyzingStart")}
                </p>
              )}
              {analysis.status === "done" && (
                <p role="status" className="text-sm text-green-400">
                  {analysis.total > 0 ? t("analysisDone") : t("analysisNothing")}
                </p>
              )}
              {analysis.status === "busy" && (
                <p role="alert" className="text-sm text-amber-400">
                  {t("analysisBusy")}
                </p>
              )}
              {analysis.status === "failed" && (
                <p role="alert" className="text-sm text-red-400">
                  {t("analysisFailed")}
                </p>
              )}
              {(analysis.status === "done" ||
                analysis.status === "busy" ||
                analysis.status === "failed") && (
                <NextStep label={t("seeGames")} href="/games" variant="inline" />
              )}
              {analysis.status === "idle" && (
                <NextStep label={t("seeGames")} href="/games" variant="inline" />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
