import { Building2, CalendarDays, ClipboardList, FileWarning, Users } from "lucide-react";
import type { CrewAssignment, DemoUser, Employee, Leave, Project } from "@/lib/types";
import type { AnyRequest } from "@/lib/services";
import { documentRows } from "@/lib/documents";
import { awaitingAdmin } from "@/lib/approvals";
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
export default function AdminDashboard({ user, employees, leaves, pendingCount, requests, projects, crew, onUpdateLeave, onNavigate, onSelectEmployee, canOpen = () => true }: AdminDashboardProps) {
  const headcount = employees.length + 236;
  const pendingRequests = requests.filter(awaitingAdmin);
  const todayKey = localDateKey(new Date());
  const newToday = pendingRequests.filter((r) => localDateKey(new Date(r.requestedAt)) === todayKey).length;
  const onLeaveToday = leaves.filter((leave) => leave.status === "Approved").length + 8;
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
    <HeroTile className="span-8" eyebrow={todayLabel()} title={`Hello ${user.name.split(" ")[0]} 👋`}
      subtitle={asks.length ? <>{asks.length === 2 ? <>{asks[0]} and {asks[1]}</> : asks[0]} {asks.length === 1 && pendingCount + docAlerts === 1 ? "needs" : "need"} your attention today.{showSites && ` ${activeSites.length} sites are active.`}</> : <>All caught up.{showSites && ` ${activeSites.length} sites are active today.`}</>}
      actions={asks.length === 0 ? undefined : <>
        {pendingCount > 0 && <button className="primary" onClick={() => onNavigate("Leave management")}><CalendarDays size={15} /> Review leave</button>}
        {docAlerts > 0 && <button className="primary" onClick={() => onNavigate("Employee documents")}><FileWarning size={15} /> Check documents</button>}
      </>} />
    <PersonalInfoCard className="span-4" user={user} employees={employees} onOpenProfile={() => onNavigate("My profile")} />

    <StatCard className="span-3" label="Total employees" value={String(headcount)} change="+12.5%" hint="vs. last month" icon={Users} tone="indigo" onClick={link("Employees")} />
    <StatCard className="span-3" label="Departments" value="12" change="+2" hint="new this quarter" icon={Building2} tone="sky" onClick={link("Departments")} />
    <StatCard className="span-3" label="On leave today" value={String(onLeaveToday)} change="2 upcoming" hint="this week" icon={CalendarDays} tone="amber" onClick={link("Leave management")} />
    <StatCard className="span-3" label="Pending service requests" value={String(pendingRequests.length).padStart(2, "0")} change={newToday ? `${newToday} new` : undefined} hint={newToday ? "today" : "None new today"} icon={ClipboardList} tone="emerald" onClick={link("Service requests")} />

    <WorkforceChart className="span-8" />
    <AttendanceRing className="span-4" total={headcount} onOpen={() => onNavigate("Attendance")}
      segments={[{ label: "On site", value: headcount - 28 - 9 - 4 - onLeaveToday, tone: "present" }, { label: "Off site", value: 28, tone: "remote" }, { label: "Late", value: 9, tone: "late" }, { label: "Absent", value: 4, tone: "absent" }, { label: "On leave", value: onLeaveToday, tone: "leave" }]} />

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
