/**
 * Staff sign-ins (R, 2026-12-31). Runs on Supabase, never in the browser: creating and switching off sign-ins needs the
 * project's secret key, which Supabase gives to this function itself. It is not in the portal's code, in GitHub or on Netlify.
 *
 * The secret key is used only for the sign-in service. Everything in the database is read and written with the
 * caller's own rights, so the database decides again that they are an Admin (with two-factor, when they use it).
 */
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const env = (name: string) => Deno.env.get(name) ?? "";
/** The new key lists when the project has them, else the older single keys. */
const keyFrom = (list: string, single: string): string => {
  try { return JSON.parse(env(list)).default || env(single); } catch { return env(single); }
};
const url = env("SUPABASE_URL");
const publicKey = keyFrom("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const secretKey = keyFrom("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

const roles: Record<string, string> = { Admin: "admin", Manager: "manager", "Site worker": "worker" };
/** People without an email sign in with their Employee ID. Same rule as `loginEmailFor` in src/lib/logins.ts. */
const ID_DOMAIN = "@staff.bcore.invalid";
const FOREVER = "876000h";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return reply({ error: "bad_request" }, 405);
  try { return await handle(request); } catch (error) {
    console.error("staff-logins failed", error instanceof Error ? error.message : error);
    return reply({ error: "failed" }, 500);
  }
});

