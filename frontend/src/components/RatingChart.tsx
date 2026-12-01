"use client";

import { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface RatingPoint {
  date: string;
  rating: number;
  platform: string;
  time_class: string;
}

interface Props {
  data: RatingPoint[];
}

const TIME_CLASS_COLORS: Record<string, string> = {
  rapid: "#dfa868",
  classical: "#e5b77e",
  blitz: "#38bdf8",
  bullet: "#f43f5e",
  daily: "#a855f7",
};

const PLATFORM_LABELS: Record<string, string> = {
  chesscom: "Chess.com",
  lichess: "Lichess",
};

export default function RatingChart({ data }: Props) {
  const platforms = useMemo(() => {
    return [...new Set(data.map((d) => d.platform))].sort();
  }, [data]);

  const [selectedPlatform, setSelectedPlatform] = useState<string>(() => {
    return platforms.includes("chesscom") ? "chesscom" : platforms[0] || "";
  });

  const timeClasses = useMemo(() => {
    return [...new Set(
      data.filter((d) => d.platform === selectedPlatform).map((d) => d.time_class)
    )].sort();
  }, [data, selectedPlatform]);

  const [selectedTimeClass, setSelectedTimeClass] = useState<string>(() => {
    const classes = [...new Set(
      data.filter((d) => d.platform === (platforms.includes("chesscom") ? "chesscom" : platforms[0] || "")).map((d) => d.time_class)
    )];
    return classes.includes("rapid") ? "rapid" : classes[0] || "";
  });

  // Reset time class when platform changes if current selection isn't available
  const activeTimeClass = timeClasses.includes(selectedTimeClass)
    ? selectedTimeClass
    : timeClasses.includes("rapid") ? "rapid" : timeClasses[0] || "";

  const chartData = useMemo(() => {
    return data
      .filter((d) => d.platform === selectedPlatform && d.time_class === activeTimeClass)
      .map((d) => {
        const dt = new Date(d.date);
        return {
          ...d,
          formattedDate: dt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          fullDate: dt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        };
      });
  }, [data, selectedPlatform, activeTimeClass]);

  const color = TIME_CLASS_COLORS[activeTimeClass] || "#dfa868";

  return (
    <div>
      {/* Platform and time filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        {/* Platform filter */}
        {platforms.length > 1 && (
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#080d14] border border-white/[0.08]">
            {platforms.map((p) => {
              const isActive = selectedPlatform === p;
              return (
                <button
                  key={p}
                  onClick={() => {
                    setSelectedPlatform(p);
                    const classes = [...new Set(
                      data.filter((d) => d.platform === p).map((d) => d.time_class)
                    )];
                    setSelectedTimeClass(classes.includes("rapid") ? "rapid" : classes[0] || "");
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] text-[#160f08] shadow-sm font-bold"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  {PLATFORM_LABELS[p] || p}
                </button>
              );
            })}
          </div>
        )}

        {/* Time class filter */}
        <div className="flex items-center gap-1.5">
          {timeClasses.map((tc) => {
            const isActive = activeTimeClass === tc;
            return (
              <button
                key={tc}
                onClick={() => setSelectedTimeClass(tc)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/40"
                    : "bg-[#080d14] border border-white/[0.08] text-gray-400 hover:text-white hover:bg-white/[0.03]"
                }`}
              >
                {tc}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full" style={{ minWidth: 0 }}>
        <ResponsiveContainer width="100%" height={260} minWidth={0}>
          <AreaChart
            data={chartData}
            margin={{ top: 12, right: 28, left: -14, bottom: 16 }}
          >
            <defs>
              <linearGradient id="ratingGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="95%" stopColor={color} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255, 255, 255, 0.05)"
              vertical={false}
            />
            <XAxis
              dataKey="formattedDate"
              stroke="rgba(255, 255, 255, 0.12)"
              tickLine={false}
              axisLine={{ stroke: "rgba(255, 255, 255, 0.1)" }}
              tick={{ fill: "#8b9baa", fontSize: 11 }}
              dy={10}
              minTickGap={25}
              height={36}
            />
            <YAxis
              stroke="rgba(255, 255, 255, 0.12)"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#8b9baa", fontSize: 11 }}
              dx={-4}
              domain={["dataMin - 30", "dataMax + 30"]}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-white/10 bg-[#090f17]/95 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
                      <div className="text-[11px] font-mono text-gray-400">
                        {item.fullDate || item.formattedDate}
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
              stroke={color}
              strokeWidth={2.5}
              fill="url(#ratingGradient)"
              activeDot={{
                r: 5,
                fill: color,
                stroke: "#080d14",
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
