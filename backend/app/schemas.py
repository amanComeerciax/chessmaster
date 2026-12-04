from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class SyncStatus(BaseModel):
    status: str  # idle/syncing/done/error
    games_fetched: int = 0
    message: str = ""


class GameSummary(BaseModel):
    id: str
    platform: str
    player_color: str
    time_class: str
    result: str
    result_detail: str | None
    player_rating: int
    opponent_rating: int
    opponent_name: str
    opening_eco: str | None
    opening_name: str | None
    num_moves: int
    played_at: datetime
    platform_accuracy: float | None
    accuracy: float | None = None
    accuracy_source: Literal["chessint", "platform"] | None = None
    is_analyzed: bool = False
    review_flag: Literal["threw_win", "comeback"] | None = None

    class Config:
        from_attributes = True


class MoveAnalysisOut(BaseModel):
    move_number: int
    is_player_move: bool
    fen_before: str
    move_uci: str
    move_san: str
    eval_before: float | None
    eval_after: float | None
    best_move_uci: str | None
    best_move_san: str | None
    centipawn_loss: float
    classification: str
    game_phase: str
    time_remaining: float | None
    tactical_motifs: list[str] | None

    class Config:
        from_attributes = True


class MistakeOut(BaseModel):
    """Canonical payload for a single surfaced move (UX overhaul spec §4)."""

    move_analysis_id: int
    game_id: str
    move_number: int
    player_color: str
    fen_before: str
    move_uci: str
    move_san: str
    best_move_uci: str | None
    best_move_san: str | None
    # Derived (not stored): best move of the next ply = opponent's refutation.
    refutation_uci: str | None
    eval_before: float | None
    eval_after: float | None
    centipawn_loss: float
    classification: str
    game_phase: str
    tactical_motifs: list[str]
    # Approximate: previous own-move clock minus this clock, clamped >= 0
    # (increment is unknown). None when either clock is missing.
    time_spent: float | None = None
    time_remaining: float | None = None
    opponent: str | None
    played_at: datetime | None

    class Config:
        from_attributes = True


class GameDetail(BaseModel):
    id: str
    platform: str
    pgn: str
    player_color: str
    time_class: str
    result: str
    player_rating: int
    opponent_rating: int
    opponent_name: str
    opening_eco: str | None
    opening_name: str | None
    played_at: datetime
    accuracy: float | None = None
    accuracy_source: Literal["chessint", "platform"] | None = None
    moves: list[MoveAnalysisOut] = []

    class Config:
        from_attributes = True


class AnalyzeStatus(BaseModel):
    status: str
    total: int = 0
    completed: int = 0
    current_game: str | None = None


class RatingEstimate(BaseModel):
    platform: str
    time_class: str
    current_rating: int
    fide_estimate: int


class OverviewStats(BaseModel):
    total_games: int
    wins: int
    losses: int
    draws: int
    platforms: dict[str, int]
    avg_accuracy: float | None
    accuracy_games: int = 0
    rating_history: list[dict]
    rating_estimates: list[RatingEstimate] = []


class OpeningNode(BaseModel):
    eco: str
    name: str
    games: int
    wins: int
    losses: int
    draws: int
    avg_cpl: float | None
    color: str | None = None
    sample_moves_san: list[str] = []
    first_mistake: MistakeOut | None = None


class ExamplePositionOut(MistakeOut):
    """MistakeOut plus legacy keys still read by the AI coach prompt (removed in phase 17)."""

    side_to_move: str | None = None
    fullmove: int | None = None
    fen: str | None = None
    player_move: str | None = None
    best_move: str | None = None
    date: str | None = None


class PatternReport(BaseModel):
    opening_stats: list[OpeningNode]
    worst_openings: list[OpeningNode]
    phase_accuracy: dict[str, float]
    phase_blunder_rate: dict[str, float]
    missed_tactics: dict[str, int]
    blunder_rate_normal: float
    blunder_rate_time_trouble: float
    white_stats: dict[str, float]
    black_stats: dict[str, float]
    endgame_conversion_rate: float
    blunder_by_move_bucket: dict[str, float]
    example_positions: list[ExamplePositionOut]
    motif_examples: dict[str, MistakeOut] = {}
    games_analyzed: int = 0


