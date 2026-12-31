/**
 * Sign in with an Employee ID (R, 2026-12-31). Anyone can call this, so it never tells more than "not correct": an
 * unknown ID, a wrong password and a switched-off sign-in all get the same answer after the same wait, and the email
 * behind an ID is never sent back. Tries are limited in the database (start_id_sign_in).
 *
 * The password is checked by Supabase's own sign-in, so switched-off sign-ins are refused, and people with two-factor
 * still need their code: the session given here does not open any data without it.
 */
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const env = (name: string) => Deno.env.get(name) ?? "";
/** The new key lists when the project has them, else the older single keys. */
const keyFrom = (list: string, single: string): string => {
  try { return JSON.parse(env(list)).default || env(single); } catch { return env(single); }
};
const url = env("SUPABASE_URL");
const publicKey = keyFrom("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const secretKey = keyFrom("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
/** Refusals take this long, so the time does not show whether an ID exists. */
const REFUSE_AFTER = 1200;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return reply({ error: "failed" }, 405);
  const started = Date.now();
  const refuse = async (error: "wrong" | "wait" | "failed") => {
    await new Promise((done) => setTimeout(done, Math.max(0, started + REFUSE_AFTER - Date.now())));
    return reply({ error });
  };
  try {
    const body = await request.json().catch(() => null);
    const id = typeof body?.employeeId === "string" ? body.employeeId : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!/^BCEMP\d{4,10}$/.test(id) || !password || password.length > 200) return await refuse("wrong");

    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 60);
    const service = createClient(url, secretKey, { auth: noSession });
    const { data, error } = await service.rpc("start_id_sign_in", { p_employee_id: id, p_ip: ip });
    if (error) { console.error("start_id_sign_in", error.message); return await refuse("failed"); }
    const attempt = data?.[0];
    if (!attempt) return await refuse("wait");

    // An ID without a sign-in goes through the same check, with an address that can't exist.
    const { data: signedIn, error: refused } = await createClient(url, publicKey, { auth: noSession }).auth
      .signInWithPassword({ email: attempt.email ?? "nobody@staff.bcore.invalid", password });
    if (refused || !signedIn.session) return await refuse(refused && refused.status !== 400 ? "failed" : "wrong");
    await service.rpc("finish_id_sign_in", { p_try_id: attempt.try_id });
    return reply({ access_token: signedIn.session.access_token, refresh_token: signedIn.session.refresh_token });
  } catch (error) {
    console.error("staff-sign-in failed", error instanceof Error ? error.message : error);
    return await refuse("failed");
  }
});
