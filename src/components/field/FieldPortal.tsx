"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, Clock3, FileText, Home, LogIn, LogOut, MapPin, Megaphone, Moon, Navigation, Phone, Receipt, Sun, TriangleAlert, Users, Wallet, Wrench, UserRound } from "lucide-react";
import type { Announcement, CrewAssignment, DemoUser, Employee, ExpenseClaim, FieldMark, Incident, Leave, PayrollRecords, Project, Tool } from "@/lib/types";
import { claimStatus, payMonthFor, paydayOf } from "@/lib/finance";
import { formatSAR } from "@/lib/payroll";
import Badge from "@/components/ui/Badge";
import { approvalLabel } from "@/lib/approvals";
import MyProfilePage from "@/components/employees/MyProfilePage";
import { holidayName, isWorkday } from "@/lib/attendance";
import { daysLeftLabel, documentIssue, formatDate, rowLabel } from "@/lib/documents";
import { reaches } from "@/lib/audience";
import LanguageToggle from "@/components/i18n/LanguageToggle";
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
  /** The approving manager, shown on My profile. */
  reportsTo?: Employee;
  notify: (message: string) => void; dark: boolean; onToggleTheme: () => void; onSignOut: () => void;
};
type View = "profile" | "home" | "expenses" | "leave" | "documents" | "payslips" | "news" | "report" | "crew" | "worker-leave" | "tools";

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
      case "expenses": return back("Expenses", <ExpenseView sites={mySites} claims={props.claims.filter((c) => c.employeeId === me.id).sort((a, b) => b.date.localeCompare(a.date)).map((claim) => ({ claim, status: approvalLabel(claim, claimStatus(claim, props.payroll)) }))}
        onSubmit={(draft) => { props.onClaim(draft); setView("home"); }} />);
      case "profile": return back("My profile", <>
        <MyProfilePage compact me={me} account={user} reportsTo={props.reportsTo} />
        <button type="button" className="fp-btn ghost wide fp-signout" onClick={onSignOut}><LogOut size={18} /> Sign out</button>
      </>);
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
  const firstName = me.name.split(" ")[0];
  const dateLine = new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });

  /** Check-in state inside the Today card: one big button, or a short status line. */
  const checkBlock = () => !workday ? <p className="fp-today-note">Day off today{holidayName(new Date()) ? ` (${holidayName(new Date())})` : ""}.</p>
    : myMark?.status === "Absent" ? <p className="fp-today-note">Marked absent today by {myMark.markedBy}. Call your supervisor if this is wrong.</p>
    : myMark?.checkOutAt ? <p className="fp-today-note">Day complete: {clock(myMark.checkInAt!)} – {clock(myMark.checkOutAt)}</p>
    : myMark?.checkInAt ? <>
      <p className="fp-today-live"><span className="fp-dot" /> On site since {clock(myMark.checkInAt)} · {minutesLabel(Math.max(0, Math.round((Date.now() - new Date(myMark.checkInAt).getTime()) / 60000)))} so far</p>
      {!myMark.self && <p className="fp-today-sub">Marked present by {myMark.markedBy}</p>}
      <button className="fp-checkbtn out" onClick={checkOut}><LogOut size={24} /> Check out</button>
    </>
    : <>
      <button className="fp-checkbtn" onClick={checkIn} disabled={busy}><LogIn size={24} /> {busy ? "Getting location…" : "Check in"}</button>
      <p className="fp-today-sub center">Your location is saved with your check-in.</p>
    </>;

  /**
   * The worker's own dashboard (R, 2026-12-08): where their leave and claims are in the approval chain,
   * who they report to, and their next payday.
   */
  const requestsCard = () => {
    const myLeave = leaves.filter((l) => l.name === me.name).map((l) => ({ key: `l${l.id ?? l.dates}`, title: l.kind, detail: l.dates, status: approvalLabel(l), date: l.start ?? "" }));
    const myClaims = props.claims.filter((c) => c.employeeId === me.id).map((c) => ({ key: `c${c.id}`, title: `${c.category} claim`, detail: formatSAR(c.amount), status: approvalLabel(c, claimStatus(c, props.payroll)), date: c.date }));
    const requests = [...myLeave, ...myClaims].sort((a, b) => b.date.localeCompare(a.date));
    return <section className="fp-card fp-requests" aria-labelledby="fp-req-title">
      <div className="fp-section-head"><h2 id="fp-req-title">My requests</h2></div>
      {requests.length === 0 ? <p className="fp-muted small">No leave or claims yet.</p>
        : <ul className="fp-list">{requests.slice(0, 4).map((r) => <li key={r.key}><span><b>{r.title}</b><small>{r.detail}</small></span><Badge value={r.status} /></li>)}</ul>}
      <div className="fp-facts">
        <div><small>Next payday</small><b>{formatDate(paydayOf(payMonthFor()))}</b></div>
        <div><small>Reports to</small><b>{props.reportsTo ? props.reportsTo.name : "Admin"}</b></div>
      </div>
    </section>;
  };

  const home = () => <>
    {docAlert && <button className="fp-alert" onClick={() => setView("documents")}><TriangleAlert size={20} /><span><b>{rowLabel(docAlert)} {docAlert.status === "Expired" ? "expired" : `expires ${formatDate(docAlert.doc.expires)}`}</b>{docAlert.status === "Expired" ? "Please renew it with HR now." : `${daysLeftLabel(docAlert.daysLeft)}. Please start the renewal with HR.`}</span></button>}

    {/* Today: where to go and the check-in button, in one card (R, 2026-12-08: simple and modern). */}
    <section className="fp-today" aria-label="Today">
      <p className="fp-today-date">{dateLine}</p>
      {site ? <>
        <h2 className="fp-today-site">{site.name}</h2>
        <p className="fp-today-sub"><MapPin size={14} /> {site.site}, {site.city}</p>
        <div className="fp-today-row">
          <span className="fp-pill"><Clock3 size={14} /> <bdi>{shiftLabel(me)}</bdi></span>
          <a className="fp-pill link" href={mapLink(site)} target="_blank" rel="noreferrer"><Navigation size={14} /> Map</a>
          {boss?.phone && boss.phone !== "—" && <a className="fp-pill link" href={`tel:${boss.phone.replace(/\s/g, "")}`}><Phone size={14} /> {site.supervisorId === me.id ? "Backup" : "Supervisor"}</a>}
        </div>
      </> : <h2 className="fp-today-site">No site today</h2>}
      {!site && <p className="fp-today-sub">Please call the office.</p>}
      <div className="fp-today-check">{checkBlock()}</div>
    </section>

    <section className="fp-stats" aria-label="This month">
      <div><b>{month.days}</b><span>Days worked</span></div>
      <div><b>{minutesLabel(month.overtime)}</b><span>Overtime</span></div>
      <div><b>{leaveBalance(leaves, me.name)}</b><span>Leave left</span></div>
    </section>

    {supervisor && <CrewCard me={me} employees={props.employees} projects={projects} crew={crew} onOpen={() => setView("crew")} />}

    <section aria-labelledby="fp-actions-title">
      <h2 id="fp-actions-title" className="fp-section-title">Quick actions</h2>
      <nav className="fp-actions" aria-label="Quick actions">
        {supervisor && <Tile icon={<Users />} label="My crew" onClick={() => setView("crew")} />}
        <Tile icon={<CalendarDays />} label="Leave" onClick={() => setView("leave")} />
        {supervisor && <Tile icon={<CalendarDays />} label="Worker leave" onClick={() => setView("worker-leave")} />}
        <Tile icon={<Receipt />} label="Expenses" onClick={() => setView("expenses")} />
        <Tile icon={<Wallet />} label="Payslips" onClick={() => setView("payslips")} />
        <Tile icon={<FileText />} label="Documents" onClick={() => setView("documents")} alert={!!docAlert} />
        <Tile icon={<Megaphone />} label="News" onClick={() => setView("news")} />
        {supervisor && <Tile icon={<Wrench />} label="Site tools" onClick={() => setView("tools")} />}
        <Tile icon={<UserRound />} label="Profile" onClick={() => setView("profile")} />
        <Tile icon={<TriangleAlert />} label="Report" onClick={() => open("report")} tone="danger" />
      </nav>
    </section>

    {requestsCard()}

    <InstallAppCard />
  </>;

  const tabs: { view: View; label: string; icon: ReactNode }[] = [
    { view: "home", label: "Home", icon: <Home size={22} /> },
    { view: "leave", label: "Leave", icon: <CalendarDays size={22} /> },
    { view: "payslips", label: "Pay", icon: <Wallet size={22} /> },
    { view: "profile", label: "Profile", icon: <UserRound size={22} /> },
  ];

  return <div className={`fp ${dark ? "dark" : ""}`}>
    <header className="fp-top">
      <button type="button" className="fp-avatar" style={{ background: me.color }} onClick={() => setView("profile")} aria-label="Open my profile">{me.initials}</button>
      <div className="fp-top-hello"><small>{supervisor ? "Supervisor" : "Site worker"}</small><b><span>Hello</span>, <span data-no-translate>{firstName}</span></b></div>
      <LanguageToggle className="fp-icon" />
      <button className="fp-icon" onClick={onToggleTheme} aria-label={dark ? "Use light theme" : "Use dark theme"}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
    </header>
    <main className="fp-main">{page()}</main>
    {/* Bottom tab bar: the four things workers open most, always one tap away. */}
    <nav className="fp-tabbar" aria-label="Main">
      {tabs.map((t) => <button key={t.view} type="button" className={view === t.view ? "active" : ""} aria-current={view === t.view ? "page" : undefined} onClick={() => setView(t.view)}>{t.icon}<span>{t.label}</span></button>)}
    </nav>
  </div>;
}

function Tile({ icon, label, onClick, tone, alert }: { icon: ReactNode; label: string; onClick: () => void; tone?: "primary" | "danger"; alert?: boolean }) {
  return <button className={`fp-action${tone ? ` ${tone}` : ""}`} onClick={onClick}>
    <span className="fp-action-icon">{icon}{alert && <i className="fp-tile-dot" aria-label="Needs attention" />}</span><span className="fp-action-label">{label}</span>
  </button>;
}
