"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ClipboardList, Clock3, FileClock, FileText, Home, Timer, LogIn, LogOut, MapPin, Megaphone, Moon, Navigation, Phone, Receipt, Sun, TriangleAlert, Users, Wallet, Wrench, UserRound } from "lucide-react";
import type { Announcement, CrewAssignment, DemoUser, Employee, ExpenseClaim, FieldMark, Incident, Leave, OvertimeApproval, PayrollRecords, Project, ServiceOption, TimeFix, Tool, Vehicle, WorkerDocument } from "@/lib/types";
import { fixFor, monthDays, type TimeFixDraft } from "@/lib/timesheets";
import { monthOptions } from "@/lib/site";
import TimesheetView from "./TimesheetView";
import { requestKey, requestText, type AnyRequest, type ServiceDraft } from "@/lib/services";
import type { LetterDraft } from "@/lib/letters";
import { FieldServicesView } from "@/components/services/MyServicesPanel";
import { claimStatus, payMonthFor, paydayOf } from "@/lib/finance";
import { formatSAR } from "@/lib/payroll";
import Badge from "@/components/ui/Badge";
import { approvalLabel } from "@/lib/approvals";
import MyProfilePage from "@/components/employees/MyProfilePage";
import { formatDay, holidayName, isWorkday } from "@/lib/attendance";
import { daysLeftLabel, documentIssue, formatDate, rowLabel } from "@/lib/documents";
import { reaches } from "@/lib/audience";
import { confirmAction } from "@/lib/i18n/lang";
import LanguageToggle from "@/components/i18n/LanguageToggle";
import WorkerLanguageSelect from "@/components/i18n/WorkerLanguageSelect";
import { ANNUAL_LEAVE_DAYS, clock, getLocation, leaveBalance, mapLink, minutesLabel, monthSummary, shiftLabel, siteOf, supervisedSites, todayKey } from "./fieldLib";
import { FieldCompanyDocuments } from "@/components/documents/CompanyDocumentsPanel";
import { DocumentsView, ExpenseView, LeaveView, NewsView, PayslipsView, ReportView, type ClaimDraft, type LeaveDraft, type ReportDraft } from "./WorkerViews";
import { CrewCard, CrewView, SiteToolsView, WorkerLeaveView } from "./SupervisorViews";
import { useBackLayer } from "@/lib/backStack";
import { noteView } from "@/lib/keepSignedIn";
import InstallAppCard from "@/components/pwa/InstallAppCard";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import MiniDonut from "@/components/ui/MiniDonut";
import HeroTile from "@/components/dashboard/HeroTile";
import PersonalInfoCard from "@/components/dashboard/PersonalInfoCard";
import { tint, todayLabel } from "@/lib/utils";

export type FieldPortalProps = {
  /** The screen that was open before a refresh. */
  startView?: string;
  user: DemoUser; me: Employee; employees: Employee[]; projects: Project[]; crew: CrewAssignment[];
  marks: FieldMark[]; onSaveMarks: (changes: FieldMark[]) => void;
  /** Every site assignment including past ones, and the time corrections. */
  crewHistory: CrewAssignment[]; timeFixes: TimeFix[]; onFixTime: (draft: TimeFixDraft) => void;
  /** Monthly overtime decisions, for the Timesheet and payslips. */
  overtime: OvertimeApproval[];
  leaves: Leave[]; onRequestLeave: (employee: Employee, draft: LeaveDraft, by?: string) => void;
  announcements: Announcement[]; tools: Tool[]; vehicles: Vehicle[]; incidents: Incident[]; onReport: (draft: ReportDraft) => void;
  claims: ExpenseClaim[]; payroll: PayrollRecords; onClaim: (draft: ClaimDraft) => void;
  serviceOptions: ServiceOption[]; serviceRequests: AnyRequest[]; onRequestService: (draft: ServiceDraft) => void; onRequestLetter: (draft: LetterDraft) => void;
  /** The approving manager, shown on My profile. */
  reportsTo?: Employee;
  onAddDocument: (doc: WorkerDocument) => void;
  notify: (message: string) => void; dark: boolean; onToggleTheme: () => void; onSignOut: () => void;
};
type View = "profile" | "home" | "timesheet" | "expenses" | "services" | "leave" | "documents" | "payslips" | "news" | "report" | "crew" | "worker-leave" | "tools";
/** Screens a refresh can open again. The last three are for supervisors only. */
const WORKER_VIEWS: string[] = ["profile", "timesheet", "expenses", "services", "leave", "documents", "payslips", "news", "report"];
const SUPERVISOR_VIEWS = [...WORKER_VIEWS, "crew", "worker-leave", "tools"];

