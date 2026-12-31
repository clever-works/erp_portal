"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { checkPassword, supabase } from "@/lib/supabase/client";

const NO_DATABASE = "This works only when the portal is connected to the database.";
const MIN_LENGTH = 8;
/** What a new password needs, for the list under the two boxes. */
export const passwordRules = (next: string, again: string) => [{ label: "At least 8 characters", ok: next.length >= MIN_LENGTH }, { label: "A letter and a number", ok: /\p{L}/u.test(next) && /\d/.test(next) }, { label: "Both new passwords match", ok: !!next && next === again }];

export function PasswordField({ id, label, value, autoComplete, onChange }: { id: string; label: string; value: string; autoComplete: string; onChange: (value: string) => void }) {
  const [shown, setShown] = useState(false);
  return <label className="field" htmlFor={id}>
    <span>{label}</span>
    <span className="field-box"><Lock size={16} aria-hidden="true" />
      <input id={id} type={shown ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="reveal" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={16} /> : <Eye size={16} />}</button>
    </span>
  </label>;
}

/** Six digits from the person's authenticator app. */
export function CodeField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return <label className="field" htmlFor={id}>
    <span>6-digit code</span>
    <span className="field-box"><KeyRound size={16} aria-hidden="true" />
      <input id={id} className="code-input" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
    </span>
  </label>;
}

