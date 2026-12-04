/*
 * i18n note: for the "practisePhase" label, pass the phase through the lowercase
 * `nextStep.phase.{opening,middlegame,endgame}` words (NOT `plain.phase.*`, which is
 * capitalised and reads wrongly mid-sentence in English), e.g.
 *   t("nextStep.practisePhase", { phase: t(`nextStep.phase.${phase}`) })
 */
/** Build a filtered /puzzles link (the puzzles page reads `motif` and `phase`). */
export function puzzlesHref({ motif, phase }: { motif?: string; phase?: string } = {}): string {
  const params = new URLSearchParams();
  if (motif) params.set("motif", motif);
  if (phase) params.set("phase", phase);
  const qs = params.toString();
  return qs ? `/puzzles?${qs}` : "/puzzles";
}

const KNOWN_PHASES = ["opening", "middlegame", "endgame"] as const;

/** The phase most of these mistakes happened in, or null when nothing clearly leads (needs a strict majority). */
export function dominantPhase(items: { game_phase?: string | null }[]): string | null {
  const counts: Record<string, number> = {};
  for (const it of items) {
    if (it.game_phase && (KNOWN_PHASES as readonly string[]).includes(it.game_phase)) {
      counts[it.game_phase] = (counts[it.game_phase] ?? 0) + 1;
    }
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] * 2 > items.length ? best[0] : null;
}
