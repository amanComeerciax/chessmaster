"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Chess } from "chess.js";
import {
  Camera,
  Upload,
  Loader2,
  AlertTriangle,
  Check,
  KeyRound,
  Sparkles,
  RefreshCw,
  Eraser,
} from "lucide-react";
import TeachingBoard from "@/components/TeachingBoard";
import { ARROW_TONES } from "@/lib/boardTheme";
import { Engine } from "@/lib/engine";
import { freeMove, setSquare } from "@/lib/teaching";
import { coachReport, findThreats, ruleForMove, type CoachMsg } from "@/lib/coach";
import { useCoachText } from "@/lib/useCoachText";
import PageAnswer from "@/components/insight/PageAnswer";
import ShowNumbers from "@/components/insight/ShowNumbers";
import { describeMove, moveSentence, type MoveDescription, type PieceId } from "@/lib/moveWords";
import { api, AuthError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { PositionAccess } from "@/lib/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay")));
      return;
    }
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay"));
    document.body.appendChild(script);
  });
}

type Stage = "checking" | "locked" | "upload" | "reading" | "confirm";

export default function PositionAnalyzerPage() {
  const t = useTranslations("positionAnalyzer");
  const { user, refresh } = useAuth();
  const [access, setAccess] = useState<PositionAccess | null>(null);
  const [stage, setStage] = useState<Stage>("checking");
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [fen, setFen] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAccess = async () => {
    try {
      const a = await api.getPositionAccess();
      setAccess(a);
      setStage(a.allowed ? "upload" : "locked");
    } catch (e) {
      if (e instanceof AuthError) {
        // Session expired: re-check who we are; the app guard sends us to sign in.
        void refresh();
        return;
      }
      setAccess({ allowed: false, reason: "locked" });
      setStage("locked");
    }
  };

  useEffect(() => {
    void loadAccess();
  }, []);

  async function handleFile(file: File) {
    setError(null);
    setStage("reading");
    try {
      const result = await api.analyzePosition(file);
      setFen(result.fen);
      setNotes(result.notes || null);
      setStage("confirm");
    } catch (e) {
      if (e instanceof AuthError) {
        void refresh();
        return;
      }
      const status = (e as { status?: number } | null)?.status;
      if (status === 402) {
        // Premium ran out (or never applied): refresh access and show the locked screen.
        setError(t("errors.premiumExpired"));
        await refresh();
        await loadAccess();
        return;
      }
      if (status === 413) setError(t("errors.tooLarge"));
      else if (status === 422) setError(t("errors.read"));
      // A rejected own key comes back as a 5xx too, so point at it as well.
      else if (status !== undefined && status >= 500 && access?.reason === "own_key")
        setError(t("errors.serviceOwnKey"));
      else setError(t("errors.service"));
      setStage("upload");
    }
  }

  async function handleUpgrade() {
    setUpgrading(true);
    setError(null);
    try {
      await loadRazorpayScript();
      const order = await api.createPremiumOrder();
      const razorpay = new window.Razorpay!({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        order_id: order.order_id,
        name: "ChessInt Premium",
        description: "Unlock the AI Position Analyzer for 30 days",
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.verifyPremiumPayment(response);
            await refresh();
            await loadAccess();
          } catch {
            setError(t("errors.verify"));
          }
        },
      });
      razorpay.open();
    } catch {
      setError(t("errors.checkout"));
    } finally {
      setUpgrading(false);
    }
  }

  if (stage === "checking") {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
      </div>
    );
  }

  if (stage === "locked") {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-8">
        <Header title={t("title")} />
        <div className="surface-card space-y-4 p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" /> {t("locked.title")}
          </p>
          <p className="text-sm leading-relaxed text-gray-400">
            {t("locked.body")}
          </p>

          <div className="rounded-lg border border-white/10 bg-ink-800 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <KeyRound className="h-4 w-4 text-accent-400" /> {t("locked.keyTitle")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              {t("locked.keyBody")}
            </p>
            <Link
              href="/settings"
              className="mt-3 inline-block rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-gray-200 hover:border-white/20"
            >
              {t("locked.keyLink")}
            </Link>
          </div>

          <div className="rounded-lg border border-accent-500/30 bg-accent-500/10 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <Sparkles className="h-4 w-4 text-accent-300" /> {t("locked.premiumTitle")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-gray-400">
              {t("locked.premiumBody")}
            </p>
            <button
              onClick={handleUpgrade}
              disabled={upgrading}
              className="mt-3 rounded-lg bg-accent-500 px-4 py-2 text-sm font-semibold text-[#1a120c] hover:bg-accent-400 disabled:opacity-50 btn-press"
            >
              {upgrading ? t("locked.starting") : t("locked.upgrade")}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-8">
      <Header
        title={t("title")}
        badge={access?.reason === "own_key" ? t("badgeOwnKey") : t("badgePremium")}
      />

      {stage === "upload" && (
        <div className="surface-card p-8">
          <button
            type="button"
            className="flex min-h-11 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-white/15 py-14 text-center hover:border-accent-500/40 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-8 w-8 text-gray-500" />
            <p className="text-sm font-medium text-gray-300">
              {t("upload.title")}
            </p>
            <p className="text-xs text-gray-500">{t("upload.hint")}</p>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          {error && (
            <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}
        </div>
      )}

      {stage === "reading" && (
        <div className="surface-card flex flex-col items-center gap-3 p-14">
          <Loader2 className="h-6 w-6 animate-spin text-accent-400" />
          <p role="status" className="text-sm text-gray-400">{t("reading")}</p>
        </div>
      )}

      {stage === "confirm" && fen && (
        <ConfirmAndAnalyze
          initialFen={fen}
          notes={notes}
          onStartOver={() => {
            setFen(null);
            setNotes(null);
            setStage("upload");
          }}
        />
      )}
    </div>
  );
}