class WeaknessInputs(BaseModel):
    """Subset of PatternReport read by frontend/src/lib/weaknessHeadline.ts."""

    phase_accuracy: dict[str, float]
    missed_tactics: dict[str, int]
    blunder_rate_normal: float
    blunder_rate_time_trouble: float
    white_stats: dict[str, float]
    black_stats: dict[str, float]
    endgame_conversion_rate: float
    games_analyzed: int = 0


class FocusOut(BaseModel):
    weakness: WeaknessInputs | None
    mistake: MistakeOut | None
    mistake_window_days: int | None
    puzzles_due: int
    games_analyzed: int
    latest_game_id: str | None = None


class ReportPriorityOut(BaseModel):
    title: str
    why: str
    action_key: str
    example: MistakeOut | None = None


class ReportOut(BaseModel):
    id: int
    generated_at: datetime
    games_count: int
    report_text: str
    report_json: dict
    priorities: list[ReportPriorityOut] = []
    locale: str = "en"
    positions: dict[str, MistakeOut] = {}

    class Config:
        from_attributes = True


class PuzzleOut(BaseModel):
    id: int
    move_analysis_id: int
    fen: str
    best_move_uci: str
    best_move_san: str
    player_move_san: str
    centipawn_loss: float
    game_phase: str
    tactical_motifs: list[str]
    game_id: str
    opponent: str
    played_at: datetime | None
    attempts: int
    successes: int
    player_move_uci: str | None = None
    refutation_uci: str | None = None
    eval_before: float | None = None
    eval_after: float | None = None
    move_number: int | None = None
    player_color: str | None = None


class PuzzleSubmit(BaseModel):
    move_uci: str


class PuzzleResult(BaseModel):
    correct: bool
    best_move_uci: str
    best_move_san: str
    player_move_san: str
    centipawn_loss: float


class PuzzleStats(BaseModel):
    total_puzzles: int
    attempted: int
    mastered: int  # success rate >= 80% and attempts >= 3
    due_for_review: int
    accuracy: float  # overall success rate
    by_phase: dict[str, int]  # puzzle count by game phase
    by_motif: dict[str, int]  # puzzle count by tactical motif


class StreakStats(BaseModel):
    max_win_streak: int
    max_loss_streak: int
    avg_win_streak: float
    avg_loss_streak: float
    total_win_streaks: int
    total_loss_streaks: int


class StreakBlunderData(BaseModel):
    blunder_rate: float
    games: int
    total_moves: int
    blunders: int


class SessionGame(BaseModel):
    game_id: str | None = None
    game_number: int
    result: str
    rating: int
    blunder_rate: float
    big_mistakes: int = 0
    cumulative_losses: int


class SessionSummary(BaseModel):
    date: str
    game_count: int
    wins: int
    losses: int
    rating_change: int
    games: list[SessionGame]
    worst_move: MistakeOut | None = None


class RatingDrop(BaseModel):
    date: str
    games_in_session: int
    rating_drop: int
    peak_rating: int
    low_rating: int
    losses: int


class LossBucket(BaseModel):
    losses_before: str  # "0" | "1" | "2" | "3+"
    games: int
    big_mistakes: int
    per_game: float


class TiltReport(BaseModel):
    streaks: StreakStats
    blunder_by_losing_streak: dict[str, StreakBlunderData]
    sessions: list[SessionSummary]
    rating_drops: list[RatingDrop]
    recommendations: list[str]
    by_losses: list[LossBucket] = []
    stop_after: int | None = None
    multiplier: float | None = None
    tilt_verdict: str = "not_enough"  # "stop" | "no_effect" | "not_enough"


# ── Scouting ──

