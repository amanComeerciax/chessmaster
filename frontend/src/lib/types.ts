export interface GameFilters {
  platform?: string;
  time_class?: string;
}

export interface GameSummary {
  id: string;
  platform: string;
  player_color: string;
  time_class: string;
  result: string;
  result_detail: string | null;
  player_rating: number;
  opponent_rating: number;
  opponent_name: string;
  opening_eco: string | null;
  opening_name: string | null;
  num_moves: number;
  played_at: string;
  platform_accuracy: number | null;
  accuracy: number | null;
  accuracy_source: "chessint" | "platform" | null;
  is_analyzed: boolean;
  review_flag: "threw_win" | "comeback" | null;
}

export interface MoveAnalysis {
  move_number: number;
  is_player_move: boolean;
  fen_before: string;
  move_uci: string;
  move_san: string;
  eval_before: number | null;
  eval_after: number | null;
  best_move_uci: string | null;
  best_move_san: string | null;
  centipawn_loss: number;
  classification: string;
  game_phase: string;
  time_remaining: number | null;
  tactical_motifs: string[] | null;
}

export interface GameDetail {
  id: string;
  platform: string;
  pgn: string;
  player_color: string;
  time_class: string;
  result: string;
  player_rating: number;
  opponent_rating: number;
  opponent_name: string;
  opening_eco: string | null;
  opening_name: string | null;
  played_at: string;
  accuracy: number | null;
  accuracy_source: "chessint" | "platform" | null;
  moves: MoveAnalysis[];
}

export interface SyncStatus {
  status: string;
  games_fetched: number;
  message: string;
}

export interface AnalyzeStatus {
  status: string;
  total: number;
  completed: number;
  current_game: string | null;
}

export interface RatingEstimate {
  platform: string;
  time_class: string;
  current_rating: number;
  fide_estimate: number;
}

export interface OverviewStats {
  total_games: number;
  wins: number;
  losses: number;
  draws: number;
  platforms: Record<string, number>;
  avg_accuracy: number | null;
  accuracy_games: number;
  rating_history: Array<{
    date: string;
    rating: number;
    platform: string;
    time_class: string;
  }>;
  rating_estimates: RatingEstimate[];
}

/** Subset of PatternReport that weaknessHeadline.ts reads. */
export type WeaknessInputs = Pick<
  PatternReport,
  | "phase_accuracy"
  | "missed_tactics"
  | "blunder_rate_normal"
  | "blunder_rate_time_trouble"
  | "white_stats"
  | "black_stats"
  | "endgame_conversion_rate"
  | "games_analyzed"
>;

export interface FocusOut {
  weakness: WeaknessInputs | null;
  mistake: MistakeOut | null;
  mistake_window_days: 7 | 30 | null;
  puzzles_due: number;
  games_analyzed: number;
  latest_game_id: string | null;
}

export interface OpeningNode {
  eco: string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  avg_cpl: number | null;
  color?: "white" | "black";
  sample_moves_san?: string[];
  first_mistake?: MistakeOut | null;
}

/** Canonical single-move payload (backend schemas.MistakeOut). */
export interface MistakeOut {
  move_analysis_id: number;
  game_id: string;
  move_number: number;
  player_color: string;
  fen_before: string;
  move_uci: string;
  move_san: string;
  best_move_uci: string | null;
  best_move_san: string | null;
  refutation_uci: string | null;
  eval_before: number | null;
  eval_after: number | null;
  centipawn_loss: number;
  classification: string;
  game_phase: string;
  tactical_motifs: string[];
  time_spent: number | null;
  time_remaining: number | null;
  opponent: string | null;
  played_at: string | null;
}

export interface PatternReport {
  opening_stats: OpeningNode[];
  worst_openings: OpeningNode[];
  phase_accuracy: Record<string, number>;
  phase_blunder_rate: Record<string, number>;
  missed_tactics: Record<string, number>;
  blunder_rate_normal: number;
  blunder_rate_time_trouble: number;
  white_stats: Record<string, number>;
  black_stats: Record<string, number>;
  endgame_conversion_rate: number;
  blunder_by_move_bucket: Record<string, number>;
  example_positions: MistakeOut[];
  motif_examples: Record<string, MistakeOut>;
  games_analyzed: number;
}

export interface ReportData {
  id: number;
  generated_at: string;
  games_count: number;
  report_text: string;
  report_json: Record<string, unknown>;
  priorities?: ReportPriority[];
  locale?: string;
  /** Keyed by move_analysis_id as a string, for [[pos:<id>]] tokens in report_text. */
  positions?: Record<string, MistakeOut>;
}

