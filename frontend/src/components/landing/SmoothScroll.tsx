"use client";

import { useEffect } from "react";
import type Lenis from "lenis";

export default function SmoothScroll({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let refreshId = 0;
    let lenis: Lenis | null = null;

    const init = async () => {
      const [{ default: LenisClass }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      lenis = new LenisClass({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.8,
      });

      lenis.on("scroll", ScrollTrigger.update);

      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      };

      rafId = requestAnimationFrame(raf);
      refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 100);
    };

    init();

    return () => {
      cancelled = true;
      window.clearTimeout(refreshId);
      cancelAnimationFrame(rafId);
      lenis?.destroy();
    };
  }, []);

  return children ? <>{children}</> : null;
}
