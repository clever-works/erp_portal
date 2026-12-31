import type { SupabaseClient, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { accountTypeOf } from "@/lib/approvals";
import { typedEmployeeId } from "@/lib/employeeId";
import type { Employee } from "@/lib/types";

/**
 * Staff sign-ins (R, 2026-12-31). The secret work (creating, switching off, sending the email) is done by the Supabase
 * function in supabase/functions/staff-logins, which checks again that the caller is an Admin.
 */
export type StaffLogin = { employeeId: string; role: string; email: string; status: "active" | "invited" | "off"; lastSignIn?: string };
/** `null` = not known: still loading, or the database is not ready for sign-ins yet. */
export type StaffLogins = StaffLogin[] | null;

/** People without an email sign in with their Employee ID; behind it is an address that can never receive mail. */
const ID_DOMAIN = "@staff.bcore.invalid";
const NOT_RESPONDING = "The database is not responding yet. Wait a minute and try again.";
/**
 * Signs in with what the person typed: their email, or their Employee ID (BCEMP0001, or just 0001). An ID is checked by the
 * server function in supabase/functions/staff-sign-in, which never says whether the ID exists or which email it has.
 */
export async function signInWith(db: SupabaseClient, typed: string, password: string): Promise<{ user?: User; error?: string }> {
  const employeeId = typedEmployeeId(typed);
  if (!employeeId) {
    const { data, error } = await db.auth.signInWithPassword({ email: typed.trim(), password });
    // Only a 400 means the details were refused; anything else (database waking up, no internet) is not the person's mistake.
    if (error && error.status !== 400) return { error: NOT_RESPONDING };
    if (error?.code === "user_banned") return { error: "This sign-in is switched off. Please contact your Admin." };
    return error || !data.user ? { error: "Email or password is incorrect." } : { user: data.user };
  }
  const { data, error } = await db.functions.invoke("staff-sign-in", { body: { employeeId, password } });
  if (error) return { error: NOT_RESPONDING };
  if (data?.error === "wait") return { error: "Too many tries. Wait 15 minutes, or sign in with your email." };
  if (data?.error === "wrong") return { error: "Employee ID or password is incorrect, or this sign-in is switched off." };
  if (!data?.access_token) return { error: NOT_RESPONDING };
  const { data: session, error: failed } = await db.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
  return failed || !session.user ? { error: NOT_RESPONDING } : { user: session.user };
}
/** What to show for a sign-in: the email, or the Employee ID when there is no real email. */
export const loginName = (email: string) => (email.endsWith(ID_DOMAIN) ? email.slice(0, -ID_DOMAIN.length).toUpperCase() : email);
export const usesEmployeeId = (email: string) => email.endsWith(ID_DOMAIN);

/** The portal made up an @acme.co address for people added without an email, so it is not offered for invitations. */
export const realEmail = (e: Employee) => (/@acme\.co$/i.test(e.email) ? "" : e.email);
export const canHaveLogin = (e: Employee) => accountTypeOf(e) !== "Office staff";

export const portalNames: Record<string, string> = { admin: "Admin", manager: "Manager", worker: "Site worker", supervisor: "Supervisor", hr: "HR", employee: "Employee" };

export async function loadStaffLogins(): Promise<StaffLogins> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("staff_logins");
  if (error || !Array.isArray(data)) return null;
  return data.map((r) => ({ employeeId: String(r.employee_id), role: String(r.role), email: String(r.email ?? ""), status: r.status as StaffLogin["status"], lastSignIn: r.last_sign_in ?? undefined }));
}

const problems: Record<string, string> = {
  not_admin: "Only an Admin can do this. Sign in again and retry.",
  no_employee: "This person is not saved in the database yet. Wait a moment and try again.",
  has_login: "This person already has a sign-in.",
  inactive: "This person is marked as inactive. Reactivate them first.",
  no_type: "Choose Admin, Manager or Site worker in Edit details first.",
  type_changed: "This person's user type was changed. Close this window, open it again and check it.",
  bad_email: "Enter a valid email address.",
  email_used: "Someone else already uses this email address.",
  no_login: "This person has no sign-in yet.",
  own_login: "You can't switch off your own sign-in.",
  last_admin: "This is the last Admin who can sign in, so it can't be switched off.",
  already_used: "This sign-in is already in use, so its email can't be changed here.",
  switched_off: "This sign-in is switched off. Switch it on first.",
  email_only: "This person already uses their email to sign in, so the link can only be sent to that email.",
};
const FAILED = "That did not work. Check your connection and try again.";

export type LoginAction = { action: "create"; accountType: string; email?: string } | { action: "email"; email?: string } | { action: "link" | "off" | "on" };
/** `emailed` false = the sign-in is there, but the email was not sent. `link` = the page where they set their password. */
export type LoginResult = { error?: string; emailed?: boolean; link?: string };

export async function changeLogin(employeeId: string, change: LoginAction): Promise<LoginResult> {
  if (!supabase) return { error: FAILED };
  const page = `${window.location.origin}/set-password`;
  const { data, error } = await supabase.functions.invoke("staff-logins", { body: { ...change, employeeId, redirectTo: page } });
  if (error) {
    const answer = await (error.context as Response | undefined)?.json?.().catch(() => null);
    return { error: problems[answer?.error] ?? FAILED };
  }
  if (data?.error) return { error: problems[data.error] ?? FAILED };
  if ("token" in (data ?? {})) return data.token ? { link: `${page}#token_hash=${encodeURIComponent(data.token)}&type=recovery` } : { error: "The sign-in is ready, but the link could not be made. Try New link." };
  return { emailed: data?.emailed };
}