export type ReportActionKey =
  | "puzzles"
  | "openings"
  | "endgame"
  | "time_management"
  | "weaknesses"
  | "games";

export interface ReportPriority {
  title: string;
  why: string;
  action_key: ReportActionKey | string;
  example: MistakeOut | null;
}

export interface Puzzle {
  id: number;
  move_analysis_id: number;
  fen: string;
  best_move_uci: string;
  best_move_san: string;
  player_move_san: string;
  centipawn_loss: number;
  game_phase: string;
  tactical_motifs: string[];
  game_id: string;
  opponent: string;
  played_at: string | null;
  attempts: number;
  successes: number;
  player_move_uci: string | null;
  refutation_uci: string | null;
  eval_before: number | null;
  eval_after: number | null;
  move_number: number | null;
  player_color: string | null;
}

export interface PuzzleResult {
  correct: boolean;
  best_move_uci: string;
  best_move_san: string;
  player_move_san: string;
  centipawn_loss: number;
}

export interface PuzzleStats {
  total_puzzles: number;
  attempted: number;
  mastered: number;
  due_for_review: number;
  accuracy: number;
  by_phase: Record<string, number>;
  by_motif: Record<string, number>;
}

export interface TimeTroubleZone {
  moves: number;
  mistakes: number;
  blunder_rate: number;
  avg_cpl: number;
}

export interface TimeVsMove {
  move: number;
  avg_time: number;
  avg_cpl: number;
  sample_size: number;
}

export interface TimeClassBreakdown {
  time_class: string;
  games: number;
  moves_analyzed: number;
  avg_cpl: number;
  time_trouble_pct: number;
}

export interface OverthinkMove {
  game_id: string;
  move_number: number;
  move_san: string;
  time_spent: number;
  cpl: number;
  phase: string;
}

export interface UnderthinkBlunder {
  game_id: string;
  move_number: number;
  move_san: string;
  best_move_san: string | null;
  time_spent: number;
  cpl: number;
  phase: string;
  opponent: string;
}

export interface TimeManagementProfile {
  time_per_move_by_phase: Record<string, number>;
  time_vs_move_number: TimeVsMove[];
  time_trouble_stats: Record<string, TimeTroubleZone>;
  overthink_moves: OverthinkMove[];
  underthink_blunders: UnderthinkBlunder[];
  rushed_mistakes: MistakeOut[];
  overthink_mistakes: MistakeOut[];
  rushed_share: { rushed: number; total: number };
  avg_time_by_classification: Record<string, number>;
  time_class_breakdown: TimeClassBreakdown[];
  games_with_clock_data: number;
}

export interface StreakStats {
  max_win_streak: number;
  max_loss_streak: number;
  avg_win_streak: number;
  avg_loss_streak: number;
  total_win_streaks: number;
  total_loss_streaks: number;
}

export interface StreakBlunderData {
  blunder_rate: number;
  games: number;
  total_moves: number;
  blunders: number;
}

export interface SessionGame {
  game_id?: string | null;
  game_number: number;
  result: string;
  rating: number | null;
  blunder_rate: number;
  big_mistakes?: number;
  cumulative_losses: number;
}

export interface SessionSummary {
  date: string;
  game_count: number;
  wins: number;
  losses: number;
  rating_change: number;
  games: SessionGame[];
  worst_move?: MistakeOut | null;
}

export interface RatingDrop {
  date: string;
  games_in_session: number;
  rating_drop: number;
  peak_rating: number;
  low_rating: number;
  losses: number;
}

export interface LossBucket {
  losses_before: "0" | "1" | "2" | "3+";
  games: number;
  big_mistakes: number;
  per_game: number;
}

export interface TiltReport {
  streaks: StreakStats;
  blunder_by_losing_streak: Record<string, StreakBlunderData>;
  sessions: SessionSummary[];
  rating_drops: RatingDrop[];
  recommendations: string[];
  by_losses?: LossBucket[];
  stop_after?: number | null;
  multiplier?: number | null;
  tilt_verdict?: "stop" | "no_effect" | "not_enough";
}

// ── Scouting ──

export interface OpponentProfile {
  username: string;
  platform: string;
  games_analyzed: number;
  rating: number;
  latest_rating?: number | null;
  white_win_rate: number;
  black_win_rate: number;
  favorite_time_class: string;
}

export interface YourRecord {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  score_pct: number | null;
}

