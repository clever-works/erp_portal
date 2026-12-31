import { Building2, CalendarDays, ClipboardList, History, Hourglass, IdCard, Receipt, Users } from "lucide-react";
import type { CrewAssignment, DemoUser, Department, Employee, Incident, Leave, Project } from "@/lib/types";
import type { AnyRequest } from "@/lib/services";
import { documentRows } from "@/lib/documents";
import { awaitingAdmin } from "@/lib/approvals";
import { holidayName, isWorkday, onLeaveOn, recordsBetween, summarize } from "@/lib/attendance";
import DocumentAlertsCard from "./DocumentAlertsCard";
import { localDateKey, todayLabel } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import EmployeeTable from "@/components/employees/EmployeeTable";
import HeroTile from "./HeroTile";
import PersonalInfoCard from "./PersonalInfoCard";
import WorkforceChart from "./WorkforceChart";
import AttendanceRing from "./AttendanceRing";
import LeaveRequestsCard from "./LeaveRequestsCard";
import TaskList from "./TaskList";
import QuickLinks from "./QuickLinks";
import ActionTiles, { type ActionTile } from "./ActionTiles";
import OpenIncidentsCard from "./OpenIncidentsCard";
import PendingPaymentsCard, { sar, type FinanceData } from "./PendingPaymentsCard";

type AdminDashboardProps = {
  user: DemoUser;
  employees: Employee[];
  departments: Department[];
  leaves: Leave[];
  pendingCount: number;
  /** All service and letter requests: the dashboard counts the pending ones. */
  requests: AnyRequest[];
  projects: Project[];
  crew: CrewAssignment[];
  incidents: Incident[];
  /** Used only for the claims and payments tiles, which show only to accounts that can open those pages. */
  finance: FinanceData;
  /** Time corrections and overtime waiting for this account. `overtime` is undefined when it doesn't approve overtime (HR). */
  timeWaiting: { fixes: number; overtime?: number };
  /** Opens Attendance on that tab. */
  onReviewTime: (tab: "fixes" | "overtime") => void;
  onUpdateLeave: (index: number, status: string) => void;
  onNavigate: (page: string) => void;
  onSelectEmployee: (employee: Employee) => void;
  /** Pages this account can open (HR has fewer): hides the sites card and shortcuts it can't use. */
  canOpen?: (page: string) => boolean;
};

/**
 * Admin and HR home. Order set by R (2026-12-31): one row of totals, then what needs action (open incidents, approvals, pending payments),
 * then documents, attendance and sites, and the profile, workforce chart and newest employees at the bottom.
 */
