"use client";

import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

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
 * Animates matching card elements inside `containerRef` cleanly as they scroll
 * into the viewport, clearing inline transforms afterward so CSS hover transitions remain intact.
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

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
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
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: container,
          start,
          once: true,
        },
      });
    });

    return () => mm.revert();
  }, [containerRef, selector, y, x, scale, duration, stagger, start]);
}