export interface OpponentOpening {
  eco: string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  frequency_pct: number;
  /** All games of the opponent as this colour (the denominator of frequency_pct). */
  total_games?: number;
  sample_moves_san?: string[];
  your_record?: YourRecord;
}

export interface CrossReferenceEntry {
  eco: string;
  name: string;
  opponent_plays_pct: number;
  your_games: number;
  your_win_rate: number | null;
}

export interface CrossReference {
  your_record_vs_their_white_openings: CrossReferenceEntry[];
  your_record_vs_their_black_openings: CrossReferenceEntry[];
}

export interface FirstMove {
  move: string;
  games: number;
  pct: number;
}

export interface ScoutPlanItem {
  kind: "expect" | "avoid" | "none";
  eco: string;
  name: string;
}

export interface ScoutReport {
  status?: "ok" | "not_found" | "no_games" | "unavailable";
  opponent: OpponentProfile;
  opponent_white_openings: OpponentOpening[];
  opponent_black_openings: OpponentOpening[];
  cross_reference: CrossReference;
  recommendations: string[];
  first_moves?: { white: FirstMove[] };
  plan?: { as_white: ScoutPlanItem; as_black: ScoutPlanItem };
}

// ── Endgame ──

export interface EndgameOverall {
  games_with_endgame: number;
  avg_endgame_cpl: number;
}

export interface EndgameTypeStats {
  type: string;
  games: number;
  had_advantage: number;
  converted: number;
  failed: number;
  conversion_rate: number | null;
  avg_cpl: number;
  total_blunders: number;
}

export interface EndgameFailure {
  game_id: string;
  endgame_type: string;
  result: string;
  entering_eval: number;
  avg_cpl: number;
  blunders: number;
  opponent: string;
  played_at: string;
  fen: string;
  player_color: string;
  key_mistake: MistakeOut | null;
}

export interface EndgameReport {
  overall: EndgameOverall;
  conversion: { won: number; total: number };
  by_type: EndgameTypeStats[];
  worst_games: EndgameFailure[];
  recommendations: string[];
}

// ── Rating Predictor ──

export interface RatingTrajectory {
  current_rating: number;
  starting_rating: number;
  total_change: number;
  days_tracked: number;
  games_played: number;
  rate_per_month: number;
  recent_momentum: number;
  peak_rating: number;
  valley_rating: number;
  recent_win_rate: number;
}

export interface RatingMilestone {
  target_rating: number;
  months_away: number;
  projected_date: string;
}

export interface MonthlyPerformance {
  month: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate: number;
  avg_rating: number;
  peak_rating: number;
  rating_change: number;
}

export interface CplTrend {
  month: string;
  avg_cpl: number;
  moves: number;
}

export interface WeaknessTrends {
  opening_cpl: CplTrend[];
  middlegame_cpl: CplTrend[];
  endgame_cpl: CplTrend[];
}

export interface RatingOutlook {
  pool: { platform: string; time_class: string };
  games: number;
  days: number;
  current_rating: number;
  rate_per_month: number | null;
  rate_low: number | null;
  rate_high: number | null;
  verdict: "not_enough" | "on_track" | "falling" | "flat";
  stale: boolean;
  next_milestone: {
    target_rating: number;
    projected_date: string;
    date_early: string | null;
    date_late: string | null;
  } | null;
  history: { date: string; rating: number }[];
  projection: { date: string; rating: number; low: number; high: number }[];
  monthly: MonthlyPerformance[];
  recent_win_rate: number | null;
}

export interface PhaseTrend {
  phase: "opening" | "middlegame" | "endgame";
  trend: "improving" | "steady" | "slipping" | "not_enough";
  recent_moves: number;
  prior_moves: number;
}

export interface RatingPredictionReport {
  trajectory: RatingTrajectory;
  milestones: RatingMilestone[];
  weakness_trends: WeaknessTrends;
  monthly_performance: MonthlyPerformance[];
  recommendations: string[];
  outlook?: RatingOutlook | null;
  phase_trends?: PhaseTrend[];
  stuck_phase?: string | null;
}

// ── Digest ──

export interface DigestSummary {
  total_games: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate: number;
  rating_start: number;
  rating_end: number;
  rating_change: number;
}

export interface DigestAccuracy {
  avg_cpl: number;
  blunders: number;
  mistakes: number;
  missed_tactics: number;
  accuracy: number | null;
  accuracy_games: number;
  analyzed_games: number;
  big_mistakes: number;
  big_mistakes_per_game: number | null;
}

