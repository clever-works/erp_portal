"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Employee } from "@/lib/types";
import { accountTypeOf } from "@/lib/approvals";
import { canHaveLogin, loginName, portalNames, realEmail, usesEmployeeId, type LoginAction, type StaffLogins } from "@/lib/logins";
import { confirmAction } from "@/lib/i18n/lang";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "Portal sign-in" on a person's profile (Admin only): create it, send it again, or switch it off. */
export default function StaffLoginSection({ person, logins, isMe, onChange }: { person: Employee; logins: StaffLogins; isMe: boolean; onChange: (change: LoginAction) => Promise<string> }) {
  const login = logins?.find((l) => l.employeeId === person.id);
  const [email, setEmail] = useState(login && !usesEmployeeId(login.email) ? login.email : realEmail(person));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (change: LoginAction) => {
    if (busy) return;
    setBusy(true); setError("");
    const problem = await onChange(change).catch(() => "That did not work. Check your connection and try again.");
    setBusy(false); setError(problem);
  };
  const problem = error && <p className="field-error" role="alert">{error}</p>;
  const address = email.trim().toLowerCase();
  const emailBox = <div className="formrow"><label htmlFor="login-for-email">Their email</label>
    <input id="login-for-email" type="email" dir="ltr" placeholder="name@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} /></div>;
  const withEmail = (send: (address: string) => LoginAction) => {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) void run(send(address)); else setError("Enter a valid email address.");
  };

  if (logins === null) return <p className="form-hint">Sign-ins can&apos;t be managed here yet: the database is not set up for it, or could not be reached.</p>;

  if (!login) {
    if (person.status === "Inactive") return <p className="form-hint">No sign-in. Reactivate this person first to create one.</p>;
    if (!canHaveLogin(person)) return <p className="form-hint">No sign-in. To create one, first choose Admin, Manager or Site worker in Edit details.</p>;
    const accountType = accountTypeOf(person);
    return <div className="login-box">
      <div className="profile-details"><div><small>Status</small><strong><Badge value="No sign-in" /></strong></div><div><small>Will open</small><strong>{`${accountType} portal`}</strong></div></div>
      {accountType === "Admin" && <p className="form-hint">This person will have full access, including salaries and other people&apos;s sign-ins.</p>}
      {emailBox}{problem}
      <div className="pf-form-actions">
        <button type="button" className="primary" disabled={busy} onClick={() => withEmail((to) => ({ action: "create", accountType, email: to }))}>Email an invitation</button>
        <button type="button" className="outline" disabled={busy} onClick={() => void run({ action: "create", accountType })}>No email: get a link</button>
      </div>
      <p className="form-hint">Either way, they choose their own password. They can sign in with their Employee ID, or their email if they have one.</p>
    </div>;
  }

  const byId = usesEmployeeId(login.email);
  const status = login.status === "off" ? "Switched off" : login.status === "active" ? "Active" : byId ? "Link not used yet" : "Invited";
  return <div className="login-box">
    <div className="profile-details">
      <div><small>Status</small><strong><Badge value={status} /></strong></div>
      <div><small>Signs in with</small><strong><bdi data-no-translate>{person.id}</bdi>{!byId && <><br /><bdi data-no-translate>{loginName(login.email)}</bdi></>}</strong></div>
      <div><small>Opens</small><strong>{`${portalNames[login.role] ?? login.role} portal`}</strong></div>
      {login.lastSignIn && <div><small>Last sign-in</small><strong>{when(login.lastSignIn)}</strong></div>}
    </div>
    {login.status === "invited" && !byId && emailBox}
    {problem}
    {isMe ? <p className="form-hint">This is your own sign-in. Change your password in My profile.</p> : <div className="pf-form-actions">
      {login.status === "invited" && !byId && <button type="button" className="outline" disabled={busy} onClick={() => withEmail((to) => ({ action: "email", email: to }))}>Send the invitation again</button>}
      {login.status === "active" && !byId && <button type="button" className="outline" disabled={busy} onClick={() => void run({ action: "email" })}>Email a new password link</button>}
      {login.status !== "off" && (byId || login.status === "invited") && <button type="button" className="outline" disabled={busy} onClick={() => void run({ action: "link" })}>New link</button>}
      {login.status === "off"
        ? <button type="button" className="outline success" disabled={busy} onClick={() => void run({ action: "on" })}>Switch on sign-in</button>
        : <button type="button" className="outline danger" disabled={busy} onClick={() => { if (confirmAction("Switch off this sign-in? They lose access straight away, until you switch it on again.")) void run({ action: "off" }); }}>Switch off sign-in</button>}
    </div>}
  </div>;
}

/** The one-time link to copy and pass on: for someone without an email, or when the email to `notSentTo` could not be sent. */
export function LoginLinkModal({ person, link, notSentTo, onClose }: { person: Employee; link: string; notSentTo?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard.writeText(link).then(() => setCopied(true)).catch(() => document.querySelector<HTMLInputElement>("#login-link")?.select());
  return <Modal labelledBy="login-link-title" onClose={onClose}>
    <h2 id="login-link-title">Send this link</h2>
    {notSentTo && <div className="auth-error" style={{ margin: "12px 0" }} role="alert">The email could not be sent. Their sign-in is ready, so send them this link yourself.</div>}
    <p>They open it on their phone and choose their own password.</p>
    <div className="profile-details"><div><small>For</small><strong data-no-translate>{person.name}</strong></div><div><small>Employee ID</small><strong><bdi>{person.id}</bdi></strong></div>{notSentTo && <div><small>Email not sent to</small><strong><bdi data-no-translate>{notSentTo}</bdi></strong></div>}</div>
    <div className="formrow"><label htmlFor="login-link">Link</label><input id="login-link" dir="ltr" readOnly value={link} onFocus={(e) => e.target.select()} /></div>
    <p className="form-hint">Send it only to this person: whoever opens it can set the password. It works once and expires. You can make a new one at any time.</p>
    <ModalActions><button type="button" className="outline" onClick={onClose}>Done</button><button type="button" className="primary" onClick={copy}>{copied ? <><Check size={15} aria-hidden="true" /> Copied</> : <><Copy size={15} aria-hidden="true" /> Copy link</>}</button></ModalActions>
  </Modal>;
}