function Header({ title, badge }: { title: string; badge?: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Camera className="h-6 w-6 text-accent-400" />
        <h1 className="font-display text-2xl font-semibold text-white">
          {title}
        </h1>
      </div>
      {badge && (
        <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-xs text-gray-400">
          {badge}
        </span>
      )}
    </div>
  );
}

function ConfirmAndAnalyze({
  initialFen,
  notes,
  onStartOver,
}: {
  initialFen: string;
  notes: string | null;
  onStartOver: () => void;
}) {
  const t = useTranslations("positionAnalyzer");
  const tp = useTranslations("pieces");
  const tPhase = useTranslations("nextStep.phase");
  const tc = useTranslations("capablanca");
  const coachText = useCoachText();
  const [fen, setFen] = useState(initialFen);
  const [confirmed, setConfirmed] = useState(false);
  // FEN piece char ("Q", "n", ...) to stamp onto the next clicked square, or
  // "erase" to clear it, or null when no tool is selected (drag-to-move only).
  const [selectedTool, setSelectedTool] = useState<string | "erase" | null>(null);
  const [engineOffline, setEngineOffline] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [best, setBest] = useState<{
    desc: MoveDescription;
    uci: string;
    ruleId: string;
    why: CoachMsg | null;
  } | null>(null);
  const [gameOver, setGameOver] = useState<"mate" | "draw" | null>(null);
  const [noMove, setNoMove] = useState(false);
  const engineRef = useRef<Engine | null>(null);

  useEffect(() => {
    return () => engineRef.current?.quit();
  }, []);

  function toggleSideToMove() {
    const parts = fen.split(" ");
    parts[1] = parts[1] === "w" ? "b" : "w";
    setFen(parts.join(" "));
  }

  function onPieceDrop(from: string, to: string): boolean {
    setFen((f) => freeMove(f, from, to));
    return true;
  }

  function onSquareClick(square: string) {
    if (!selectedTool) return;
    setFen((f) => setSquare(f, square, selectedTool === "erase" ? null : selectedTool));
  }

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);
  const legalError = chess ? null : t("errors.illegal");

  const report = useMemo(() => (chess ? coachReport(chess) : null), [chess]);
  const threatSquares = useMemo(
    () => (chess ? findThreats(chess).map((t) => t.square) : []),
    [chess]
  );
  const squareStyles: Record<string, React.CSSProperties> = {};
  for (const sq of threatSquares) {
    squareStyles[sq] = { backgroundColor: "rgba(220,60,60,0.45)" };
  }

  async function analyze() {
    if (!chess) return;
    setConfirmed(true);
    if (chess.isGameOver()) {
      setGameOver(chess.isCheckmate() ? "mate" : "draw");
      return;
    }
    setThinking(true);
    try {
      if (!engineRef.current) {
        const e = new Engine();
        try {
          await e.init();
          engineRef.current = e;
        } catch {
          setEngineOffline(true);
        }
      }
      if (engineRef.current) {
        const { bestMoveUci } = await engineRef.current.bestMove(fen, { depth: 16 });
        const desc = bestMoveUci ? describeMove(fen, bestMoveUci) : null;
        if (bestMoveUci && desc) {
          const tag = ruleForMove(chess, bestMoveUci);
          setBest({
            desc,
            uci: bestMoveUci,
            ruleId: tag?.rule.id ?? "",
            why: tag?.why ?? null,
          });
        } else {
          setNoMove(true);
        }
      }
    } finally {
      setThinking(false);
    }
  }

  const bestArrows = best
    ? [
        {
          startSquare: best.desc.from,
          endSquare: best.desc.to,
          color: ARROW_TONES.good,
        },
      ]
    : [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <TeachingBoard
          position={fen}
          allowDragging={!confirmed}
          onPieceDrop={onPieceDrop}
          onSquareClick={confirmed ? undefined : onSquareClick}
          squareStyles={confirmed ? squareStyles : {}}
          arrows={bestArrows}
          controls={["flip", "coords"]}
        />
        {legalError && (
          <p className="mt-3 flex items-center gap-2 text-sm text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {legalError}
          </p>
        )}
        {!confirmed && (
          <PiecePalette selected={selectedTool} onSelect={setSelectedTool} />
        )}
        {!confirmed && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={toggleSideToMove}
              className="min-h-11 rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm font-medium text-gray-300 hover:border-white/20 hover:text-white btn-press"
            >
              {fen.split(" ")[1] === "w" ? t("confirm.whiteToMove") : t("confirm.blackToMove")}
            </button>
            <button
              onClick={analyze}
              disabled={!chess}
              className="min-h-11 rounded-lg bg-accent-500 px-5 py-2 text-sm font-semibold text-[#1a120c] hover:bg-accent-400 disabled:opacity-40 btn-press"
            >
              {t("confirm.analyze")}
            </button>
          </div>
        )}
        {confirmed && (
          <div className="mt-4 flex justify-center">
            <button
              onClick={onStartOver}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm font-medium text-gray-300 hover:border-white/20 hover:text-white btn-press"
            >
              <RefreshCw className="h-4 w-4" /> {t("confirm.another")}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-4 lg:col-span-2">
        {confirmed && best && (
          <PageAnswer
            question={t("result.question")}
            answer={moveSentence(
              best.desc,
              (k, v) => t(`move.${k}`, v),
              (id: PieceId) => tp(id),
            )}
            tone="good"
          />
        )}
        <div className="surface-card p-5">
          {!confirmed ? (
            <>
              <h3 className="font-display text-lg font-semibold text-white">
                {t("confirm.title")}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-gray-500">{t("confirm.help")}</p>
              {notes && (
                <p className="mt-3 rounded-lg bg-white/[0.04] p-3 text-xs text-gray-400">
                  <span className="font-medium text-gray-300">{t("confirm.noteLabel")} </span>
                  {notes}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  {t("result.coachTitle")}
                </h3>
                {report && (
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-gray-400">
                    {tPhase(report.phase)}
                  </span>
                )}
              </div>

              {engineOffline && (
                <p
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-300"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {t("result.offline")}
                </p>
              )}

              {gameOver && (
                <p role="status" className="mt-3 rounded-lg bg-white/[0.04] p-3 text-sm text-gray-300">
                  {gameOver === "mate" ? t("result.gameOverMate") : t("result.gameOverDraw")}
                </p>
              )}

              {noMove && !engineOffline && (
                <p role="status" className="mt-3 rounded-lg bg-white/[0.04] p-3 text-sm text-gray-300">
                  {t("result.noMove")}
                </p>
              )}

              {thinking && (
                <p role="status" className="mt-3 flex items-center gap-2 text-sm text-gray-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("result.thinking")}
                </p>
              )}

              {best && (best.ruleId || best.why) && (
                <div className="mt-4 rounded-lg border border-green-700/40 bg-green-500/10 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-green-300/80">
                    {t("result.reasonTitle")}
                  </p>
                  {best.ruleId && (
                    <p className="mt-1 text-sm font-semibold text-green-300">{tc(`rules.${best.ruleId}.title`)}</p>
                  )}
                  {best.why && <p className="mt-1 text-sm text-gray-300">{coachText(best.why)}</p>}
                </div>
              )}

              {best && (
                <div className="mt-3">
                  <ShowNumbers>
                    <p className="text-sm text-gray-300">
                      {t("result.notation", { san: best.desc.san })}
                    </p>
                  </ShowNumbers>
                </div>
              )}

              {report && (
                <ol className="mt-4 space-y-3">
                  {report.questions.map((q, i) => (
                    <li key={i} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="flex items-center gap-2 text-sm font-medium text-white">
                        {q.ok ? (
                          <Check className="h-3.5 w-3.5 text-green-400" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        )}
                        {i + 1}. {tc(`${q.id}.q`)}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-gray-400">{q.answer.map(coachText).join(" ")}</p>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const WHITE_PIECES: { char: string; glyph: string; id: PieceId }[] = [
  { char: "K", glyph: "♔", id: "king" },
  { char: "Q", glyph: "♕", id: "queen" },
  { char: "R", glyph: "♖", id: "rook" },
  { char: "B", glyph: "♗", id: "bishop" },
  { char: "N", glyph: "♘", id: "knight" },
  { char: "P", glyph: "♙", id: "pawn" },
];
const BLACK_PIECES: { char: string; glyph: string; id: PieceId }[] = [
  { char: "k", glyph: "♚", id: "king" },
  { char: "q", glyph: "♛", id: "queen" },
  { char: "r", glyph: "♜", id: "rook" },
  { char: "b", glyph: "♝", id: "bishop" },
  { char: "n", glyph: "♞", id: "knight" },
  { char: "p", glyph: "♟", id: "pawn" },
];

function PiecePalette({
  selected,
  onSelect,
}: {
  selected: string | "erase" | null;
  onSelect: (tool: string | "erase" | null) => void;
}) {
  const t = useTranslations("positionAnalyzer");
  const tp = useTranslations("pieces");

  function pick(tool: string | "erase") {
    // Clicking the already-selected tool deselects it (back to drag-only).
    onSelect(selected === tool ? null : tool);
  }

  const btn = (active: boolean, tone: "text-gray-200" | "text-gray-300") =>
    `flex h-11 w-11 items-center justify-center rounded-lg border text-xl leading-none btn-press ${
      active
        ? "border-accent-500 bg-accent-500/20 text-white"
        : `border-white/10 bg-ink-800 ${tone} hover:border-white/20`
    }`;

  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      <p className="text-center text-xs text-gray-500">{t("palette.hint")}</p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <div role="group" aria-label={t("palette.whitePieces")} className="flex gap-1.5">
          {WHITE_PIECES.map((p) => (
            <button
              key={p.char}
              type="button"
              onClick={() => pick(p.char)}
              aria-label={t("palette.placeWhite", { piece: tp(p.id) })}
              aria-pressed={selected === p.char}
              className={btn(selected === p.char, "text-gray-200")}
            >
              {p.glyph}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t("palette.blackPieces")} className="flex gap-1.5">
          {BLACK_PIECES.map((p) => (
            <button
              key={p.char}
              type="button"
              onClick={() => pick(p.char)}
              aria-label={t("palette.placeBlack", { piece: tp(p.id) })}
              aria-pressed={selected === p.char}
              className={btn(selected === p.char, "text-gray-200")}
            >
              {p.glyph}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => pick("erase")}
          aria-label={t("palette.erase")}
          aria-pressed={selected === "erase"}
          className={btn(selected === "erase", "text-gray-300")}
        >
          <Eraser className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
