"use client";

import React from "react";
import { BarChart3, Target, TrendingUp } from "lucide-react";

export function AuthHeroBanner() {
  return (
    <div className="hidden lg:flex flex-col max-w-lg xl:max-w-xl text-left select-none animate-fade-in">
      {/* Pill Badge */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/10 bg-[#0c131d]/60 backdrop-blur-md w-fit mb-6 shadow-sm">
        <BarChart3 className="w-3.5 h-3.5 text-[#dfa868]" />
        <span className="text-xs font-medium text-[#dfa868] tracking-wide">
          AI-Powered Chess Analysis
        </span>
      </div>

      {/* Main Headline */}
      <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] xl:text-[2.85rem] font-bold text-white tracking-tight leading-[1.18]">
        Study, Analyze and{" "}
        <span className="relative inline-block text-[#dfa868]">
          Improve Your Chess
          {/* Subtle curved golden wave underline */}
          <svg
            className="absolute -bottom-2 left-0 w-full h-2.5 text-[#dfa868]/75 pointer-events-none"
            viewBox="0 0 200 12"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M2 9C50 3 150 3 198 9"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </h2>

      {/* Paragraph Subtitle */}
      <p className="text-sm sm:text-base text-gray-400 mt-4 mb-8 leading-relaxed max-w-md">
        Track your games, find your mistakes, discover patterns, and level up with AI insights.
      </p>

      {/* Three Feature Highlights */}
      <div className="space-y-4 sm:space-y-5">
        {/* Feature 1: Game Analysis */}
        <div className="flex items-center gap-3.5 group">
          <div className="w-11 h-11 rounded-xl bg-[#1c140c]/80 border border-[#dfa868]/30 flex items-center justify-center shrink-0 shadow-inner group-hover:border-[#dfa868]/50 transition-colors">
            <BarChart3 className="w-5 h-5 text-[#dfa868]" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm sm:text-base">
              Game Analysis
            </h3>
            <p className="text-xs sm:text-sm text-gray-400">
              Get detailed insights into your moves
            </p>
          </div>
        </div>

        {/* Feature 2: Find Patterns */}
        <div className="flex items-center gap-3.5 group">
          <div className="w-11 h-11 rounded-xl bg-[#1c140c]/80 border border-[#dfa868]/30 flex items-center justify-center shrink-0 shadow-inner group-hover:border-[#dfa868]/50 transition-colors">
            <Target className="w-5 h-5 text-[#dfa868]" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm sm:text-base">
              Find Patterns
            </h3>
            <p className="text-xs sm:text-sm text-gray-400">
              Discover strengths and weaknesses
            </p>
          </div>
        </div>

        {/* Feature 3: Track Progress */}
        <div className="flex items-center gap-3.5 group">
          <div className="w-11 h-11 rounded-xl bg-[#1c140c]/80 border border-[#dfa868]/30 flex items-center justify-center shrink-0 shadow-inner group-hover:border-[#dfa868]/50 transition-colors">
            <TrendingUp className="w-5 h-5 text-[#dfa868]" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm sm:text-base">
              Track Progress
            </h3>
            <p className="text-xs sm:text-sm text-gray-400">
              Measure your improvement over time
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
