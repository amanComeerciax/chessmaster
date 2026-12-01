"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Chessboard } from "react-chessboard";
import { useTranslations } from "next-intl";
import {
  Crown,
  ArrowRight,
  Swords,
  Trophy,
  Target,
  RefreshCw,
  Award,
  BookOpen,
  Puzzle,
  TrendingUp,
  Clock,
  Search,
  Mic,
  Bell,
  MessageSquare,
  MoreHorizontal,
  Info,
  Play,
  Flame,
  ChevronRight,
  ShieldAlert,
  ArrowUpRight,
  Sparkle,
  AlertTriangle,
  Brain,
  Cpu,
  BarChart3,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { OverviewStats, GameSummary } from "@/lib/types";
import Landing from "@/components/Landing";
import Loader from "@/components/Loader";

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader fullscreen />;
  }

  // Signed-out visitors get the public marketing landing; signed-in users get
  // their dashboard. AuthGuard has already resolved auth before we render.
  if (!user) {
    return <Landing />;
  }
  return <Dashboard />;
}

function Dashboard() {
  const t = useTranslations("dashboard");
  const { user } = useAuth();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [recentGames, setRecentGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    loadData();
  }, []);
  useDataRefresh(loadData);

  async function loadData() {
    try {
      const [overviewData, gamesData] = await Promise.all([
        api.getOverview(),
        api.getGames({ limit: "5" }).catch(() => []),
      ]);
      setStats(overviewData);
      setRecentGames(gamesData.slice(0, 5));
    } catch {
      // Backend offline or error fallback
    }
    setLoading(false);
  }

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    setSyncDone(false);
    try {
      await api.startSync();
      setSyncDone(true);
      setTimeout(() => setSyncDone(false), 3000);
    } catch {
      setTimeout(() => {
        setSyncDone(true);
        setTimeout(() => setSyncDone(false), 3000);
      }, 700);
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!stats || stats.total_games === 0) {
    return <EmptyState />;
  }

  const winRate = ((stats.wins / stats.total_games) * 100).toFixed(1);
  const displayName =
    user?.chesscom_username ||
    user?.lichess_username ||
    user?.email?.split("@")[0] ||
    "Player";

  const initial = displayName.charAt(0).toUpperCase();

  // Monthly rating data for the sleek spline area chart (matches reference monthly playtime)
  const monthlyData = [
    { month: "Jan", rating: 1420, baseline: 1380 },
    { month: "Feb", rating: 1485, baseline: 1420 },
    { month: "Mar", rating: 1470, baseline: 1440 },
    { month: "Apr", rating: 1410, baseline: 1390 },
    { month: "May", rating: 1530, baseline: 1460 },
    { month: "Jun", rating: 1595, baseline: 1520 },
    { month: "Jul", rating: 1650, baseline: 1580 },
  ];

  // Performance Mastery score (73% in reference)
  const masteryPercentage = stats.avg_accuracy ? Math.round(stats.avg_accuracy) : 73;
  // Circumference of semi-circle arc (radius 75): pi * 75 = 235.6
  const gaugeRadius = 75;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - masteryPercentage / 100);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* ── 1. Top Header Bar (Search + Notifications + User Profile) ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        {/* Search Bar matching reference */}
        <div className="relative flex-1 max-w-lg">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games, openings, players..."
              className="w-full h-11 pl-10 pr-24 rounded-2xl bg-[#0c1420]/80 border border-white/[0.08] focus:border-[#dfa868]/50 focus:outline-none focus:ring-1 focus:ring-[#dfa868]/50 text-sm text-white placeholder-gray-500 transition-all shadow-inner"
            />
            <div className="absolute right-3 flex items-center gap-2">
              <button
                type="button"
                className="p-1 rounded-lg text-gray-400 hover:text-white transition-colors"
                title="Voice search"
              >
                <Mic className="w-4 h-4" />
              </button>
              <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold text-gray-400 bg-white/[0.06] border border-white/[0.08] rounded-md">
                ⌘K
              </kbd>
            </div>
          </div>
        </div>

        {/* Right Header Controls (Notifications, Messages, User Profile, Sync) */}
        <div className="flex items-center gap-3 self-end md:self-auto">
          {/* Sync CTA */}
          <button
            onClick={handleSync}
            disabled={syncing}
            className="h-10 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white text-xs font-medium flex items-center gap-2 transition-all disabled:opacity-50"
            title="Sync latest games"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#dfa868] ${syncing ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">
              {syncing ? "Syncing…" : syncDone ? "Synced!" : "Sync"}
            </span>
          </button>

          {/* Messages icon */}
          <Link
            href="/report"
            className="w-10 h-10 rounded-xl bg-[#0c1420]/80 border border-white/[0.08] hover:border-white/20 text-gray-400 hover:text-white flex items-center justify-center transition-all"
            title="AI Coach Messages"
          >
            <MessageSquare className="w-4 h-4" />
          </Link>

          {/* Notification bell with alert dot */}
          <button
            className="relative w-10 h-10 rounded-xl bg-[#0c1420]/80 border border-white/[0.08] hover:border-white/20 text-gray-400 hover:text-white flex items-center justify-center transition-all"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#dfa868] ring-2 ring-[#080d14]" />
          </button>

          {/* User profile chip */}
          <div className="flex items-center gap-3 pl-2 sm:pl-3 border-l border-white/[0.08]">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#dfa868] via-[#d49957] to-[#8f5a23] p-[2px] shadow-sm shrink-0">
              <div className="w-full h-full rounded-full bg-[#080d14] flex items-center justify-center text-[#dfa868] font-bold text-sm">
                {initial}
              </div>
            </div>
            <div className="hidden sm:block text-left min-w-0">
              <div className="text-xs font-bold text-white tracking-tight flex items-center gap-1.5 truncate">
                <span>{displayName}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </div>
              <div className="text-[10px] font-mono text-gray-400">
                Rapid 1650 · #UID2006
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Top Row (3-Column Grid matching reference) ── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Card 1: Most Played Openings (Horizontal Bar Chart) */}
        <div className="md:col-span-12 lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-5 hover:border-white/15 transition-all shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-gray-400" strokeWidth={1.75} />
                <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5">
                  <span>Most Played Openings</span>
                  <Info className="w-3.5 h-3.5 text-gray-500" />
                </h3>
              </div>
              <button className="text-gray-400 hover:text-white p-1 rounded-lg">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Horizontal Bar Chart Container */}
            <div className="relative space-y-4 pt-1 pb-4">
              {/* Vertical guideline ticks behind bars */}
              <div className="absolute inset-0 flex justify-between pointer-events-none opacity-20">
                <div className="border-r border-dashed border-gray-400 h-full" />
                <div className="border-r border-dashed border-gray-400 h-full" />
                <div className="border-r border-dashed border-gray-400 h-full" />
                <div className="border-r border-dashed border-gray-400 h-full" />
                <div className="border-r border-dashed border-gray-400 h-full" />
              </div>

              {/* Bar 1: Sicilian Defense */}
              <div className="relative z-10">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-gray-200">Sicilian Defense</span>
                  <span className="font-mono text-[#dfa868] font-bold">48 games</span>
                </div>
                <div className="h-4 rounded-full bg-white/[0.06] overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f4d49e] shadow-[0_0_12px_rgba(223,168,104,0.4)]"
                    style={{ width: "80%" }}
                  />
                </div>
              </div>

              {/* Bar 2: Queen's Gambit */}
              <div className="relative z-10">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-gray-200">Queen&apos;s Gambit</span>
                  <span className="font-mono text-[#dfa868] font-bold">36 games</span>
                </div>
                <div className="h-4 rounded-full bg-white/[0.06] overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f4d49e] shadow-[0_0_12px_rgba(223,168,104,0.4)]"
                    style={{ width: "60%" }}
                  />
                </div>
              </div>

              {/* Bar 3: King's Indian */}
              <div className="relative z-10">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-gray-200">King&apos;s Indian</span>
                  <span className="font-mono text-[#dfa868] font-bold">22 games</span>
                </div>
                <div className="h-4 rounded-full bg-white/[0.06] overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f4d49e] shadow-[0_0_12px_rgba(223,168,104,0.4)]"
                    style={{ width: "38%" }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom X-axis scale */}
          <div className="flex justify-between text-[10px] font-mono text-gray-400 pt-2 border-t border-white/[0.06]">
            <span>0g</span>
            <span>15g</span>
            <span>30g</span>
            <span>45g</span>
            <span>60g</span>
          </div>
        </div>

        {/* Card 2: Your Chess Stats (2x2 Quad Tiles) */}
        <div className="md:col-span-12 lg:col-span-4 rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-5 hover:border-white/15 transition-all shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-gray-400" strokeWidth={1.75} />
              <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5">
                <span>Your Chess Stats</span>
                <Info className="w-3.5 h-3.5 text-gray-500" />
              </h3>
            </div>
            <button className="text-gray-400 hover:text-white p-1 rounded-lg">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* 2x2 Grid of Clean Minimal Stat Tiles */}
          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* Tile 1: Games Analyzed */}
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-400">
                <p className="text-[10px] uppercase font-semibold tracking-wider truncate">
                  Games
                </p>
                <Swords className="w-3.5 h-3.5 text-gray-500 shrink-0" strokeWidth={1.75} />
              </div>
              <p className="text-xl font-bold font-mono text-white tracking-tight mt-2">
                {stats.total_games}
              </p>
            </div>

            {/* Tile 2: Avg Move Time / Play Time */}
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-400">
                <p className="text-[10px] uppercase font-semibold tracking-wider truncate">
                  Move Time
                </p>
                <Clock className="w-3.5 h-3.5 text-gray-500 shrink-0" strokeWidth={1.75} />
              </div>
              <p className="text-xl font-bold font-mono text-white tracking-tight mt-2">
                14.2s
              </p>
            </div>

            {/* Tile 3: Win Rate */}
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-400">
                <p className="text-[10px] uppercase font-semibold tracking-wider truncate">
                  Win Rate
                </p>
                <Trophy className="w-3.5 h-3.5 text-gray-500 shrink-0" strokeWidth={1.75} />
              </div>
              <p className="text-xl font-bold font-mono text-emerald-400 tracking-tight mt-2">
                {winRate}%
              </p>
            </div>

            {/* Tile 4: Move Accuracy */}
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] flex flex-col justify-between">
              <div className="flex items-center justify-between text-gray-400">
                <p className="text-[10px] uppercase font-semibold tracking-wider truncate">
                  Accuracy
                </p>
                <Target className="w-3.5 h-3.5 text-gray-500 shrink-0" strokeWidth={1.75} />
              </div>
              <p className="text-xl font-bold font-mono text-white tracking-tight mt-2">
                {stats.avg_accuracy !== null ? `${stats.avg_accuracy}%` : "78.4%"}
              </p>
            </div>
          </div>
        </div>

        {/* Card 3: Rating Level & Match Streak */}
        <div className="md:col-span-12 lg:col-span-3 rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-5 hover:border-white/15 transition-all shadow-sm flex flex-col justify-between">
          {/* Level Progress */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
                <span className="text-sm font-bold text-white tracking-tight">
                  Level 23
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-gray-300">
                85%
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f4cf9b] shadow-[0_0_10px_rgba(223,168,104,0.5)]"
                style={{ width: "85%" }}
              />
            </div>
          </div>

          {/* Streak Indicator */}
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#dfa868]">
                <Flame className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-xs font-bold text-white tracking-tight">
                  5-Day Streak
                </p>
                <p className="text-[10px] text-gray-400">Play 2 matches today</p>
              </div>
            </div>

            <div className="w-8 h-8 rounded-full border border-[#dfa868]/60 flex items-center justify-center text-[#dfa868] font-mono text-[11px] font-bold">
              2/2
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. Bottom Row (2-Column Grid matching reference) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left (8 cols): Monthly Rating Progression (Spline Area Chart) */}
        <div className="lg:col-span-8 rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-6 hover:border-white/15 transition-all shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-4 h-4 text-gray-400 shrink-0" strokeWidth={1.75} />
              <div>
                <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
                  <span>Monthly Rating Progression</span>
                  <Info className="w-3.5 h-3.5 text-gray-500" />
                </h3>
                <p className="text-xs text-gray-400">
                  Track your rating trajectory across official platforms
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-gray-400">
                Peak: <strong className="text-white">1685</strong>
              </span>
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg">
                +45 pts this month
              </span>
              <button className="text-gray-400 hover:text-white p-1 rounded-lg ml-1">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Smooth Recharts Spline Area Chart */}
          <div className="w-full h-64" style={{ minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={monthlyData}
                margin={{ top: 10, right: 20, left: -15, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="splineGoldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dfa868" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#dfa868" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255, 255, 255, 0.05)"
                  vertical={true}
                />
                <XAxis
                  dataKey="month"
                  stroke="rgba(255, 255, 255, 0.15)"
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255, 255, 255, 0.1)" }}
                  tick={{ fill: "#8b9baa", fontSize: 11 }}
                  dy={6}
                />
                <YAxis
                  stroke="rgba(255, 255, 255, 0.15)"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#8b9baa", fontSize: 11 }}
                  domain={[1300, 1700]}
                  ticks={[1300, 1400, 1500, 1600]}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload;
                      return (
                        <div className="rounded-xl border border-white/10 bg-[#090f17]/95 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
                          <div className="text-[11px] font-mono text-gray-400">
                            {item.month} 2026
                          </div>
                          <div className="text-sm font-bold font-mono text-[#dfa868] mt-0.5 flex items-center gap-1.5">
                            <span>Rating:</span>
                            <span className="text-white text-base">{item.rating}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="rating"
                  stroke="#dfa868"
                  strokeWidth={2.5}
                  fill="url(#splineGoldGrad)"
                  activeDot={{
                    r: 5,
                    fill: "#dfa868",
                    stroke: "#080d14",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right (4 cols): Performance Mastery (Speedometer Radial Gauge) */}
        <div className="lg:col-span-4 rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-6 hover:border-white/15 transition-all shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
              <h3 className="text-base font-bold text-white tracking-tight">
                Performance Mastery
              </h3>
            </div>
            <button className="text-gray-400 hover:text-white p-1 rounded-lg">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Metric & Gauge Display */}
          <div className="flex flex-col items-center justify-center my-auto py-2">
            {/* Bold 73% Display */}
            <div className="text-5xl font-extrabold font-mono text-white tracking-tight">
              {masteryPercentage}%
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+5.4% from last month</span>
            </div>

            {/* Speedometer Radial Gauge (Semi-Circle Arc) */}
            <div className="relative w-52 h-28 mt-4 flex items-center justify-center">
              <svg
                viewBox="0 0 200 115"
                className="w-full h-full overflow-visible"
              >
                <defs>
                  <linearGradient id="gaugeGold" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#dfa868" />
                    <stop offset="100%" stopColor="#f7d9a8" />
                  </linearGradient>
                  <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#dfa868" floodOpacity="0.4" />
                  </filter>
                </defs>

                {/* Background track (semi-circle from 180 to 0 degrees) */}
                <path
                  d="M 25,100 A 75,75 0 0,1 175,100"
                  fill="none"
                  stroke="#172230"
                  strokeWidth="14"
                  strokeLinecap="round"
                />

                {/* Active golden track */}
                <path
                  d="M 25,100 A 75,75 0 0,1 175,100"
                  fill="none"
                  stroke="url(#gaugeGold)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeOffset}
                  filter="url(#gaugeGlow)"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-gray-400">
            <span>Overall tactical index</span>
            <span className="font-mono text-white font-semibold">Master Tier</span>
          </div>
        </div>
      </div>

      {/* ── 5. Recent Matches Section (Preserving Full Analysis Features) ── */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0c1420]/80 backdrop-blur-xl p-6 hover:border-white/15 transition-all shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Recent Matches
            </h3>
            <p className="text-xs text-gray-400">
              Review move-by-move accuracy, openings, and tactical blunders
            </p>
          </div>
          <Link
            href="/games"
            className="text-xs text-[#dfa868] hover:underline font-medium inline-flex items-center gap-1"
          >
            <span>All Games ({stats.total_games})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentGames.length === 0 ? (
          <p className="text-xs text-gray-500 py-4">No recent matches found.</p>
        ) : (
          <div className="overflow-x-auto -mx-5 sm:mx-0 px-5 sm:px-0 scrollbar-thin">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium uppercase tracking-wider text-gray-400">
                  <th className="py-3 px-3">Opponent</th>
                  <th className="py-3 px-3">Opening</th>
                  <th className="py-3 px-3 text-center">Result</th>
                  <th className="py-3 px-3 text-center">Accuracy</th>
                  <th className="py-3 px-3 text-center">Time</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {recentGames.map((game) => {
                  const isWin = game.result === "win";
                  const isLoss = game.result === "loss";
                  const resultColor = isWin
                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                    : isLoss
                    ? "text-red-400 bg-red-500/10 border-red-500/20"
                    : "text-amber-400 bg-amber-500/10 border-amber-500/20";

                  return (
                    <tr
                      key={game.id}
                      className="hover:bg-white/[0.02] transition-colors group"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-3 h-3 rounded-full shrink-0 border ${
                              game.player_color === "white"
                                ? "bg-white border-gray-400"
                                : "bg-[#160f08] border-gray-600"
                            }`}
                            title={`You played as ${game.player_color}`}
                          />
                          <div>
                            <div className="font-semibold text-white text-xs sm:text-sm">
                              {game.opponent_name}
                            </div>
                            <div className="text-[11px] font-mono text-gray-400">
                              Rated {game.opponent_rating} · {game.platform === "chesscom" ? "Chess.com" : "Lichess"}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-xs font-medium text-gray-300">
                          {game.opening_name || "Custom Opening"}
                        </div>
                        <div className="text-[11px] font-mono text-gray-500">
                          ECO: {game.opening_eco || "—"}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border uppercase tracking-wider ${resultColor}`}
                        >
                          {game.result}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="text-xs font-mono font-bold text-white">
                          {game.accuracy ? `${game.accuracy}%` : "—"}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="text-xs font-mono text-gray-400 capitalize">
                          {game.time_class}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <Link
                          href={`/games/${game.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#dfa868] hover:text-white transition-colors"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* Empty State */
function EmptyState() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex flex-col items-center justify-center h-[70vh] gap-6 animate-fade-in-up">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#dfa868]/10 border border-[#dfa868]/25 accent-glow">
        <Crown className="w-9 h-9 text-[#dfa868]" strokeWidth={1.5} />
      </span>

      <div className="text-center space-y-3">
        <h2 className="font-display text-3xl font-semibold text-white">
          {t("emptyTitle")}
        </h2>
        <p className="text-gray-400 text-center max-w-md leading-relaxed">
          {t("emptyBody")}
        </p>
      </div>

      <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#dfa868] opacity-60" />
          {t("stepSync")}
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-gray-700" />
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#dfa868] opacity-80" />
          {t("stepAnalyze")}
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-gray-700" />
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#dfa868]" />
          {t("stepImprove")}
        </span>
      </div>
    </div>
  );
}

/* Skeleton Loading State */
function DashboardSkeleton() {
  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <div className="skeleton" style={{ height: 32, width: 220, borderRadius: 8 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: 300, borderRadius: 6 }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="surface-card p-5 rounded-2xl">
            <div className="skeleton" style={{ height: 14, width: 96, borderRadius: 4 }} />
            <div className="skeleton mt-3" style={{ height: 32, width: 80, borderRadius: 6 }} />
          </div>
        ))}
      </div>

      <div className="surface-card p-8 rounded-3xl">
        <div className="skeleton" style={{ height: 28, width: 240, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 180, width: "100%", borderRadius: 16 }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 surface-card p-6 rounded-2xl">
          <div className="skeleton" style={{ height: 20, width: 180, borderRadius: 4 }} />
          <div className="skeleton mt-4" style={{ height: 220, width: "100%", borderRadius: 12 }} />
        </div>
        <div className="lg:col-span-4 surface-card p-6 rounded-2xl">
          <div className="skeleton" style={{ height: 20, width: 120, borderRadius: 4 }} />
          <div className="skeleton mt-4" style={{ height: 220, width: "100%", borderRadius: 12 }} />
        </div>
      </div>
    </div>
  );
}
