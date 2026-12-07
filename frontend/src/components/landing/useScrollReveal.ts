"use client";

import { useEffect, type RefObject } from "react";

interface UseScrollRevealOptions {
  selector?: string;
  y?: number;
  x?: number;
  scale?: number;
  duration?: number;
  stagger?: number;
  start?: string;
}

/**
 * Dynamically loads GSAP + ScrollTrigger on the client and animates matching
 * card elements inside `containerRef` when scrolled into view.
 */
export function useScrollReveal(
  containerRef: RefObject<HTMLElement | null>,
  {
    selector = ".reveal-card",
    y = 32,
    x = 0,
    scale = 0.98,
    duration = 0.7,
    stagger = 0.1,
    start = "top 86%",
  }: UseScrollRevealOptions = {}
) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let mm: { revert: () => void } | null = null;

    const init = async () => {
      try {
        const [{ gsap }, { ScrollTrigger }] = await Promise.all([
          import("gsap"),
          import("gsap/ScrollTrigger"),
        ]);
        if (cancelled) return;

        gsap.registerPlugin(ScrollTrigger);
        mm = gsap.matchMedia();
        (mm as ReturnType<typeof gsap.matchMedia>).add(
          "(prefers-reduced-motion: no-preference)",
          () => {
            const targets = container.querySelectorAll(selector);
            if (!targets.length) return;

            gsap.from(targets, {
              opacity: 0,
              y,
              x,
              scale,
              duration,
              stagger,
              ease: "power3.out",
              immediateRender: false,
              clearProps: "transform,opacity",
              scrollTrigger: {
                trigger: container,
                start,
                once: true,
              },
            });
          }
        );
      } catch {
        // Keep elements visible if GSAP chunk fails to load
      }
    };

    init();

    return () => {
      cancelled = true;
      mm?.revert();
    };
  }, [containerRef, selector, y, x, scale, duration, stagger, start]);
}