export default function AdminDashboard({ user, employees, departments, leaves, pendingCount, requests, projects, crew, incidents, finance, timeWaiting, onReviewTime, onUpdateLeave, onNavigate, onSelectEmployee, canOpen = () => true }: AdminDashboardProps) {
  const now = new Date();
  const staff = employees.filter((e) => e.status !== "Inactive");
  const joinedThisMonth = staff.filter((e) => e.details?.hireDate?.startsWith(localDateKey(now).slice(0, 7))).length;
  const pendingRequests = requests.filter(awaitingAdmin);
  const todayKey = localDateKey(now);
  const newToday = pendingRequests.filter((r) => localDateKey(new Date(r.requestedAt)) === todayKey).length;
  const onLeaveToday = staff.filter((e) => onLeaveOn(e, todayKey)).length;
  // Approved leave that starts in the next seven days.
  const weekAhead = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
  const upcomingLeave = leaves.filter((l) => l.status === "Approved" && l.start && l.start > todayKey && l.start <= weekAhead).length;
  // Today's check-ins, supervisor marks and leave. Anyone without one of these has not checked in yet.
  const todayRecords = recordsBetween(staff, now, now, undefined, now);
  const today = summarize(todayRecords);
  const dayOff = isWorkday(now) ? undefined : holidayName(now) ? `Day off: ${holidayName(now)}` : "Friday, the weekly day off";
  /** Click handler for a stat box, only when this account can open that page. */
  const link = (page: string) => (canOpen(page) ? () => onNavigate(page) : undefined);
  const viewAll = (page: string) => <button className="linkbtn" onClick={() => onNavigate(page)}>View all</button>;
  const docRows = documentRows(employees);
  const docAlerts = docRows.filter((r) => r.status !== "Valid").length;
  const activeSites = projects.filter((p) => p.status === "Active");
  const showSites = canOpen("Projects");
  const showSafety = canOpen("Safety & incidents");
  const openIncidents = showSafety ? incidents.filter((i) => i.status === "Open") : [];

  // Everything waiting for this account's decision, one tile per page.
  const claimsWaiting = finance.claims.filter(awaitingAdmin);
  const contractWaiting = finance.contractPayments.filter(awaitingAdmin);
  const approvals = [
    { page: "Leave management", label: "Leave requests", count: pendingCount, icon: CalendarDays },
    { page: "Service requests", label: "Service requests", count: pendingRequests.length, icon: ClipboardList, note: newToday ? `${newToday} new today` : undefined },
    { page: "Finance", label: "Expense claims", count: claimsWaiting.length, icon: Receipt, note: sar(claimsWaiting.reduce((sum, c) => sum + c.amount, 0)) },
    ...(timeWaiting.overtime === undefined ? [] : [{ page: "Attendance", label: "Overtime", count: timeWaiting.overtime, icon: Hourglass, open: () => onReviewTime("overtime") }]),
    { page: "Attendance", label: "Time corrections", count: timeWaiting.fixes, icon: History, open: () => onReviewTime("fixes") },
    { page: "Contract workers", label: "Contract payments", count: contractWaiting.length, icon: IdCard },
  ].filter((item) => canOpen(item.page));
  const approvalCount = approvals.reduce((sum, item) => sum + item.count, 0);
  const approvalTiles: ActionTile[] = approvals.map(({ page, label, count, icon, note, open }: { page: string; label: string; count: number; icon: ActionTile["icon"]; note?: string; open?: () => void }) =>
    ({ key: label, label, icon, value: count, hint: count ? note ?? "waiting for you" : "all caught up", state: count ? "due" : undefined, onClick: open ?? (() => onNavigate(page)) }));

  const urgent = [
    openIncidents.length > 0 && <b key="incidents">{openIncidents.length} open safety {openIncidents.length === 1 ? "incident" : "incidents"}</b>,
    approvalCount > 0 && <b key="approvals">{approvalCount} {approvalCount === 1 ? "approval" : "approvals"}</b>,
  ].filter(Boolean);
  // Documents are named here only when nothing more urgent is waiting.
  const asks = urgent.length ? urgent : docAlerts > 0 ? [<b key="docs">{docAlerts} employee {docAlerts === 1 ? "document" : "documents"}</b>] : [];
  const one = asks.length === 1 && (urgent.length ? openIncidents.length + approvalCount : docAlerts) === 1;

  return <Bento modern>
    <HeroTile className="span-12" eyebrow={todayLabel()} title={`Hello ${user.name.split(" ")[0]} 👋`}
      subtitle={asks.length ? <>{asks.length === 2 ? <>{asks[0]} and {asks[1]}</> : asks[0]} {one ? "needs" : "need"} your attention today.{showSites && ` ${activeSites.length} sites are active.`}</> : <>All caught up.{showSites && ` ${activeSites.length} sites are active today.`}</>} />

    <StatCard className="span-4 stat-total" label="Total employees" value={String(staff.length)} hint={joinedThisMonth ? `${joinedThisMonth} joined this month` : "Nobody joined this month"} icon={Users} onClick={link("Employees")} />
    <StatCard className="span-4 stat-total" label="Departments" value={String(departments.length)} hint={`${departments.filter((d) => staff.some((e) => e.department === d.name)).length} with employees`} icon={Building2} onClick={link("Departments")} />
    <StatCard className="span-4 stat-total" label="On leave today" value={String(onLeaveToday)} hint={upcomingLeave ? `${upcomingLeave} more in the next 7 days` : "None in the next 7 days"} icon={CalendarDays} onClick={link("Leave management")} />

    {showSafety && <OpenIncidentsCard className="span-4" open={openIncidents} projects={projects} onOpen={() => onNavigate("Safety & incidents")} />}
    <Card className={showSafety ? "span-8" : "span-12"}>
      <PanelHeader title="Waiting for your approval" subtitle={approvalCount ? `${approvalCount} waiting` : "Nothing waiting"} />
      <ActionTiles tiles={approvalTiles} />
    </Card>
    <PendingPaymentsCard className="span-12" {...finance} employees={employees} canOpen={canOpen} onNavigate={onNavigate} />

    <DocumentAlertsCard className="span-8" rows={docRows} onViewAll={() => onNavigate("Employee documents")} />
    <AttendanceRing className="span-4" total={staff.length} dayOff={dayOff} onOpen={() => onNavigate("Attendance")}
      segments={[{ label: "On site", value: today.onSite, tone: "present" }, { label: "Off site", value: today.offSite, tone: "remote" }, { label: "Late", value: today.late, tone: "late" }, { label: "Absent", value: today.absent, tone: "absent" }, { label: "On leave", value: today.leave, tone: "leave" }, ...(dayOff ? [] : [{ label: "Not in yet", value: staff.length - todayRecords.length, tone: "waiting" as const }])]} />
    {showSites && <Card className="span-6">
      <PanelHeader title="Active sites" subtitle={`${activeSites.length} projects · ${crew.filter((c) => activeSites.some((p) => p.id === c.projectId)).length} workers on site`} action={viewAll("Projects")} />
      {activeSites.length === 0 && <p className="form-hint">No active projects right now.</p>}
      <TaskList tasks={activeSites.slice(0, 4).map((p) => { const n = crew.filter((c) => c.projectId === p.id).length; return { name: p.name, detail: `${p.city} · ${p.type} · ${n} worker${n === 1 ? "" : "s"}`, status: p.status }; })} />
    </Card>}
    <LeaveRequestsCard className={showSites ? "span-6" : "span-12"} leaves={leaves} pendingCount={pendingCount} onUpdate={onUpdateLeave} onViewAll={() => onNavigate("Leave management")} />

    <PersonalInfoCard className="span-12" wide user={user} employees={employees} onOpenProfile={() => onNavigate("My profile")} />
    <WorkforceChart className="span-6" employees={employees} />
    <Card flush className="span-6">
      <PanelHeader padded title="Recently added employees" subtitle="Your newest team members" action={viewAll("Employees")} />
      <EmployeeTable employees={employees.slice(0, 4)} onSelect={onSelectEmployee} variant="compact" />
    </Card>

    <QuickLinks className="span-12 quicklinks-wide" labels={(canOpen("Projects") ? ["Employees", "Leave management", "Projects", "Finance", "Assets", "Reports"] : ["Employees", "Leave management", "Attendance", "Employee documents", "Service requests", "Work from home"]).filter(canOpen)} onNavigate={onNavigate} />
  </Bento>;
}
