"use client";

import { useState, type FormEvent } from "react";
import { Download, Send } from "lucide-react";
import type { Announcement, Employee, Incident, IncidentType, Leave, Project } from "@/lib/types";
import { daysLeftLabel, daysUntil, expiryStatus, formatDate } from "@/lib/documents";
import { breakdown, formatSAR, recentPeriods } from "@/lib/payroll";
import { downloadPayslip } from "@/lib/payslip";
import { formatRange } from "@/lib/wfh";
import Badge from "@/components/ui/Badge";
import { FIELD_LEAVE_KINDS, leaveBalance, leaveDays, todayKey } from "./fieldLib";

export type LeaveDraft = { kind: string; start: string; end: string; reason: string };
export type ReportDraft = { type: IncidentType; projectId: string; description: string };

/** Leave form with big type buttons, then this person's requests and their status. */
export function LeaveForm({ onSubmit, submitLabel = "Send request" }: { onSubmit: (draft: LeaveDraft) => void; submitLabel?: string }) {
  const [kind, setKind] = useState(FIELD_LEAVE_KINDS[0]);
  const [start, setStart] = useState(todayKey());
  const [end, setEnd] = useState(todayKey());
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!start || !end || end < start) return setError("Pick a start day and an end day on or after it.");
    if (kind !== "Sick leave" && start < todayKey()) return setError("Only sick leave can be for past days.");
    onSubmit({ kind, start, end, reason: reason.trim() });
  };
  return <form className="fp-card fp-form" onSubmit={submit} noValidate>
    <div className="fp-choice" role="group" aria-label="Leave type">{FIELD_LEAVE_KINDS.map((k) => <button key={k} type="button" className={kind === k ? "active" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>{k.replace(" leave", "")}</button>)}</div>
    <div className="fp-two">
      <label>From<input type="date" value={start} onChange={(e) => { setStart(e.target.value); if (e.target.value > end) setEnd(e.target.value); setError(""); }} /></label>
      <label>To<input type="date" value={end} min={start} onChange={(e) => { setEnd(e.target.value); setError(""); }} /></label>
    </div>
    <label>Reason (optional)<textarea rows={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Family visit" /></label>
    {error && <p className="fp-error" role="alert">{error}</p>}
    <button className="fp-bigbtn small" type="submit"><Send size={20} /> {submitLabel}</button>
  </form>;
}

export function LeaveList({ items, empty }: { items: Leave[]; empty: string }) {
  if (!items.length) return <p className="fp-muted center">{empty}</p>;
  return <ul className="fp-list">{items.map((l, i) => <li key={l.id ?? i}>
    <span><b>{l.kind}</b><small>{l.dates} · {leaveDays(l)} day{leaveDays(l) === 1 ? "" : "s"}</small></span><Badge value={l.status} />
  </li>)}</ul>;
}

export function LeaveView({ me, leaves, onSubmit }: { me: Employee; leaves: Leave[]; onSubmit: (draft: LeaveDraft) => void }) {
  const mine = leaves.filter((l) => l.name === me.name);
  return <>
    <p className="fp-balance"><b>{leaveBalance(leaves, me.name)}</b> annual leave days left this year</p>
    <LeaveForm onSubmit={onSubmit} />
    <h2 className="fp-subhead">My requests</h2>
    <LeaveList items={mine} empty="No leave requests yet." />
  </>;
}

export function DocumentsView({ me }: { me: Employee }) {
  const docs = [...(me.documents ?? [])].sort((a, b) => a.expires.localeCompare(b.expires));
  if (!docs.length) return <p className="fp-muted center">No documents on file. Please give copies to the office.</p>;
  return <ul className="fp-list">{docs.map((d) => {
    const days = daysUntil(d.expires); const status = expiryStatus(days);
    return <li key={d.id} className={status === "Valid" ? "" : status === "Expired" ? "danger" : "warn"}>
      <span><b>{d.type}</b><small>{d.number} · expires {formatDate(d.expires)}</small>{status !== "Valid" && <small className="fp-strong">{daysLeftLabel(days)}. Please renew.</small>}</span>
      <Badge value={status} />
    </li>;
  })}</ul>;
}

export function PayslipsView({ me, notify }: { me: Employee; notify: (m: string) => void }) {
  const net = breakdown(me.salary).net;
  return <ul className="fp-list">{recentPeriods(6).map((p) => <li key={p.key}>
    <span><b>{p.label}</b><small>Net pay {formatSAR(net)} · paid {p.payDate}</small></span>
    <button className="fp-btn ghost" onClick={() => { downloadPayslip(me, p); notify(`${p.label} payslip downloaded`); }} aria-label={`Download ${p.label} payslip`}><Download size={17} /> PDF</button>
  </li>)}</ul>;
}

export function NewsView({ items }: { items: Announcement[] }) {
  if (!items.length) return <p className="fp-muted center">No news yet.</p>;
  return <div className="fp-news">{items.map((a) => <article key={a.id} className="fp-card">
    <small>{new Date(a.publishedAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}{a.priority === "Important" ? " · Important" : ""}</small>
    <h2>{a.title}</h2><p>{a.body}</p>
  </article>)}</div>;
}

const REPORT_TYPES: IncidentType[] = ["Accident", "Near miss", "Missing tool", "Site issue"];

export function ReportView({ me, sites, preset, incidents, onSend }: { me: Employee; sites: Project[]; preset: Partial<ReportDraft>; incidents: Incident[]; onSend: (draft: ReportDraft) => void }) {
  const [type, setType] = useState<IncidentType>(preset.type ?? "Site issue");
  const [projectId, setProjectId] = useState(preset.projectId ?? sites[0]?.id ?? "");
  const [description, setDescription] = useState(preset.description ?? "");
  const [error, setError] = useState("");
  const mine = incidents.filter((i) => i.reportedBy === me.name).slice(0, 5);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!projectId) return setError("You are not on a site. Please call the office.");
    if (description.trim().length < 5) return setError("Say what happened in a few words.");
    onSend({ type, projectId, description: description.trim() });
  };
  return <>
    <form className="fp-card fp-form" onSubmit={submit} noValidate>
      <div className="fp-choice two" role="group" aria-label="What happened">{REPORT_TYPES.map((t) => <button key={t} type="button" className={type === t ? "active" : ""} aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}</div>
      {sites.length > 1 && <label>Site<select value={projectId} onChange={(e) => setProjectId(e.target.value)}>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {sites.length === 1 && <p className="fp-muted">Site: <b>{sites[0].name}</b></p>}
      <label>What happened?<textarea rows={3} maxLength={300} value={description} onChange={(e) => { setDescription(e.target.value); setError(""); }} placeholder="e.g. Ladder on level 3 is broken" /></label>
      {error && <p className="fp-error" role="alert">{error}</p>}
      <button className="fp-bigbtn small danger" type="submit"><Send size={20} /> Send report</button>
      <p className="fp-muted small center">If someone is hurt, call 997 first.</p>
    </form>
    {mine.length > 0 && <>
      <h2 className="fp-subhead">My reports</h2>
      <ul className="fp-list">{mine.map((i) => <li key={i.id}><span><b>{i.type}</b><small>{formatRange(i.date, i.date)} · {i.description}</small></span><Badge value={i.status} /></li>)}</ul>
    </>}
  </>;
}
