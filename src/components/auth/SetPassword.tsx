"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import type { EmailOtpType } from "@supabase/supabase-js";
import Brand, { CleverWorks } from "@/components/layout/Brand";
import LanguageToggle from "@/components/i18n/LanguageToggle";
import { CodeField, PasswordField, passwordRules } from "@/components/employees/ProfileSecurity";
import { loginName } from "@/lib/logins";
import { supabase } from "@/lib/supabase/client";

const OLD_LINK = "This link was already used or has expired. Ask your Admin for a new one.";
const RETRY = "That did not work. Check your connection and try again.";

/**
 * The page behind the "set your password" link (R, 2026-12-31). The one-time code is in the part of the address after #,
 * which browsers never send to a server. It is used only when the person presses Save, so an email scanner that opens
 * the link does not use it up. Supabase's own email text uses another kind of link that signs in on opening; that works too.
 */
export default function SetPassword() {
  const [link, setLink] = useState<{ code: string; type: EmailOtpType } | null>(null);
  const [step, setStep] = useState<"loading" | "ready" | "code" | "done" | "broken">("loading");
  const [signedIn, setSignedIn] = useState(false);
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rules = passwordRules(next, again);

  useEffect(() => {
    let gone = false;
    const part = new URLSearchParams(window.location.hash.slice(1));
    const found = part.get("token_hash");
    void (async () => {
      if (found) { setLink({ code: found, type: part.get("type") === "invite" ? "invite" : "recovery" }); setStep("ready"); return; }
      // Supabase's standard link: its sign-in was read from the address when the page opened.
      const session = (await supabase?.auth.getSession())?.data.session;
      if (gone) return;
      setSignedIn(!!session); setStep(session ? "ready" : "broken");
    })();
    return () => { gone = true; };
  }, []);

  const save = async (): Promise<string> => {
    if (!supabase) return RETRY;
    if (rules.some((r) => !r.ok)) return "Your new password does not meet the rules yet.";
    if (!signedIn && link) {
      const { error: refused } = await supabase.auth.verifyOtp({ token_hash: link.code, type: link.type });
      if (refused) return refused.status && refused.status < 500 && refused.status !== 429 ? OLD_LINK : RETRY;
      setSignedIn(true);
    }
    // Someone with two-factor also needs the code from their app, so a link alone can't take over their sign-in.
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") {
      if (step !== "code") { setStep("code"); return ""; }
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const { error: wrong } = await supabase.auth.mfa.challengeAndVerify({ factorId: factors?.totp[0]?.id ?? "", code });
      if (wrong) return "That code is not correct. Try the newest one in your app.";
    }
    const { data, error: failed } = await supabase.auth.updateUser({ password: next });
    if (failed) {
      if (failed.code === "weak_password") return "That password is too easy to guess. Choose a stronger one.";
      if (failed.code === "same_password") return "Choose a password that is different from your current one.";
      return RETRY;
    }
    setName(loginName(data.user.email ?? ""));
    await supabase.auth.signOut({ scope: "local" });
    window.history.replaceState(null, "", window.location.pathname);
    setStep("done");
    return "";
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const problem = await save().catch(() => RETRY);
    setBusy(false); setError(problem);
  };

  return <main className="auth-page set-password">
    <div className="auth-blob blob-1" aria-hidden="true" /><div className="auth-blob blob-2" aria-hidden="true" />
    <section className="auth-form-side">
      <div className="auth-card">
        <LanguageToggle className="auth-lang" />
        <Brand variant="logo" className="auth-card-brand" />
        <p className="powered-by auth-card-powered"><span>Powered by</span> <CleverWorks /></p>
        {step === "done" ? <>
          <h2>Password saved</h2>
          <p className="auth-note" role="status">You can now sign in to the portal with:</p>
          <p className="login-name"><bdi data-no-translate>{name}</bdi></p>
          {/* A full page load, so nothing of this visit stays behind. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="primary auth-submit login-go" href="/">Go to sign in <ArrowRight size={16} aria-hidden="true" /></a>
        </> : step === "broken" ? <>
          <h2>Link not valid</h2>
          <p className="auth-error" role="alert">{OLD_LINK}</p>
        </> : step === "loading" ? <p className="auth-note">Checking…</p> : <>
          <h2>Choose your password</h2>
          <form onSubmit={submit} noValidate>
            {step === "code" ? <>
              <p className="form-hint">Enter the 6-digit code from your authenticator app.</p>
              <CodeField id="set-code" value={code} onChange={(v) => { setCode(v); setError(""); }} />
            </> : <>
              <PasswordField id="set-new" label="New password" autoComplete="new-password" value={next} onChange={(v) => { setNext(v); setError(""); }} />
              <PasswordField id="set-again" label="New password again" autoComplete="new-password" value={again} onChange={(v) => { setAgain(v); setError(""); }} />
              <ul className="pf-rules">{rules.map((r) => <li key={r.label} className={r.ok ? "ok" : ""}><Check size={14} aria-hidden="true" /><span>{r.label}</span></li>)}</ul>
            </>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="primary auth-submit" type="submit" disabled={busy || (step === "code" && code.length !== 6)}>{busy ? "Saving…" : "Save password"}</button>
          </form>
        </>}
      </div>
    </section>
  </main>;
}
