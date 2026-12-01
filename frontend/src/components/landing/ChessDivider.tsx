"use client";

interface ChessDividerProps {
  piece?: "king" | "knight" | "queen" | "rook";
  tag?: string;
  files?: boolean;
}

export default function ChessDivider({
  piece = "knight",
  tag,
  files = true,
}: ChessDividerProps) {
  return (
    <div className="relative z-20 my-6 sm:my-8 mx-auto max-w-5xl px-4 sm:px-6 select-none pointer-events-none">
      <div className="flex items-center justify-center gap-3 sm:gap-6">
        {/* Left Hairline & Squares */}
        <div className="flex-1 flex items-center gap-3">
          {/* Tapered Gradient Hairline */}
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#dfa868]/20 to-[#dfa868]/50" />

          {/* Faint Chess File Coordinates [a · b · c · d] */}
          {files && (
            <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-gray-500">
              <span className="text-[#dfa868]/60">a</span>
              <span className="text-gray-700">·</span>
              <span className="text-gray-400">b</span>
              <span className="text-gray-700">·</span>
              <span className="text-[#dfa868]/60">c</span>
              <span className="text-gray-700">·</span>
              <span className="text-gray-400">d</span>
            </div>
          )}

          {/* Alternating Mini Chessboard Squares */}
          <div className="hidden md:flex items-center gap-1 opacity-40">
            <div className="h-2 w-2 rounded-xs bg-[#dfa868]/60" />
            <div className="h-2 w-2 rounded-xs bg-white/10" />
            <div className="h-2 w-2 rounded-xs bg-[#dfa868]/60" />
            <div className="h-2 w-2 rounded-xs bg-white/10" />
          </div>
        </div>

        {/* Center Illuminated Chess Piece Medallion */}
        <div className="relative group shrink-0 pointer-events-auto">
          {/* Ambient Glow Halo */}
          <div className="absolute -inset-2 rounded-full bg-[#dfa868]/20 blur-md transition-all duration-300 group-hover:bg-[#dfa868]/30" />

          <div className="relative flex items-center gap-2.5 rounded-full border border-[#dfa868]/50 bg-gradient-to-b from-[#221a14] via-[#16110d] to-[#0c0907] px-3.5 py-1.5 shadow-[0_4px_20px_rgba(223,168,104,0.18)] backdrop-blur-md">
            {/* SVG Piece Icon */}
            <div className="flex h-5 w-5 items-center justify-center text-[#dfa868]">
              {piece === "king" && (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M12 2v3m-2-2h4m-7 8 2-3h6l2 3m-9 5h8m-9 3h10M5 19l1-8h12l1 8H5z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              )}
              {piece === "knight" && (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M19 19H5c.5-2 1-3 1.5-4C8 12 7.5 9 8.5 7c.8-1.5 2-2 3.5-2 .5 0 1 .2 1.5.5C14.5 4.5 16 5 17 6c1.5 1.5 1.5 3 .5 4.5-.5.8-.8 1.5-.5 2.5 1 2.5 1.5 4.5 2 6z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  <circle cx="13" cy="8" r="1" fill="currentColor" />
                </svg>
              )}
              {piece === "queen" && (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M5 19h14M6 19l-2-9 4.5 3L12 5l3.5 8L20 10l-2 9H6z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  <circle cx="4" cy="9" r="1" fill="currentColor" />
                  <circle cx="12" cy="4" r="1" fill="currentColor" />
                  <circle cx="20" cy="9" r="1" fill="currentColor" />
                </svg>
              )}
              {piece === "rook" && (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                  <path d="M5 20h14M6 20l1-10h10l1 10M6 6h12M6 6V4h3v2h2V4h2v2h2V4h3v2M7 10h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              )}
            </div>

            {/* Optional Small Tag Text */}
            {tag && (
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[#dfa868]">
                {tag}
              </span>
            )}
          </div>
        </div>

        {/* Right Hairline & Squares */}
        <div className="flex-1 flex items-center gap-3">
          {/* Alternating Mini Chessboard Squares */}
          <div className="hidden md:flex items-center gap-1 opacity-40">
            <div className="h-2 w-2 rounded-xs bg-white/10" />
            <div className="h-2 w-2 rounded-xs bg-[#dfa868]/60" />
            <div className="h-2 w-2 rounded-xs bg-white/10" />
            <div className="h-2 w-2 rounded-xs bg-[#dfa868]/60" />
          </div>

          {/* Faint Chess File Coordinates [e · f · g · h] */}
          {files && (
            <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-gray-500">
              <span className="text-[#dfa868]/60">e</span>
              <span className="text-gray-700">·</span>
              <span className="text-gray-400">f</span>
              <span className="text-gray-700">·</span>
              <span className="text-[#dfa868]/60">g</span>
              <span className="text-gray-700">·</span>
              <span className="text-gray-400">h</span>
            </div>
          )}

          {/* Tapered Gradient Hairline */}
          <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#dfa868]/20 to-[#dfa868]/50" />
        </div>
      </div>
    </div>
  );
}