/** Change password: the current one is checked first, then the new one is saved on the person's login. */
export function ChangePasswordForm({ email, notify }: { email: string; notify: (message: string) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rules = passwordRules(next, again);

  const save = async () => {
    if (!supabase) return NO_DATABASE;
    if (!current) return "Enter your current password.";
    if (rules.some((r) => !r.ok)) return "Your new password does not meet the rules yet.";
    if (next === current) return "Choose a password that is different from your current one.";
    const check = await checkPassword(email, current);
    if (check === "wrong") return "Your current password is not correct.";
    if (check === "offline") return "The password could not be checked. Wait a minute and try again.";
    const { error: failed } = await supabase.auth.updateUser({ password: next, current_password: current });
    if (!failed) return "";
    if (failed.code === "weak_password") return "That password is too easy to guess. Choose a stronger one.";
    if (failed.code === "reauthentication_needed") return "Sign out, sign in again, then change your password.";
    return "Your password could not be changed. Try again later.";
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const problem = await save().catch(() => "Your password could not be changed. Try again later.");
    setBusy(false); setError(problem);
    if (!problem) { setCurrent(""); setNext(""); setAgain(""); notify("Password changed"); }
  };

  return <form className="pf-form" onSubmit={submit} noValidate>
    {/* Tells password managers which login this password belongs to. */}
    <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
    <PasswordField id="pf-current" label="Current password" autoComplete="current-password" value={current} onChange={(v) => { setCurrent(v); setError(""); }} />
    <PasswordField id="pf-new" label="New password" autoComplete="new-password" value={next} onChange={(v) => { setNext(v); setError(""); }} />
    <PasswordField id="pf-again" label="New password again" autoComplete="new-password" value={again} onChange={(v) => { setAgain(v); setError(""); }} />
    <ul className="pf-rules">{rules.map((r) => <li key={r.label} className={r.ok ? "ok" : ""}><Check size={14} aria-hidden="true" /><span>{r.label}</span></li>)}</ul>
    {error && <p className="field-error" role="alert">{error}</p>}
    <button type="submit" className="primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
  </form>;
}

type Factor = { step: "loading" } | { step: "unavailable" } | { step: "off" } | { step: "setup"; id: string; qr: string; secret: string } | { step: "on"; id: string } | { step: "stopping"; id: string };

/** Two-factor sign-in with an authenticator app. Turning it on or off needs a code from the app. */
export function TwoFactorSetup({ notify }: { notify: (message: string) => void }) {
  const [factor, setFactor] = useState<Factor>({ step: supabase ? "loading" : "unavailable" });
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let gone = false;
    void supabase.auth.mfa.listFactors().then(({ data, error: failed }) => {
      if (gone) return;
      setFactor(failed || !data ? { step: "unavailable" } : data.totp[0] ? { step: "on", id: data.totp[0].id } : { step: "off" });
    });
    return () => { gone = true; };
  }, []);

  const run = async (job: () => Promise<string>) => {
    if (busy) return;
    setBusy(true); setError("");
    const problem = await job().catch(() => "That did not work. Check your connection and try again.");
    setBusy(false); setError(problem);
  };
  const start = () => run(async () => {
    if (!supabase) return NO_DATABASE;
    // A setup that was left half done is cleared first.
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const old of list?.all.filter((f) => f.factor_type === "totp" && f.status === "unverified") ?? []) await supabase.auth.mfa.unenroll({ factorId: old.id });
    const { data, error: failed } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Bcore" });
    if (failed || !data) return "Two-factor could not be started. Try again later.";
    setCode(""); setFactor({ step: "setup", id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    return "";
  });
  const confirm = (id: string, turnOff: boolean) => run(async () => {
    if (!supabase) return NO_DATABASE;
    if (code.length !== 6) return "Enter the 6-digit code from your app.";
    const { error: wrong } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code });
    if (wrong) return "That code is not correct. Try the newest one in your app.";
    if (turnOff) {
      const { error: failed } = await supabase.auth.mfa.unenroll({ factorId: id });
      if (failed) return "Two-factor could not be turned off. Try again later.";
      await supabase.auth.refreshSession();
    }
    setCode(""); setFactor(turnOff ? { step: "off" } : { step: "on", id });
    notify(turnOff ? "Two-factor sign-in is off" : "Two-factor sign-in is on");
    return "";
  });
  const cancel = (id?: string) => { if (id) void supabase?.auth.mfa.unenroll({ factorId: id }); setCode(""); setError(""); setFactor({ step: "off" }); };
  const problem = error && <p className="field-error" role="alert">{error}</p>;

  if (factor.step === "loading") return <p className="form-hint">Checking…</p>;
  if (factor.step === "unavailable") return <p className="form-hint">{supabase ? "Two-factor could not be checked. Sign in again and retry." : NO_DATABASE}</p>;
  if (factor.step === "off") return <div className="pf-form">
    <p className="pf-state"><ShieldCheck size={20} aria-hidden="true" /><strong>Two-factor is off</strong></p>
    <p className="form-hint">Turn it on and the portal will also ask for a code from your phone each time you sign in. You need an app such as Google Authenticator or Microsoft Authenticator.</p>
    {problem}
    <button type="button" className="primary" disabled={busy} onClick={start}>Turn on two-factor</button>
  </div>;
  if (factor.step === "on") return <div className="pf-form">
    <p className="pf-state on"><ShieldCheck size={20} aria-hidden="true" /><strong>Two-factor is on</strong></p>
    <p className="form-hint">You need your password and a code from your phone to sign in. If you lose your phone, ask Admin to reset it.</p>
    <button type="button" className="outline danger" onClick={() => { setCode(""); setError(""); setFactor({ step: "stopping", id: factor.id }); }}>Turn off two-factor</button>
  </div>;
  if (factor.step === "stopping") return <form className="pf-form" onSubmit={(e) => { e.preventDefault(); void confirm(factor.id, true); }} noValidate>
    <p className="form-hint">Enter a code from your app to turn off two-factor.</p>
    <CodeField id="pf-off-code" value={code} onChange={(v) => { setCode(v); setError(""); }} />
    {problem}
    <div className="pf-form-actions"><button type="submit" className="primary danger" disabled={busy}>Turn off two-factor</button><button type="button" className="outline" onClick={() => setFactor({ step: "on", id: factor.id })}>Cancel</button></div>
  </form>;
  return <form className="pf-setup" onSubmit={(e) => { e.preventDefault(); void confirm(factor.id, false); }} noValidate>
    {/* eslint-disable-next-line @next/next/no-img-element -- one-time QR code made by the sign-in service */}
    <img src={factor.qr} alt="QR code for your authenticator app" width={180} height={180} />
    <div className="pf-form">
      <ol className="pf-steps"><li>Open your authenticator app and scan this code.</li><li>Type the 6-digit code the app shows.</li></ol>
      <details><summary>I can&apos;t scan the code</summary><p className="form-hint">Type this key into the app:</p><code className="pf-secret" dir="ltr">{factor.secret}</code></details>
      <CodeField id="pf-on-code" value={code} onChange={(v) => { setCode(v); setError(""); }} />
      {problem}
      <div className="pf-form-actions"><button type="submit" className="primary" disabled={busy}>Confirm</button><button type="button" className="outline" onClick={() => cancel(factor.id)}>Cancel</button></div>
    </div>
  </form>;
}
