"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { demoUsers } from "@/lib/data";
import type { DemoUser } from "@/lib/types";
import Brand from "@/components/layout/Brand";
import { CodeField } from "@/components/employees/ProfileSecurity";
import LoginShowcase from "./LoginShowcase";
import LanguageToggle from "@/components/i18n/LanguageToggle";

/** Short role names for the demo logins list. Each account opens its own portal after sign-in. */
const ROLE_SHORT = { admin: "Admin", hr: "HR", manager: "Manager", employee: "Office", supervisor: "Supervisor", worker: "Worker" } as const;

type LoginScreenProps = {
  /** Follows the theme chosen inside the portal. */
  dark?: boolean;
  email: string;
  password: string;
  error: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDemoFill: (user: DemoUser) => void;
  /** Set after the password is accepted for someone who turned on two-factor: asks for the code from their app. */
  twoFactor?: { busy: boolean; onSubmit: (code: string) => void; onCancel: () => void };
};

/** Second sign-in step: the code from the person's authenticator app. */
function TwoFactorStep({ error, busy, onSubmit, onCancel }: { error: string; busy: boolean; onSubmit: (code: string) => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  return <form onSubmit={(event) => { event.preventDefault(); if (code.length === 6) onSubmit(code); }}>
    <p className="form-hint">Enter the 6-digit code from your authenticator app.</p>
    <CodeField id="login-code" value={code} onChange={setCode} />
    {error && <p className="auth-error" role="alert">{error}</p>}
    <button className="primary auth-submit" type="submit" disabled={busy || code.length !== 6}>Sign in <ArrowRight size={16} aria-hidden="true" /></button>
    <button type="button" className="linkbtn" onClick={onCancel}>Back</button>
  </form>;
}

/** Sign-in page: animated colour backdrop, floating product preview, and a glass sign-in card (the account decides which portal opens). */
export default function LoginScreen({ dark = false, email, password, error, onEmailChange, onPasswordChange, onSubmit, onDemoFill, twoFactor }: LoginScreenProps) {
  const [showPassword, setShowPassword] = useState(false);

  return <main className={`auth-page${dark ? " dark" : ""}`}>
    <div className="auth-blob blob-1" aria-hidden="true" />
    <div className="auth-blob blob-2" aria-hidden="true" />
    <div className="auth-blob blob-3" aria-hidden="true" />

    <section className="auth-intro-side">
      <Brand variant="logo" className="auth-brand" />
      <div className="auth-headline">
        <p className="auth-kicker"><span className="pulse-dot" aria-hidden="true" /> Bcore · People &amp; operations</p>
        <h1>Your whole company, <em>one calm</em> workspace.</h1>
        <p>HR, attendance, leave, projects, inventory and finance, all in one fast, friendly portal.</p>
      </div>
      <LoginShowcase />
      <p className="auth-foot">© {new Date().getFullYear()} Bcore · Designed by <a className="credit-link" href="https://clever-works.netlify.app/" target="_blank" rel="noopener noreferrer">Clever Works</a></p>
    </section>

    <section className="auth-form-side">
      <div className="auth-card" aria-labelledby="sign-in-title">
        <LanguageToggle className="auth-lang" />
        <Brand variant="logo" className="auth-card-brand" />
        <h2 id="sign-in-title">Welcome back</h2>
        {twoFactor ? <TwoFactorStep error={error} {...twoFactor} /> : <><form onSubmit={onSubmit}>
          <label className="field">
            <span>Work email</span>
            <span className="field-box"><Mail size={16} aria-hidden="true" /><input id="login-email" type="email" autoComplete="username" placeholder="you@company.com" required value={email} onChange={(event) => onEmailChange(event.target.value)} /></span>
          </label>
          <label className="field">
            <span>Password</span>
            <span className="field-box"><Lock size={16} aria-hidden="true" />
              <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required value={password} onChange={(event) => onPasswordChange(event.target.value)} />
              <button type="button" className="reveal" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </span>
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary auth-submit" type="submit">Sign in <ArrowRight size={16} aria-hidden="true" /></button>
        </form>

        <div className="demo-logins">
          <p>Demo logins</p>
          {demoUsers.map((user) => <button type="button" key={user.email} onClick={() => onDemoFill(user)}>
            <b>{ROLE_SHORT[user.role]}</b><span>{user.email}</span><code>{user.password}</code>
          </button>)}
        </div>
        <p className="auth-note">Demo sign-in only. It is stored in this browser and not connected to a server.</p></>}
      </div>
    </section>
  </main>;
}