/**
 * Phone-first portal for site workers and supervisors: big buttons, few words.
 * Supervisors get the same screens plus their crew, worker leave and site tools.
 */
export default function FieldPortal(props: FieldPortalProps) {
  const { user, me, projects, crew, marks, onSaveMarks, leaves, announcements, notify, dark, onToggleTheme, onSignOut } = props;
  const supervisor = user.role === "supervisor";
  const [view, setView] = useState<View>(() => (props.startView && (supervisor ? SUPERVISOR_VIEWS : WORKER_VIEWS).includes(props.startView) ? props.startView as View : "home"));
  useEffect(() => { noteView(view); }, [view]);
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
  const month = monthSummary(me, props.crewHistory);
  // Days this month and last month that ended without a check-out and still need a fix.
  const [thisMonth, lastMonth] = monthOptions();
  const missedOut = [thisMonth, lastMonth]
    .flatMap((m) => monthDays(me, props.crewHistory, m.value)).filter((d) => d.noCheckOut && fixFor(props.timeFixes, me.id, d.date)?.status !== "Pending");
  const docAlert = documentIssue(me);
  const news = announcements.filter((a) => reaches(a.audience, me.department));
  const myServices = props.serviceRequests.filter((r) => r.employeeId === me.id);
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
    if (!myMark || !confirmAction("Check out now? You can't check in again today.")) return;
    const now = new Date().toISOString();
    onSaveMarks([{ ...myMark, checkOutAt: now }]);
    notify(`Checked out at ${clock(now)}`);
  };

  const back = (title: string, body: ReactNode) => <div className="fp-view">
    <div className="fp-viewhead"><button className="fp-back" onClick={() => setView("home")} aria-label="Back to home"><ChevronLeft size={22} /></button><h1>{title}</h1></div>
    {body}
  </div>;

  const page = () => {
    switch (view) {
      case "leave": return back("My leave", <LeaveView me={me} leaves={leaves} onSubmit={(draft) => { props.onRequestLeave(me, draft); setView("home"); }} />);
      case "timesheet": return back("Timesheet", <TimesheetView me={me} crew={props.crewHistory} fixes={props.timeFixes} overtime={props.overtime} onFix={props.onFixTime} />);
      case "expenses": return back("Expenses", <ExpenseView sites={mySites} claims={props.claims.filter((c) => c.employeeId === me.id).sort((a, b) => b.date.localeCompare(a.date)).map((claim) => ({ claim, status: approvalLabel(claim, claimStatus(claim, props.payroll)) }))}
        onSubmit={(draft) => { props.onClaim(draft); setView("home"); }} />);
      case "services": return back("Service requests", <FieldServicesView me={me} options={props.serviceOptions} requests={myServices} onSubmit={props.onRequestService} onSubmitLetter={props.onRequestLetter} />);
      case "profile": return back("My profile", <>
        <MyProfilePage compact me={me} account={user} reportsTo={props.reportsTo} leaves={leaves} tools={props.tools} vehicles={props.vehicles} notify={notify} onAddDocument={props.onAddDocument} />
        <button type="button" className="fp-btn ghost wide fp-signout" onClick={onSignOut}><LogOut size={18} /> Sign out</button>
      </>);
      case "documents": return back("Documents", <>
        <h2 className="fp-doc-heading">My documents</h2><DocumentsView me={me} />
        <h2 className="fp-doc-heading">Company documents</h2><FieldCompanyDocuments notify={notify} />
      </>);
      case "payslips": return back("Payslips", <PayslipsView me={me} records={props.payroll} overtime={props.overtime} notify={notify} />);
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

  /** Check-in state inside the Today card: one big button, or a short status line. */
  const checkState = !workday ? "Day off" : myMark?.status === "Absent" ? "Absent" : myMark?.checkOutAt ? "Day complete" : myMark?.checkInAt ? "On site" : "Not checked in";
  const checkBlock = () => !workday ? <p className="fp-big-note">Day off today{holidayName(new Date()) ? ` (${holidayName(new Date())})` : ""}.</p>
    : myMark?.status === "Absent" ? <p className="fp-big-note">Marked absent today by {myMark.markedBy}. Call your supervisor if this is wrong.</p>
    : myMark?.checkOutAt ? <p className="fp-big-note">Day complete: {clock(myMark.checkInAt!)} – {clock(myMark.checkOutAt)}</p>
    : myMark?.checkInAt ? <>
      <p className="fp-status-line"><span className="fp-dot" /> On site since {clock(myMark.checkInAt)} · {minutesLabel(Math.max(0, Math.round((Date.now() - new Date(myMark.checkInAt).getTime()) / 60000)))} so far</p>
      {!myMark.self && <p className="fp-muted small">Marked present by {myMark.markedBy}</p>}
      <button className="fp-bigbtn out" onClick={checkOut}><LogOut size={24} /> Check out</button>
    </>
    : <>
      <button className="fp-bigbtn" onClick={checkIn} disabled={busy}><LogIn size={24} /> {busy ? "Getting location…" : "Check in"}</button>
      <p className="fp-muted small center">Your location is saved with your check-in.</p>
    </>;

  const myLeaveRows = leaves.filter((l) => l.name === me.name).map((l) => ({ key: `l${l.id ?? l.dates}`, title: l.kind, detail: l.dates, status: approvalLabel(l), date: l.start ?? "" }));
  const myClaimRows = props.claims.filter((c) => c.employeeId === me.id).map((c) => ({ key: `c${c.id}`, title: `${c.category} claim`, detail: formatSAR(c.amount), status: approvalLabel(c, claimStatus(c, props.payroll)), date: c.date }));
  const myServiceRows = myServices.map((r) => ({ key: `r-${requestKey(r)}`, title: r.type, detail: requestText(r), status: approvalLabel(r), date: r.requestedAt.slice(0, 10) }));
  const myFixRows = props.timeFixes.filter((f) => f.employeeId === me.id && !f.byAdmin).map((f) => ({ key: `t${f.id}`, title: "Time correction", detail: formatDay(f.date), status: approvalLabel(f), date: f.requestedAt.slice(0, 10) }));
  const requests = [...myLeaveRows, ...myClaimRows, ...myServiceRows, ...myFixRows].sort((a, b) => b.date.localeCompare(a.date));
  const openRequests = requests.filter((r) => r.status === "With manager" || r.status === "Manager approved" || r.status === "Pending").length;
  const leaveLeft = leaveBalance(leaves, me.name);
  const workdaysSoFar = (() => { const now = new Date(); let n = 0; for (let d = 1; d <= now.getDate(); d++) if (isWorkday(new Date(now.getFullYear(), now.getMonth(), d))) n++; return Math.max(n, month.days); })();

  /**
   * Worker dashboard in the same style as the office staff dashboard (R, 2026-12-08): hero greeting with clock,
   * today's job and check-in, stat cards with charts, requests, news and quick actions. Stacks into one column on a phone.
   */
  const home = () => <Bento modern>
    {docAlert && <button className="fp-alert span-12" onClick={() => setView("documents")}><TriangleAlert size={20} /><span><b>{rowLabel(docAlert)} {docAlert.status === "Expired" ? "expired" : `expires ${formatDate(docAlert.doc.expires)}`}</b>{docAlert.status === "Expired" ? "Please renew it with HR now." : `${daysLeftLabel(docAlert.daysLeft)}. Please start the renewal with HR.`}</span></button>}

    {missedOut.length > 0 && <button className="fp-alert span-12" onClick={() => setView("timesheet")}><Clock3 size={20} /><span><b>{missedOut.length === 1 ? "You missed a check-out" : `You missed ${missedOut.length} check-outs`}</b><span>Tap to fix your time.</span></span></button>}

    <div className="span-7 lead-stack">
      <HeroTile className="fp-hero" eyebrow={todayLabel()} title={`Hello ${firstName} 👋`}
        subtitle={<><span>Open requests:</span> <b>{openRequests}</b> <span aria-hidden="true">·</span> <span>Leave days left:</span> <b>{leaveLeft}</b></>}
        actions={<><button className="primary" onClick={() => setView("leave")}><CalendarDays size={15} /> Request leave</button><button className="outline" onClick={() => setView("expenses")}><Receipt size={15} /> Claim expense</button></>} />
      <div className="lead-stats three">
        <StatCard className="span-4" label="Annual leave balance" value={`${leaveLeft} days`} hint={`of ${ANNUAL_LEAVE_DAYS} days this year`}
          chart={<MiniDonut label="Annual leave" center={`${Math.round((leaveLeft / ANNUAL_LEAVE_DAYS) * 100)}%`} segments={[{ label: "Left", value: leaveLeft, color: "var(--primary)" }, { label: "Used", value: ANNUAL_LEAVE_DAYS - leaveLeft, color: "var(--chart-warm)" }]} />} />
        <StatCard className="span-4" label="Days worked" value={`${month.days} days`} hint={`of ${workdaysSoFar} workdays this month`}
          chart={<MiniDonut label="Days worked" center={String(month.days)} segments={[{ label: "Worked", value: month.days, color: "var(--accent)" }, { label: "Not worked", value: Math.max(0, workdaysSoFar - month.days), color: "var(--line-strong)" }]} />} />
        <StatCard className="span-4" label="Overtime this month" value={minutesLabel(month.overtime)} hint={`Next payday ${formatDate(paydayOf(payMonthFor()))}`} icon={Timer} tone="amber" />
      </div>
    </div>

    <Card className="span-5 fp-today-card">
      <PanelHeader title="Today's job" subtitle={site ? `${site.site}, ${site.city}` : "No site today. Please call the office."} action={<Badge value={checkState} />} />
      {site && <>
        <p className="fp-site">{site.name}</p>
        <div className="fp-row">
          <span className="fp-chip"><Clock3 size={15} /> <bdi>{shiftLabel(me)}</bdi></span>
          <a className="fp-btn ghost" href={mapLink(site)} target="_blank" rel="noreferrer"><Navigation size={17} /> Map</a>
          {boss?.phone && boss.phone !== "—" && <a className="fp-btn ghost" href={`tel:${boss.phone.replace(/\s/g, "")}`}><Phone size={17} /> Call</a>}
        </div>
        {boss && <p className="fp-muted small"><MapPin size={13} /> {site.supervisorId === me.id ? "Backup supervisor" : "Supervisor"}: <b>{boss.name}</b></p>}
      </>}
      <div className="fp-check-area">{checkBlock()}</div>
    </Card>

    <PersonalInfoCard wide className="span-12" user={user} employees={props.employees} manager={props.reportsTo} onOpenProfile={() => setView("profile")} />

    {supervisor && <div className="span-12"><CrewCard me={me} employees={props.employees} projects={projects} crew={crew} onOpen={() => setView("crew")} /></div>}

    <Card className="span-6">
      <PanelHeader title="My requests" subtitle={!props.reportsTo && me.managerId ? "Your manager approves first, then Admin" : `Reports to ${props.reportsTo ? props.reportsTo.name : "Admin"}`} action={<button className="linkbtn" onClick={() => setView("leave")}>View leave</button>} />
      {requests.length === 0 ? <p className="fp-muted small">No requests yet.</p>
        : <ul className="fp-list">{requests.slice(0, 3).map((r) => <li key={r.key}><span><b>{r.title}</b><small>{r.detail}</small></span><Badge value={r.status} /></li>)}</ul>}
    </Card>
    <Card className="span-6">
      <PanelHeader title="Company announcements" subtitle="Updates for your team" action={<button className="linkbtn" onClick={() => setView("news")}>View all</button>} />
      {news.length === 0 && <div className="employee-news"><span>No announcements for your department yet.</span></div>}
      {[...news].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 2).map((item) => <div className="employee-news" key={item.id}><strong>{item.title}</strong><span>{item.body.length > 80 ? `${item.body.slice(0, 77)}…` : item.body}</span></div>)}
    </Card>
    <Card className="span-12 fp-actions-wide">
      <PanelHeader title="Quick actions" subtitle="Everything else, one tap away" />
      <nav className="fp-actions" aria-label="Quick actions">
        {supervisor && <Tile icon={<Users />} label="My crew" onClick={() => setView("crew")} />}
        {supervisor && <Tile icon={<CalendarDays />} label="Worker leave" onClick={() => setView("worker-leave")} />}
        <Tile icon={<FileClock />} label="Timesheet" onClick={() => setView("timesheet")} alert={missedOut.length > 0} />
        <Tile icon={<CalendarDays />} label="Leave"onClick={() => setView("leave")} />
        <Tile icon={<Receipt />} label="Expenses" onClick={() => setView("expenses")} />
        <Tile icon={<ClipboardList />} label="Services" onClick={() => setView("services")} />
        <Tile icon={<Wallet />} label="Payslips" onClick={() => setView("payslips")} />
        <Tile icon={<FileText />} label="Documents" onClick={() => setView("documents")} alert={!!docAlert} />
        <Tile icon={<Megaphone />} label="News" onClick={() => setView("news")} />
        {supervisor && <Tile icon={<Wrench />} label="Site tools" onClick={() => setView("tools")} />}
        <Tile icon={<UserRound />} label="Profile" onClick={() => setView("profile")} />
        <Tile icon={<TriangleAlert />} label="Report" onClick={() => open("report")} tone="danger" />
      </nav>
    </Card>

    <div className="span-12"><InstallAppCard /></div>
  </Bento>;

  const tabs: { view: View; label: string; icon: ReactNode }[] = [
    { view: "home", label: "Home", icon: <Home size={22} /> },
    { view: "leave", label: "Leave", icon: <CalendarDays size={22} /> },
    { view: "payslips", label: "Pay", icon: <Wallet size={22} /> },
    { view: "profile", label: "Profile", icon: <UserRound size={22} /> },
  ];

  return <div className={`fp ${dark ? "dark" : ""}`}>
    <header className="fp-top">
      <button type="button" className="fp-avatar" style={{ background: tint(me.color) }} onClick={() => setView("profile")} aria-label="Open my profile">{me.initials}</button>
      <div className="fp-top-hello"><small>{supervisor ? "Supervisor" : "Site worker"}</small><b><span>Hello</span>, <span data-no-translate>{firstName}</span></b></div>
      {/* Hindi and Urdu are for site workers only (R, 2026-12-31); supervisors keep English and Arabic. */}
      {supervisor ? <LanguageToggle className="fp-icon" /> : <WorkerLanguageSelect />}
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