export interface DigestOpening {
  eco: string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface DigestImprovement {
  has_comparison: boolean;
  win_rate_change: number;
  cpl_change: number;
  games_change: number;
  prev_win_rate: number;
  prev_avg_cpl: number;
  prev_wins: number;
  wins_change: number;
  prev_accuracy: number | null;
  accuracy_change: number | null;
  prev_big_mistakes_per_game: number | null;
  big_mistakes_per_game_change: number | null;
}

export interface DigestHighlight {
  type: string;
  game_id: string;
  description: string;
}

export interface DigestReport {
  period_days: number;
  period_start: string;
  period_end: string;
  summary: DigestSummary;
  openings: DigestOpening[];
  accuracy: DigestAccuracy;
  improvement: DigestImprovement;
  highlights: DigestHighlight[];
  mistake: MistakeOut | null;
  best: MistakeOut | null;
  digest_text: string;
}

// ── Auth & User ──

export interface User {
  id: string;
  email: string;
  is_verified: boolean;
  is_active: boolean;
  lichess_username: string | null;
  chesscom_username: string | null;
  has_own_api_key: boolean;
  is_premium: boolean;
  premium_active: boolean;
  is_superuser?: boolean;
}

// ── Admin (owner-only) ──
export interface AdminSourceRow {
  source: string;
  signups: number;
  paid: number;
}
export interface AdminWeekRow {
  week_start: string;
  signups: number;
  paid: number;
}
export interface AdminSummary {
  total_users: number;
  verified_users: number;
  signups_7d: number;
  signups_30d: number;
  paying_users_active: number;
  paying_users_ever: number;
  revenue_paise: number;
  currency: string;
  conversion_pct: number;
  abandoned_checkouts: number;
  byok_users: number;
  signups_by_source: AdminSourceRow[];
  weekly: AdminWeekRow[];
}
export interface AdminUserRow {
  id: string;
  email: string;
  lichess_username: string | null;
  chesscom_username: string | null;
  created_at: string;
  is_verified: boolean;
  is_superuser: boolean;
  signup_source: Record<string, unknown> | null;
  is_premium: boolean;
  premium_active: boolean;
  premium_expires_at: string | null;
  paid_total_paise: number;
  payments_paid: number;
  payments_created: number;
  has_own_api_key: boolean;
  games_count: number;
  last_synced_at: string | null;
}
export interface AdminUserPage {
  items: AdminUserRow[];
  total: number;
  page: number;
  page_size: number;
}

// ── Position Analyzer ──

export interface PositionAccess {
  allowed: boolean;
  reason: "own_key" | "premium" | "locked";
}

export interface PositionReadResult {
  fen: string;
  confidence: "high" | "medium" | "low";
  notes: string;
}

export interface PaymentConfig {
  key_id: string;
  amount_paise: number;
  currency: string;
  duration_days: number;
}

export interface PremiumOrder {
  order_id: string;
  amount_paise: number;
  currency: string;
  key_id: string;
}

// ── Client-side Analysis ──

export interface PendingGame {
  game_id: string;
  pgn: string;
  player_color: string;
}

export interface MoveEval {
  move_number: number;
  is_player_move: boolean;
  fen_before: string;
  move_uci: string;
  move_san: string;
  eval_before: number | null;
  eval_after: number | null;
  best_move_uci: string | null;
}

export interface AnalyzeResultsPayload {
  game_id: string;
  depth: number;
  moves: MoveEval[];
}

// ── Peer Comparison ──

export interface PeerMetric {
  metric: string;
  your_value: number;
  peer_average: number;
  difference_pct: number;
  suffix: string;
  verdict: string;
  key?: string;
  higher_is_better?: boolean | null;
}

export type PeerVerdict = "ahead" | "same" | "behind" | "not_enough";

export interface PeerRow {
  key: string;
  higher_is_better: boolean;
  your_value: number | null;
  peer_value: number;
  score: number | null;
  verdict: PeerVerdict;
}

export interface PeerBlock {
  band: string;
  band_low: number;
  band_high: number | null;
  rating: number;
  games: number;
  analyzed_games: number;
  source: "estimate";
  rows: PeerRow[];
  edge: string[];
  gap: string[];
}

export interface PeerComparisonReport {
  rating_band: string;
  avg_rating: number;
  games_analyzed: number;
  comparisons: PeerMetric[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  pool?: { platform: string; time_class: string } | null;
  peer?: PeerBlock | null;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  unfinished?: number;
  unmatched?: number;
  names?: string[];
  imported_ids?: string[];
  errors: string[];
}
