"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, Clock3, FileText, HardHat, LogIn, LogOut, MapPin, Megaphone, Moon, Navigation, Phone, Receipt, Sun, TriangleAlert, Users, Wallet, Wrench } from "lucide-react";
import type { Announcement, CrewAssignment, DemoUser, Employee, ExpenseClaim, FieldMark, Incident, Leave, PayrollRecords, Project, Tool } from "@/lib/types";
import { claimStatus } from "@/lib/finance";
import { holidayName, isWorkday } from "@/lib/attendance";
import { daysLeftLabel, documentIssue, formatDate, rowLabel } from "@/lib/documents";
import { reaches } from "@/lib/audience";
import { BrandMark } from "@/components/layout/Brand";
import { clock, getLocation, leaveBalance, mapLink, minutesLabel, monthSummary, shiftLabel, siteOf, supervisedSites, todayKey } from "./fieldLib";
import { DocumentsView, ExpenseView, LeaveView, NewsView, PayslipsView, ReportView, type ClaimDraft, type LeaveDraft, type ReportDraft } from "./WorkerViews";
import { CrewCard, CrewView, SiteToolsView, WorkerLeaveView } from "./SupervisorViews";
import { useBackLayer } from "@/lib/backStack";
import InstallAppCard from "@/components/pwa/InstallAppCard";

export type FieldPortalProps = {
  user: DemoUser; me: Employee; employees: Employee[]; projects: Project[]; crew: CrewAssignment[];
  marks: FieldMark[]; onSaveMarks: (changes: FieldMark[]) => void;
  leaves: Leave[]; onRequestLeave: (employee: Employee, draft: LeaveDraft, by?: string) => void;
  announcements: Announcement[]; tools: Tool[]; incidents: Incident[]; onReport: (draft: ReportDraft) => void;
  claims: ExpenseClaim[]; payroll: PayrollRecords; onClaim: (draft: ClaimDraft) => void;
  notify: (message: string) => void; dark: boolean; onToggleTheme: () => void; onSignOut: () => void;
};
type View = "home" | "expenses" | "leave" | "documents" | "payslips" | "news" | "report" | "crew" | "worker-leave" | "tools";

/**
 * Phone-first portal for site workers and supervisors: big buttons, few words.
 * Supervisors get the same screens plus their crew, worker leave and site tools.
 */