async function handle(request: Request) {
  // ---------- who is calling ----------
  const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply({ error: "not_admin" }, 401);
  const admin = createClient(url, secretKey, { auth: noSession }).auth.admin;
  const db = createClient(url, publicKey, { auth: noSession, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: caller, error: callerError } = await db.auth.getUser(token);
  if (callerError || !caller.user) return reply({ error: "not_admin" }, 401);
  const { data: me } = await db.from("profiles").select("role").eq("user_id", caller.user.id).maybeSingle();
  if (me?.role !== "admin") return reply({ error: "not_admin" }, 403);

  // ---------- what they ask ----------
  const body = await request.json().catch(() => null);
  const action = body?.action;
  const employeeId = typeof body?.employeeId === "string" ? body.employeeId : "";
  const redirectTo = typeof body?.redirectTo === "string" ? body.redirectTo : undefined;
  if (!employeeId || !["create", "email", "link", "off", "on"].includes(action)) return reply({ error: "bad_request" }, 400);

  const { data: person, error: personError } = await db.from("employees").select("id, account_type, work_mode, status").eq("id", employeeId).maybeSingle();
  if (personError) return reply({ error: "failed" }, 500);
  if (!person) return reply({ error: "no_employee" });
  const { data: login, error: loginError } = await db.from("profiles").select("user_id, disabled_at").eq("employee_id", employeeId).maybeSingle();
  if (loginError) return reply({ error: "failed" }, 500);

  // An email the Admin typed: for a new sign-in, or to correct the address of one that was never used.
  const typed = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (typed && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed) || typed.endsWith(ID_DOMAIN))) return reply({ error: "bad_email" });
  const usedByOther = async (email: string) => {
    const { data } = await db.from("employees").select("id").eq("email", email).neq("id", employeeId).limit(1);
    return !!data?.length;
  };
  /** Keeps the email on the person's record the same as the one they sign in with. */
  const saveEmail = async (email: string) => {
    const { error } = await db.from("employees").update({ email }).eq("id", employeeId);
    if (error) console.error("email not saved on the record", error.code);
  };

  /** Sends the "set your password" email. Supabase only sends it to a page on its allowed list. */
  const sendEmail = async (email: string, confirmed: boolean) => {
    const { error } = confirmed
      ? await createClient(url, publicKey, { auth: noSession }).auth.resetPasswordForEmail(email, { redirectTo })
      : await admin.inviteUserByEmail(email, { redirectTo });
    if (error) console.error("email not sent", error.code, error.message);
    return !error;
  };
  /** A one-time link for the Admin to pass on. Only its code is returned; the portal builds the address. */
  const makeLink = async (email: string) => {
    const { data, error } = await admin.generateLink({ type: "recovery", email });
    if (error) console.error("link not made", error.code, error.message);
    return data?.properties?.hashed_token ?? null;
  };

  if (action === "create") {
    if (login) return reply({ error: "has_login" });
    if (person.status === "Inactive") return reply({ error: "inactive" });
    // The type saved on the record decides the portal. It must be the one the Admin saw when they pressed the button.
    const type = person.account_type ?? (person.work_mode === "Site" ? "Site worker" : "");
    if (!roles[type]) return reply({ error: "no_type" });
    if (body.accountType !== type) return reply({ error: "type_changed" });
    if (typed && await usedByOther(typed)) return reply({ error: "email_used" });
    const email = typed;
    const address = email || `${employeeId.toLowerCase()}${ID_DOMAIN}`;
    const { data: made, error: makeError } = await admin.createUser({ email: address, email_confirm: !email });
    if (makeError || !made.user) {
      console.error("sign-in not created", makeError?.code, makeError?.message);
      return reply({ error: makeError?.code === "email_exists" ? "email_used" : "failed" });
    }
    const { error: linkError } = await db.from("profiles").insert({ user_id: made.user.id, employee_id: employeeId, role: roles[type] });
    if (linkError) {
      // Never leave a sign-in behind that belongs to nobody. This one was created a moment ago, just above.
      await admin.deleteUser(made.user.id);
      return reply({ error: linkError.code === "23505" ? "has_login" : "failed" });
    }
    if (!email) return reply({ token: await makeLink(address) });
    await saveEmail(email);
    return reply({ emailed: await sendEmail(email, false) });
  }

  if (!login) return reply({ error: "no_login" });

  if (action === "off") {
    if (login.user_id === caller.user.id) return reply({ error: "own_login" });
    // The database first: that alone closes all data at once. It refuses for the last working Admin.
    const { error } = await db.from("profiles").update({ disabled_at: new Date().toISOString() }).eq("employee_id", employeeId);
    if (error) return reply({ error: error.message.includes("last_admin") ? "last_admin" : "failed" });
    const { error: banError } = await admin.updateUserById(login.user_id, { ban_duration: FOREVER });
    if (banError) { console.error("ban failed", banError.message); return reply({ error: "failed" }); }
    return reply({ ok: true });
  }
  if (action === "on") {
    const { error: banError } = await admin.updateUserById(login.user_id, { ban_duration: "none" });
    if (banError) return reply({ error: "failed" });
    const { error } = await db.from("profiles").update({ disabled_at: null }).eq("employee_id", employeeId);
    return reply(error ? { error: "failed" } : { ok: true });
  }

  // ---------- "email" and "link": a new way to set a password ----------
  if (login.disabled_at) return reply({ error: "switched_off" });
  const { data: found } = await admin.getUserById(login.user_id);
  const email = found?.user?.email;
  if (!email) return reply({ error: "failed" });
  const byId = email.endsWith(ID_DOMAIN);
  if (action === "email") {
    const confirmed = !!found.user?.email_confirmed_at;
    if (!typed || typed === email) return byId ? reply({ error: "bad_email" }) : reply({ emailed: await sendEmail(email, confirmed) });
    // Another address: only while nobody has signed in with it yet. The new email makes the old link stop working.
    if (found.user?.last_sign_in_at) return reply({ error: "already_used" });
    if (await usedByOther(typed)) return reply({ error: "email_used" });
    const { error } = await admin.updateUserById(login.user_id, { email: typed });
    if (error) return reply({ error: error.code === "email_exists" ? "email_used" : "failed" });
    await saveEmail(typed);
    return reply({ emailed: await sendEmail(typed, confirmed) });
  }
  // Someone who already uses their own email gets the link there, so nobody else can take over their sign-in.
  if (!byId && found.user?.last_sign_in_at) return reply({ error: "email_only" });
  return reply({ token: await makeLink(email) });
}
