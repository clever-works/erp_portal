import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase connection (R, 2026-12-13). The URL and publishable key come from `.env.local`
 * (never committed). Without them nobody can sign in: all data is in the database.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * The sign-in is kept in memory only (R, 2026-12-26): everyone signs in each time the portal is opened, also in a
 * new tab. Only a refresh carries it over (R, 2026-12-31, see lib/keepSignedIn.ts). While it stays open, it renews itself.
 */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

/** Deletes portal data, settings and sign-ins that earlier versions of the portal saved in this browser. */
export function clearSavedBrowserData() {
  try {
    ["nexus-erp", "nexus-settings", "nexus-auth"].forEach((name) => localStorage.removeItem(name));
    // Supabase's default name for a saved session.
    if (url) localStorage.removeItem(`sb-${new URL(url).hostname.split(".")[0]}-auth-token`);
  } catch { /* storage is blocked, so nothing was saved */ }
}

/** Checks a password without touching the current sign-in (used before changing it). "offline" means it could not be checked. */
export async function checkPassword(email: string, password: string): Promise<"ok" | "wrong" | "offline"> {
  if (!url || !key) return "offline";
  const probe = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "bcore-password-check" } });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (error) return error.status === 400 ? "wrong" : "offline";
  await probe.auth.signOut({ scope: "local" });
  return "ok";
}
