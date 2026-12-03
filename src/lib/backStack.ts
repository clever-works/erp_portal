"use client";

import { useEffect, useRef } from "react";

/**
 * Makes the phone's back swipe (and the browser Back button) move around inside the portal instead of leaving the site.
 * Each page change and each open screen (a dialog, the Dependents sheet, a field-portal screen) adds one browser
 * history entry. Back closes the screen that entry opened, or goes back to the page that entry shows.
 *
 * A screen closed with its own button leaves its entry behind; when Back lands on such an entry and nothing would
 * change, it steps back once more, so every swipe does something visible.
 */

type EntryState = { erpId?: number; erpPage?: string } & Record<string, unknown>;

const openLayers = new Map<number, () => void>();
let nextId = Date.now(); // unique across reloads, so old entries never match a new screen
let currentId: number | undefined;
let currentPage = "";
let onPage: ((page: string) => void) | null = null;
let listening = false;

/** Keeps Next.js's own fields in the history entry; without them Next reloads the page on Back. */
function write(mode: "push" | "replace", extra: { erpId: number; erpPage: string }) {
  const state = { ...(window.history.state ?? {}), ...extra };
  if (mode === "push") window.history.pushState(state, ""); else window.history.replaceState(state, "");
  currentId = extra.erpId;
}

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("popstate", (event) => {
    const left = currentId;
    const state = (event.state ?? {}) as EntryState;
    currentId = state.erpId;
    const close = left !== undefined ? openLayers.get(left) : undefined;
    if (close) { openLayers.delete(left!); close(); return; }
    if (!state.erpPage) return; // back before the portal: let the browser leave
    if (state.erpPage !== currentPage) { currentPage = state.erpPage; onPage?.(state.erpPage); return; }
    window.history.back(); // this entry belonged to a screen that is already closed
  });
}

/** Adds a history entry for a screen that is now open. The returned function marks it closed. */
export function pushLayer(close: () => void): () => void {
  listen();
  const id = nextId++;
  openLayers.set(id, close);
  write("push", { erpId: id, erpPage: currentPage });
  return () => { openLayers.delete(id); };
}

/** Keeps a history entry while `open` is true, so Back calls `onClose`. */
export function useBackLayer(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    if (!open) return;
    return pushLayer(() => closeRef.current());
  }, [open]);
}

/** Called once by the portal shell: Back to an earlier page entry shows that page. */
export function setPageHandler(handler: ((page: string) => void) | null) {
  listen();
  onPage = handler;
}

/** Records a page change as a new history entry. */
export function pushPage(page: string) {
  listen();
  currentPage = page;
  write("push", { erpId: nextId++, erpPage: page });
}

/** Marks the current history entry as this page (used right after sign-in). */
export function replacePage(page: string) {
  listen();
  currentPage = page;
  write("replace", { erpId: nextId++, erpPage: page });
}
