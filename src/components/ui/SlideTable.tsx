"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";

/**
 * Makes it plain that a wide table slides sideways (R, 2026-12-27): when its columns don't all fit, a line above it
 * says so with left and right arrows, and the side with more columns fades. Tables that fit show nothing extra.
 * `children` is a `.tablewrap`, which can still be swiped or scrolled as usual.
 */
export default function SlideTable({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false, end: false });
  const box = () => root.current?.querySelector<HTMLElement>(":scope > .slide-body > .tablewrap") ?? null;

  useEffect(() => {
    const el = box();
    const table = el?.querySelector("table");
    if (!el || !table) return;
    const measure = () => {
      const hidden = el.scrollWidth - el.clientWidth;
      // Right-to-left pages count scrollLeft down from 0, so measure the distance from the first column.
      const slid = Math.abs(el.scrollLeft);
      const start = hidden > 1 && slid > 1;
      const end = hidden > 1 && slid < hidden - 1;
      const rtl = getComputedStyle(el).direction === "rtl";
      const next = { left: rtl ? end : start, right: rtl ? start : end, end };
      setMore((was) => (was.left === next.left && was.right === next.right && was.end === next.end ? was : next));
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    resized.observe(table);
    // Switching language flips the page direction.
    const flipped = new MutationObserver(measure);
    flipped.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"] });
    el.addEventListener("scroll", measure, { passive: true });
    return () => { resized.disconnect(); flipped.disconnect(); el.removeEventListener("scroll", measure); };
  }, []);

  const slide = (direction: -1 | 1) => {
    const el = box();
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.5), behavior: calm ? "auto" : "smooth" });
  };

  return <div className="slide-table" ref={root}>
    {(more.left || more.right) && <div className="slide-bar">
      <span className="slide-hint"><MoveHorizontal size={18} aria-hidden="true" /><span>Slide left or right to see more columns</span></span>
      <span className="slide-arrows" dir="ltr">
        <button type="button" aria-label="Slide left" disabled={!more.left} onClick={() => slide(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="Slide right" disabled={!more.right} onClick={() => slide(1)}><ChevronRight size={20} aria-hidden="true" /></button>
      </span>
    </div>}
    <div className={`slide-body${more.end ? " more-end" : ""}`}>{children}</div>
  </div>;
}
