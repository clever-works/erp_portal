import { Building2, CalendarDays, ClipboardList, FileWarning, Users } from "lucide-react";
import type { CrewAssignment, DemoUser, Department, Employee, Leave, Project } from "@/lib/types";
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
  onUpdateLeave: (index: number, status: string) => void;
  onNavigate: (page: string) => void;
  onSelectEmployee: (employee: Employee) => void;
  /** Pages this account can open (HR has fewer): hides the sites card and shortcuts it can't use. */
  canOpen?: (page: string) => boolean;
};

/** Admin home as a bento command center. */
export default function AdminDashboard({ user, employees, departments, leaves, pendingCount, requests, projects, crew, onUpdateLeave, onNavigate, onSelectEmployee, canOpen = () => true }: AdminDashboardProps) {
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
  const asks = [
    pendingCount > 0 && <b key="leave">{pendingCount} leave {pendingCount === 1 ? "request" : "requests"}</b>,
    docAlerts > 0 && <b key="docs">{docAlerts} employee {docAlerts === 1 ? "document" : "documents"}</b>,
  ].filter(Boolean);

  return <Bento modern>
    <div className="span-8 lead-stack">
      <HeroTile eyebrow={todayLabel()} title={`Hello ${user.name.split(" ")[0]} 👋`}
        subtitle={asks.length ? <>{asks.length === 2 ? <>{asks[0]} and {asks[1]}</> : asks[0]} {asks.length === 1 && pendingCount + docAlerts === 1 ? "needs" : "need"} your attention today.{showSites && ` ${activeSites.length} sites are active.`}</> : <>All caught up.{showSites && ` ${activeSites.length} sites are active today.`}</>}
        actions={asks.length === 0 ? undefined : <>
          {pendingCount > 0 && <button className="primary" onClick={() => onNavigate("Leave management")}><CalendarDays size={15} /> Review leave</button>}
          {docAlerts > 0 && <button className="primary" onClick={() => onNavigate("Employee documents")}><FileWarning size={15} /> Check documents</button>}
        </>} />
      <div className="lead-stats">
        <StatCard className="span-3" label="Total employees" value={String(staff.length)} hint={joinedThisMonth ? `${joinedThisMonth} joined this month` : "Nobody joined this month"} icon={Users} onClick={link("Employees")} />
        <StatCard className="span-3" label="Departments" value={String(departments.length)} hint={`${departments.filter((d) => staff.some((e) => e.department === d.name)).length} with employees`} icon={Building2} onClick={link("Departments")} />
        <StatCard className="span-3" label="On leave today" value={String(onLeaveToday)} hint={upcomingLeave ? `${upcomingLeave} more in the next 7 days` : "None in the next 7 days"} icon={CalendarDays} onClick={link("Leave management")} />
        <StatCard className="span-3" label="Pending service requests" value={String(pendingRequests.length).padStart(2, "0")} change={newToday ? `${newToday} new` : undefined} hint={newToday ? "today" : "None new today"} icon={ClipboardList} tone="amber" onClick={link("Service requests")} />
      </div>
    </div>
    <PersonalInfoCard className="span-4" user={user} employees={employees} onOpenProfile={() => onNavigate("My profile")} />

    <WorkforceChart className="span-8" employees={employees} />
    <AttendanceRing className="span-4" total={staff.length} dayOff={dayOff} onOpen={() => onNavigate("Attendance")}
      segments={[{ label: "On site", value: today.onSite, tone: "present" }, { label: "Off site", value: today.offSite, tone: "remote" }, { label: "Late", value: today.late, tone: "late" }, { label: "Absent", value: today.absent, tone: "absent" }, { label: "On leave", value: today.leave, tone: "leave" }, ...(dayOff ? [] : [{ label: "Not in yet", value: staff.length - todayRecords.length, tone: "waiting" as const }])]} />

    <Card flush className="span-8">
      <PanelHeader padded title="Recently added employees" subtitle="Your newest team members" action={viewAll("Employees")} />
      <EmployeeTable employees={employees.slice(0, 4)} onSelect={onSelectEmployee} variant="compact" />
    </Card>
    <LeaveRequestsCard className="span-4" leaves={leaves} pendingCount={pendingCount} onUpdate={onUpdateLeave} onViewAll={() => onNavigate("Leave management")} />

    <DocumentAlertsCard className={showSites ? "span-6" : "span-12"} rows={docRows} onViewAll={() => onNavigate("Employee documents")} />
    {showSites && <Card className="span-6">
      <PanelHeader title="Active sites" subtitle={`${activeSites.length} projects · ${crew.filter((c) => activeSites.some((p) => p.id === c.projectId)).length} workers on site`} action={viewAll("Projects")} />
      {activeSites.length === 0 && <p className="form-hint">No active projects right now.</p>}
      <TaskList tasks={activeSites.slice(0, 4).map((p) => { const n = crew.filter((c) => c.projectId === p.id).length; return { name: p.name, detail: `${p.city} · ${p.type} · ${n} worker${n === 1 ? "" : "s"}`, status: p.status }; })} />
    </Card>}

    <QuickLinks className="span-12 quicklinks-wide" labels={(canOpen("Projects") ? ["Employees", "Leave management", "Projects", "Finance", "Assets", "Reports"] : ["Employees", "Leave management", "Attendance", "Employee documents", "Service requests", "Work from home"]).filter(canOpen)} onNavigate={onNavigate} />
  </Bento>;
}
