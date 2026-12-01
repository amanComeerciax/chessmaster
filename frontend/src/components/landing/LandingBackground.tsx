"use client";

export default function LandingBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
      {/* 1. Subtle Chess Grid Mesh with Radial Mask */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `
            linear-gradient(to right, #dfa868 1px, transparent 1px),
            linear-gradient(to bottom, #dfa868 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 35%, black 40%, transparent 95%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 35%, black 40%, transparent 95%)",
        }}
      />

      {/* 2. Ambient Warm Radial Glow Orbs */}
      {/* Hero Top-Right Glow */}
      <div
        className="absolute -top-20 right-[-100px] w-[650px] h-[650px] rounded-full opacity-40 blur-[130px]"
        style={{
          background:
            "radial-gradient(circle, rgba(223, 168, 104, 0.28) 0%, rgba(167, 131, 104, 0.08) 50%, transparent 80%)",
        }}
      />

      {/* Hero Mid-Left Glow */}
      <div
        className="absolute top-[380px] -left-32 w-[550px] h-[550px] rounded-full opacity-30 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(223, 168, 104, 0.2) 0%, transparent 70%)",
        }}
      />

      {/* Comparison Section Center-Right Glow */}
      <div
        className="absolute top-[1100px] right-[-50px] w-[500px] h-[500px] rounded-full opacity-25 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(223, 168, 104, 0.22) 0%, transparent 75%)",
        }}
      />

      {/* How it Works / Features Center Glow */}
      <div
        className="absolute top-[1900px] left-[-80px] w-[600px] h-[600px] rounded-full opacity-25 blur-[140px]"
        style={{
          background:
            "radial-gradient(circle, rgba(223, 168, 104, 0.18) 0%, transparent 75%)",
        }}
      />

      {/* FAQ Bottom Ambient Glow */}
      <div
        className="absolute top-[2800px] right-[-60px] w-[550px] h-[550px] rounded-full opacity-25 blur-[130px]"
        style={{
          background:
            "radial-gradient(circle, rgba(223, 168, 104, 0.2) 0%, transparent 80%)",
        }}
      />

      {/* 3. Giant Faint Chess Watermarks in the Margins */}
      {/* Giant King Silhouette on Left Margin (near Comparison section) */}
      <div
        className="absolute top-[850px] -left-16 w-80 h-[500px] opacity-[0.035] text-[#dfa868]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 200 400" className="w-full h-full fill-current">
          <rect x="94" y="20" width="12" height="40" rx="3" />
          <rect x="80" y="32" width="40" height="12" rx="3" />
          <path d="M 70 70 Q 100 50 130 70 Q 140 85 100 85 Q 60 85 70 70 Z" />
          <path d="M 75 85 Q 100 95 125 85 L 120 120 Q 100 130 80 120 Z" />
          <ellipse cx="100" cy="125" rx="35" ry="10" />
          <path d="M 68 135 C 75 190, 70 260, 50 320 L 150 320 C 130 260, 125 190, 132 135 Z" />
          <ellipse cx="100" cy="320" rx="55" ry="15" />
          <ellipse cx="100" cy="340" rx="65" ry="16" />
        </svg>
      </div>

      {/* Giant Knight Silhouette on Right Margin (near Features section) */}
      <div
        className="absolute top-[1650px] -right-20 w-80 h-[500px] opacity-[0.035] text-[#dfa868]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 200 400" className="w-full h-full fill-current">
          <path d="M 120 70 C 115 50, 95 45, 80 55 C 65 65, 55 90, 60 110 C 65 130, 80 145, 75 160 C 70 175, 45 190, 45 220 C 45 270, 70 310, 60 330 L 145 330 C 150 290, 160 210, 155 160 C 150 110, 130 90, 120 70 Z" />
          <ellipse cx="100" cy="330" rx="55" ry="15" />
          <ellipse cx="100" cy="345" rx="65" ry="16" />
        </svg>
      </div>

      {/* Giant Queen/Rook Silhouette on Left Margin (near FAQ section) */}
      <div
        className="absolute top-[2550px] -left-14 w-80 h-[500px] opacity-[0.03] text-[#dfa868]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 48" className="w-full h-full fill-current">
          <path d="M11 7 H16 V11 H18 V7 H23 V11 H25 V7 H30 V11 H32 V7 H37 V14 H11 Z" />
          <rect x="10" y="14" width="28" height="3" rx="1" />
          <path d="M14 17 L34 17 L31 30 L36 41 L12 41 L17 30 Z" />
          <rect x="11" y="40" width="26" height="4" rx="1.5" />
          <rect x="8.5" y="43.5" width="31" height="4" rx="2" />
        </svg>
      </div>
    </div>
  );
}
