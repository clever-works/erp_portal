import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";

/**
 * Staying signed in (R, 2026-12-31): refreshing the page keeps the person signed in; closing the tab or browser, or
 * 30 minutes without activity, signs them out.
 *
 * While the portal is open the sign-in is only in memory (see client.ts). At the moment the page goes away it is written
 * to this tab's own storage, and the next page takes it out again. A refresh starts loading the new page before the old
 * one goes away. A reopened tab, a restored browser or a return from another site starts after that, so it is refused.
 * A duplicated tab finds nothing to copy.
 */
const KEY = "bcore-refresh";
export const IDLE_LIMIT = 30 * 60_000;
/** Allowed difference between the two clock readings that tell a refresh from a reopened tab. */
const CLOCK_SLACK = 1000;

type Kept = { accessToken: string; refreshToken: string; lastActivity: number; page: string; view: string };

let session: Session | null = null;
let open = false;
let lastActivity = 0;
let page = "Dashboard";
let view = "home";
/** Taken over from before the refresh, until the portal is open again. Kept if the internet fails, so refreshing again works. */
let pending: Kept | null = null;

if (typeof window !== "undefined" && supabase) {
  supabase.auth.onAuthStateChange((_event, now) => { session = now; });
  window.addEventListener("pagehide", () => {
    const kept: Kept | null = open && session ? { accessToken: session.access_token, refreshToken: session.refresh_token, lastActivity, page, view } : pending;
    if (!kept) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...kept, leftAt: Date.now() })); } catch { /* storage is blocked: a refresh asks to sign in again */ }
  });
  // The browser's Back button can bring this same page back to life: then nothing may stay stored.
  window.addEventListener("pageshow", (event) => { if (event.persisted) clearStored(); });
}

function clearStored() { try { sessionStorage.removeItem(KEY); } catch { /* storage is blocked, so nothing was saved */ } }

/** Called once when the page opens: the sign-in from before a refresh, "idle" when it is over 30 minutes old, or null. */
export function takeKeptSignIn(): Kept | "idle" | null {
  let found: (Kept & { leftAt: number }) | null = null;
  try { found = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { /* storage is blocked or unreadable */ }
  clearStored();
  if (!found?.accessToken || !found.refreshToken) return null;
  const startedLoading = Date.now() - performance.now();
  if (!(found.leftAt >= startedLoading - CLOCK_SLACK)) return null;
  if (!(Date.now() - found.lastActivity < IDLE_LIMIT)) return "idle";
  pending = found;
  return found;
}

/** The portal is open. After a refresh the 30 minutes go on from the last activity; after a new sign-in they start now. */
export function startKeeping() { lastActivity = pending?.lastActivity ?? Date.now(); pending = null; open = true; }
/** Signed out, or someone signs in by hand: a refresh no longer brings anyone back. */
export function stopKeeping() { open = false; pending = null; view = "home"; clearStored(); }

/** Where the person is, so a refresh opens the same page (`view` is the screen inside the Worker and Supervisor portals). */
export const notePage = (name: string) => { page = name; };
export const noteView = (name: string) => { view = name; };

/** Calls `onIdle` once after 30 minutes without a key press, tap, scroll or mouse movement. Time asleep counts too. */
export function watchActivity(onIdle: () => void): () => void {
  let done = false;
  let mouse = "";
  const check = () => {
    if (done || Date.now() - lastActivity < IDLE_LIMIT) return;
    done = true;
    onIdle();
  };
  // Checked first, so the mouse movement that wakes a sleeping computer does not count as being there all along.
  const active = () => { check(); if (!done) lastActivity = Date.now(); };
  // Browsers also report a "movement" when the page changes under a mouse that is lying still.
  const moved = (event: PointerEvent) => {
    const at = `${event.screenX},${event.screenY}`;
    if (mouse && mouse !== at) active();
    mouse = at;
  };
  const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
  const options = { capture: true, passive: true };
  events.forEach((name) => window.addEventListener(name, active, options));
  window.addEventListener("pointermove", moved, options);
  const timer = setInterval(check, 15_000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  return () => {
    done = true;
    events.forEach((name) => window.removeEventListener(name, active, options));
    window.removeEventListener("pointermove", moved, options);
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
  };
}