export default function FieldPortal(props: FieldPortalProps) {
  const { user, me, projects, crew, marks, onSaveMarks, leaves, announcements, notify, dark, onToggleTheme, onSignOut } = props;
  const supervisor = user.role === "supervisor";
  const [view, setView] = useState<View>("home");
  useBackLayer(view !== "home", () => setView("home"));
  const [reportPreset, setReportPreset] = useState<Partial<ReportDraft>>({});
  const [busy, setBusy] = useState(false);
  // Refresh every minute so "so far" hours keep moving.
  const [, setTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 60000); return () => window.clearInterval(t); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [view]);

  const site = siteOf(crew, projects, me.id) ?? (supervisor ? supervisedSites(projects, me.id).find((p) => p.supervisorId === me.id) : undefined);
  const boss = site ? props.employees.find((e) => e.id === (site.supervisorId === me.id ? site.backupSupervisorId : site.supervisorId)) : undefined;
  const today = todayKey();
  const myMark = marks.find((m) => m.employeeId === me.id && m.date === today);
  const month = monthSummary(me, crew);
  const docAlert = documentIssue(me);
  const news = announcements.filter((a) => reaches(a.audience, me.department));
  const mySites = supervisor ? supervisedSites(projects, me.id) : site ? [site] : [];
  const open = (next: View, preset: Partial<ReportDraft> = {}) => { setReportPreset(preset); setView(next); };

  const checkIn = async () => {
    setBusy(true);
    const location = await getLocation();
    const now = new Date().toISOString();
    onSaveMarks([{ date: today, employeeId: me.id, projectId: site?.id ?? null, status: "Present", checkInAt: now, location, markedBy: me.name, self: true }]);
    setBusy(false);
    notify(`Checked in at ${clock(now)}${location ? "" : " (location not shared)"}`);
  };
  const checkOut = () => {
    if (!myMark) return;
    const now = new Date().toISOString();
    onSaveMarks([{ ...myMark, checkOutAt: now }]);
    notify(`Checked out at ${clock(now)}`);
  };

  const back = (title: string, body: ReactNode) => <>
    <div className="fp-viewhead"><button className="fp-back" onClick={() => setView("home")} aria-label="Back to home"><ChevronLeft size={22} /></button><h1>{title}</h1></div>
    {body}
  </>;

  const page = () => {
    switch (view) {
      case "leave": return back("My leave", <LeaveView me={me} leaves={leaves} onSubmit={(draft) => { props.onRequestLeave(me, draft); setView("home"); }} />);
      case "expenses": return back("Expenses", <ExpenseView sites={mySites} claims={props.claims.filter((c) => c.employeeId === me.id).sort((a, b) => b.date.localeCompare(a.date)).map((claim) => ({ claim, status: claimStatus(claim, props.payroll) }))}
        onSubmit={(draft) => { props.onClaim(draft); setView("home"); }} />);
      case "documents": return back("My documents", <DocumentsView me={me} />);
      case "payslips": return back("Payslips", <PayslipsView me={me} notify={notify} />);
      case "news": return back("News", <NewsView items={news} />);
      case "report": return back("Report a problem", <ReportView me={me} sites={mySites} preset={reportPreset} incidents={props.incidents}
        onSend={(draft) => { props.onReport(draft); setView("home"); }} />);
      case "crew": return back("My crew today", <CrewView me={me} employees={props.employees} projects={projects} crew={crew} marks={marks} onSaveMarks={onSaveMarks} notify={notify} />);
      case "worker-leave": return back("Leave for a worker", <WorkerLeaveView me={me} employees={props.employees} projects={projects} crew={crew} leaves={leaves} onSubmit={(worker, draft) => { props.onRequestLeave(worker, draft, me.name); setView("home"); }} />);
      case "tools": return back("Tools at my sites", <SiteToolsView me={me} tools={props.tools} projects={projects} employees={props.employees} onReportMissing={(tool) => open("report", { type: "Missing tool", projectId: tool.projectId, description: `${tool.name} (${tool.serial}) is missing.` })} />);
      default: return home();
    }
  };

  const workday = isWorkday(new Date());
  const home = () => <>
    <section className="fp-hello">
      <span className="fp-avatar" style={{ background: me.color }}>{me.initials}</span>
      <div><h1>Hello {me.name}</h1><p>{me.role} · {new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}</p></div>
    </section>

    <InstallAppCard />

    {docAlert && <button className="fp-alert" onClick={() => setView("documents")}><TriangleAlert size={20} /><span><b>{rowLabel(docAlert)} {docAlert.status === "Expired" ? "expired" : `expires ${formatDate(docAlert.doc.expires)}`}</b>{docAlert.status === "Expired" ? "Please renew it with HR now." : `${daysLeftLabel(docAlert.daysLeft)}. Please start the renewal with HR.`}</span></button>}

    <section className="fp-card fp-job">
      <h2><HardHat size={18} /> Today&apos;s job</h2>
      {site ? <>
        <p className="fp-site">{site.name}</p>
        <p className="fp-muted"><MapPin size={15} /> {site.site}, {site.city}</p>
        <div className="fp-row">
          <span className="fp-chip"><Clock3 size={15} /> {shiftLabel(me)}</span>
          <a className="fp-btn ghost" href={mapLink(site)} target="_blank" rel="noreferrer"><Navigation size={17} /> Map</a>
        </div>
        {boss && <div className="fp-boss">
          <span><small>{site.supervisorId === me.id ? "Backup supervisor" : "Supervisor"}</small><b>{boss.name}</b></span>
          {boss.phone && boss.phone !== "—" && <a className="fp-btn ghost" href={`tel:${boss.phone.replace(/\s/g, "")}`}><Phone size={17} /> Call</a>}
        </div>}
      </> : <p className="fp-muted">No site today. Please call the office.</p>}
    </section>

    <section className="fp-card fp-check">
      {!workday ? <p className="fp-big-note">Day off today{holidayName(new Date()) ? ` (${holidayName(new Date())})` : ""}.</p>
        : myMark?.status === "Absent" ? <p className="fp-big-note">Marked absent today by {myMark.markedBy}. Call your supervisor if this is wrong.</p>
        : myMark?.checkOutAt ? <p className="fp-big-note">Day complete: {clock(myMark.checkInAt!)} – {clock(myMark.checkOutAt)}</p>
        : myMark?.checkInAt ? <>
          <p className="fp-status-line"><span className="fp-dot" /> On site since {clock(myMark.checkInAt)} · {minutesLabel(Math.max(0, Math.round((Date.now() - new Date(myMark.checkInAt).getTime()) / 60000)))} so far</p>
          {!myMark.self && <p className="fp-muted small">Marked present by {myMark.markedBy}</p>}
          <button className="fp-bigbtn out" onClick={checkOut}><LogOut size={26} /> Check out</button>
        </>
        : <>
          <button className="fp-bigbtn" onClick={checkIn} disabled={busy}><LogIn size={26} /> {busy ? "Getting location…" : "Check in"}</button>
          <p className="fp-muted small center">Your location is saved with your check-in.</p>
        </>}
    </section>

    {supervisor && <CrewCard me={me} employees={props.employees} projects={projects} crew={crew} onOpen={() => setView("crew")} />}

    <section className="fp-stats" aria-label="This month">
      <div><b>{month.days}</b><span>Days worked</span></div>
      <div><b>{minutesLabel(month.overtime)}</b><span>Overtime</span></div>
      <div><b>{leaveBalance(leaves, me.name)}</b><span>Leave days left</span></div>
    </section>

    <nav className="fp-tiles" aria-label="Menu">
      {supervisor && <Tile icon={<Users />} label="My crew" onClick={() => setView("crew")} tone="primary" />}
      <Tile icon={<CalendarDays />} label="Leave" onClick={() => setView("leave")} />
      {supervisor && <Tile icon={<CalendarDays />} label="Worker leave" onClick={() => setView("worker-leave")} />}
      <Tile icon={<FileText />} label="Documents" onClick={() => setView("documents")} alert={!!docAlert} />
      <Tile icon={<Wallet />} label="Payslips" onClick={() => setView("payslips")} />
      <Tile icon={<Receipt />} label="Expenses" onClick={() => setView("expenses")} />
      <Tile icon={<Megaphone />} label="News" onClick={() => setView("news")} />
      {supervisor && <Tile icon={<Wrench />} label="Site tools" onClick={() => setView("tools")} />}
      <Tile icon={<TriangleAlert />} label="Report a problem" onClick={() => open("report")} tone="danger" />
    </nav>
  </>;

  return <div className={`fp ${dark ? "dark" : ""}`}>
    <header className="fp-top">
      <span className="brandmark"><BrandMark size={16} /></span><b>Bcore</b>
      <span className="fp-role">{supervisor ? "Supervisor" : "Site worker"}</span>
      <button className="fp-icon" onClick={onToggleTheme} aria-label={dark ? "Use light theme" : "Use dark theme"}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
      <button className="fp-icon" onClick={onSignOut} aria-label="Sign out"><LogOut size={20} /></button>
    </header>
    <main className="fp-main">{page()}</main>
  </div>;
}

function Tile({ icon, label, onClick, tone, alert }: { icon: ReactNode; label: string; onClick: () => void; tone?: "primary" | "danger"; alert?: boolean }) {
  return <button className={`fp-tile${tone ? ` ${tone}` : ""}`} onClick={onClick}>
    <span className="fp-tile-icon">{icon}{alert && <i className="fp-tile-dot" aria-label="Needs attention" />}</span>{label}
  </button>;
}