class ScoutRequest(BaseModel):
    opponent_username: str
    platform: str  # "chesscom" or "lichess"
    max_games: int = 100


class OpponentProfile(BaseModel):
    username: str
    platform: str
    games_analyzed: int
    rating: int
    latest_rating: int | None = None
    white_win_rate: float
    black_win_rate: float
    favorite_time_class: str


class YourRecord(BaseModel):
    games: int = 0
    wins: int = 0
    draws: int = 0
    losses: int = 0
    score_pct: float | None = None


class OpponentOpening(BaseModel):
    eco: str
    name: str
    games: int
    wins: int
    losses: int
    draws: int
    frequency_pct: float
    sample_moves_san: list[str] = []
    your_record: YourRecord = YourRecord()


class CrossReferenceEntry(BaseModel):
    eco: str
    name: str
    opponent_plays_pct: float
    your_games: int
    your_win_rate: float | None


class CrossReference(BaseModel):
    your_record_vs_their_white_openings: list[CrossReferenceEntry]
    your_record_vs_their_black_openings: list[CrossReferenceEntry]


class FirstMove(BaseModel):
    move: str
    games: int
    pct: float


class FirstMoves(BaseModel):
    white: list[FirstMove] = []


class PlanItem(BaseModel):
    kind: Literal["expect", "avoid", "none"] = "none"
    eco: str = ""
    name: str = ""


class ScoutPlan(BaseModel):
    as_white: PlanItem = PlanItem()
    as_black: PlanItem = PlanItem()


class ScoutReport(BaseModel):
    status: Literal["ok", "not_found", "no_games", "unavailable"] = "ok"
    opponent: OpponentProfile
    opponent_white_openings: list[OpponentOpening]
    opponent_black_openings: list[OpponentOpening]
    cross_reference: CrossReference
    recommendations: list[str]
    first_moves: FirstMoves = FirstMoves()
    plan: ScoutPlan = ScoutPlan()


# ── Endgame ──

class EndgameOverall(BaseModel):
    games_with_endgame: int
    avg_endgame_cpl: float


class EndgameTypeStats(BaseModel):
    type: str
    games: int
    had_advantage: int
    converted: int
    failed: int
    conversion_rate: float | None
    avg_cpl: float
    total_blunders: int


class EndgameFailure(BaseModel):
    game_id: str
    endgame_type: str
    result: str
    entering_eval: float
    avg_cpl: float
    blunders: int
    opponent: str
    played_at: str
    fen: str


class EndgameReport(BaseModel):
    overall: EndgameOverall
    by_type: list[EndgameTypeStats]
    worst_games: list[EndgameFailure]
    recommendations: list[str]


# ── Rating Predictor ──

class RatingTrajectory(BaseModel):
    current_rating: int
    starting_rating: int
    total_change: int
    days_tracked: int
    games_played: int
    rate_per_month: float
    recent_momentum: float
    peak_rating: int
    valley_rating: int
    recent_win_rate: float


class RatingMilestone(BaseModel):
    target_rating: int
    months_away: float
    projected_date: str


class MonthlyPerformance(BaseModel):
    month: str
    games: int
    wins: int
    losses: int
    draws: int
    win_rate: float
    avg_rating: int
    peak_rating: int
    rating_change: int


class CplTrend(BaseModel):
    month: str
    avg_cpl: float
    moves: int


class WeaknessTrends(BaseModel):
    opening_cpl: list[CplTrend]
    middlegame_cpl: list[CplTrend]
    endgame_cpl: list[CplTrend]


class OutlookPool(BaseModel):
    platform: str
    time_class: str


class OutlookMilestone(BaseModel):
    target_rating: int
    projected_date: str
    date_early: str | None = None
    date_late: str | None = None


class OutlookPoint(BaseModel):
    date: str
    rating: int


class ProjectionPoint(BaseModel):
    date: str
    rating: int
    low: int
    high: int


