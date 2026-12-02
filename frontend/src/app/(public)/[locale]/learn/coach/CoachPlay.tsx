"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import GuidedPlay from "@/components/lessons/GuidedPlay";

function Inner() {
  const params = useSearchParams();
  const fen = params.get("fen") ?? undefined;
  const color = params.get("color") === "black" ? "black" : params.get("color") === "white" ? "white" : undefined;
  return <GuidedPlay startFen={fen} playerColor={color} />;
}

/** Reads ?fen= and ?color= (set by the endgame page's "Play it out" link). */
export default function CoachPlay() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
