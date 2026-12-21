import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase connection (R, 2026-12-13). The URL and publishable key come from `.env.local`
 * (never committed). Without them the portal keeps working from browser storage only.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const supabaseEnabled = !!supabase;

/** Checks a password without touching the current sign-in (used before changing it). "offline" means it could not be checked. */
export async function checkPassword(email: string, password: string): Promise<"ok" | "wrong" | "offline"> {
  if (!url || !key) return "offline";
  const probe = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "bcore-password-check" } });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (error) return error.status === 400 ? "wrong" : "offline";
  await probe.auth.signOut({ scope: "local" });
  return "ok";
}
