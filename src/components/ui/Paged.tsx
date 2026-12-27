"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SlideTable from "./SlideTable";

/** Rows shown at a time in every table (R, 2026-12-27). */
export const PAGE_SIZE = 25;

/** Page buttons to show: the first, the last and the ones around the current page. 0 stands for a gap. */
function pageButtons(page: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const near = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages);
  return [1, ...(near[0] > 2 ? [0] : []), ...near, ...(near[near.length - 1] < pages - 1 ? [0] : []), pages];
}

/**
 * Shows `rows` 25 at a time with "1–25 of 80" and page buttons below the table.
 * Pass every matching row: only the table is cut, so counts, totals and CSV exports stay complete.
 * `resetKey`: the search and filters; changing it goes back to page 1. `quiet`: no range line while everything fits on one page.
 * Tables wider than the screen also get the slide arrows (see SlideTable).
 * The table is drawn by `children`, which gets the visible rows and how many rows come before them.
 */
export default function Paged<T>({ rows, resetKey = "", quiet = false, children }: { rows: T[]; resetKey?: string; quiet?: boolean; children: (visible: T[], offset: number) => ReactNode }) {
  const [state, setState] = useState({ page: 1, resetKey });
  const nav = useRef<HTMLDivElement>(null);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  // Removing rows can leave the current page past the end: show the last page instead.
  const page = state.resetKey === resetKey ? Math.min(state.page, pages) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const visible = rows.slice(offset, offset + PAGE_SIZE);

  const go = (next: number) => {
    setState({ page: next, resetKey });
    // The buttons are below the table, so bring its first row back into view.
    const table = nav.current?.previousElementSibling;
    if (table && table.getBoundingClientRect().top < 90) table.scrollIntoView({ block: "start" });
  };

  return <>
    <SlideTable>{children(visible, offset)}</SlideTable>
    {rows.length > 0 && !(quiet && pages === 1) && <div className="pager" ref={nav}>
      <span className="pager-range" role="status">{`${offset + 1}–${offset + visible.length} of ${rows.length}`}</span>
      {pages > 1 && <nav className="pager-pages" aria-label="Table pages">
        <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => go(page - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
        {pageButtons(page, pages).map((p, i) => p === 0
          ? <span key={`gap-${i}`} aria-hidden="true">…</span>
          : <button type="button" key={p} className={p === page ? "active" : ""} aria-label={`Page ${p}`} aria-current={p === page ? "page" : undefined} onClick={() => go(p)}>{p}</button>)}
        <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => go(page + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
      </nav>}
    </div>}
  </>;
}