class RatingOutlook(BaseModel):
    pool: OutlookPool
    games: int
    days: int
    current_rating: int
    rate_per_month: float | None = None
    rate_low: float | None = None
    rate_high: float | None = None
    verdict: str
    stale: bool = False
    next_milestone: OutlookMilestone | None = None
    history: list[OutlookPoint] = []
    projection: list[ProjectionPoint] = []
    monthly: list[MonthlyPerformance] = []
    recent_win_rate: float | None = None


class PhaseTrend(BaseModel):
    phase: str
    trend: str
    recent_moves: int
    prior_moves: int


class RatingPredictionReport(BaseModel):
    trajectory: RatingTrajectory
    milestones: list[RatingMilestone]
    weakness_trends: WeaknessTrends
    monthly_performance: list[MonthlyPerformance]
    recommendations: list[str]
    outlook: RatingOutlook | None = None
    phase_trends: list[PhaseTrend] = []
    stuck_phase: str | None = None


# ── Digest ──

class DigestSummary(BaseModel):
    total_games: int
    wins: int
    losses: int
    draws: int
    win_rate: float
    rating_start: int
    rating_end: int
    rating_change: int


class DigestAccuracy(BaseModel):
    avg_cpl: float
    blunders: int
    mistakes: int
    missed_tactics: int
    accuracy: float | None = None
    accuracy_games: int = 0
    analyzed_games: int = 0
    big_mistakes: int = 0
    big_mistakes_per_game: float | None = None


class DigestOpening(BaseModel):
    eco: str
    name: str
    games: int
    wins: int
    losses: int
    draws: int = 0


class DigestImprovement(BaseModel):
    has_comparison: bool
    win_rate_change: float = 0
    cpl_change: float = 0
    games_change: int = 0
    prev_win_rate: float = 0
    prev_avg_cpl: float = 0
    prev_wins: int = 0
    wins_change: int = 0
    prev_accuracy: float | None = None
    accuracy_change: float | None = None
    prev_big_mistakes_per_game: float | None = None
    big_mistakes_per_game_change: float | None = None


class DigestHighlight(BaseModel):
    type: str
    game_id: str
    description: str


class DigestReport(BaseModel):
    period_days: int
    period_start: str
    period_end: str
    summary: DigestSummary
    openings: list[DigestOpening]
    accuracy: DigestAccuracy
    improvement: DigestImprovement
    highlights: list[DigestHighlight]
    mistake: MistakeOut | None = None
    best: MistakeOut | None = None
    digest_text: str


# ── Analysis Ingest (client-side Stockfish) ──

class MoveEval(BaseModel):
    move_number: int
    is_player_move: Literal[0, 1]
    fen_before: str
    move_uci: str
    move_san: str
    eval_before: float | None = None
    eval_after: float | None = None
    best_move_uci: str | None = None


class AnalyzeResultsIn(BaseModel):
    game_id: str
    depth: int
    moves: list[MoveEval]


# ── Peer Comparison ──

class PeerMetric(BaseModel):
    metric: str
    your_value: float
    peer_average: float
    difference_pct: float
    suffix: str
    verdict: str
    key: str = ""
    higher_is_better: bool | None = None


class PeerRow(BaseModel):
    key: str
    higher_is_better: bool
    your_value: float | None = None
    peer_value: float
    score: float | None = None
    verdict: str  # ahead / same / behind / not_enough


class PeerPool(BaseModel):
    platform: str
    time_class: str


class PeerBlock(BaseModel):
    band: str
    band_low: int
    band_high: int | None = None
    rating: int
    games: int
    analyzed_games: int
    source: str = "estimate"
    rows: list[PeerRow]
    edge: list[str] = []
    gap: list[str] = []


class PeerComparisonReport(BaseModel):
    rating_band: str
    avg_rating: int
    games_analyzed: int
    comparisons: list[PeerMetric]
    strengths: list[str]
    weaknesses: list[str]
    recommendations: list[str]
    pool: PeerPool | None = None
    peer: PeerBlock | None = None
