import { CalendarDays, ClipboardList, FolderKanban, HardHat, Receipt, Timer, Users } from "lucide-react";
import type { CrewAssignment, DemoUser, Employee, ExpenseClaim, Leave, Project } from "@/lib/types";
import { requestKey, type AnyRequest } from "@/lib/services";
import { monthLabel } from "@/lib/finance";
import type { OvertimeLine } from "@/lib/overtime";
import { formatSAR } from "@/lib/payroll";
import { hoursLabel } from "@/lib/site";
import { todayLabel } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import ListRow from "@/components/ui/ListRow";
import HeroTile from "@/components/dashboard/HeroTile";
import PersonalInfoCard from "@/components/dashboard/PersonalInfoCard";
import QuickLinks from "@/components/dashboard/QuickLinks";

type Props = {
  user: DemoUser; employees: Employee[]; team: Employee[]; projects: Project[]; crew: CrewAssignment[];
  /** The team's requests waiting for this manager. */
  waitingLeave: Leave[]; waitingServices: AnyRequest[]; waitingClaims: ExpenseClaim[]; waitingOvertime: OvertimeLine[];
  /** Opens Attendance on its Overtime tab. */
  onReviewOvertime: () => void;
  onNavigate: (page: string) => void; onSelectEmployee: (employee: Employee) => void;
};

/** Manager home: what is waiting for their approval, their team and where each person is working. */
export default function ManagerDashboard({ user, employees, team, projects, crew, waitingLeave, waitingServices, waitingClaims, waitingOvertime, onReviewOvertime, onNavigate, onSelectEmployee }: Props) {
  const waiting = waitingLeave.length + waitingServices.length + waitingClaims.length + waitingOvertime.length;
  const siteOf = (id: string) => projects.find((p) => p.id === crew.find((c) => c.employeeId === id)?.projectId);
  const onSite = team.filter((e) => siteOf(e.id)).length;
  const activeProjects = projects.filter((p) => p.status === "Active");
  const nameOf = (id: string) => team.find((e) => e.id === id)?.name ?? id;
  const viewAll = (page: string) => <button className="linkbtn" onClick={() => onNavigate(page)}>View all</button>;
  const rows = [
    ...waitingLeave.map((l) => ({ key: `l${l.id ?? l.name}`, page: "Leave management", initials: l.initials, color: l.color, title: l.name, detail: `${l.kind} · ${l.dates}` })),
    ...waitingServices.map((r) => ({ key: `r-${requestKey(r)}`, page: "Service requests", initials: r.initials, color: r.color, title: r.name, detail: r.type })),
    ...waitingClaims.map((c) => { const who = team.find((e) => e.id === c.employeeId); return { key: `c${c.id}`, page: "Expense claims", initials: who?.initials ?? "?", color: who?.color ?? "", title: nameOf(c.employeeId), detail: `${c.category} claim · ${formatSAR(c.amount)}` }; }),
    ...waitingOvertime.map((l) => ({ key: `o${l.month}${l.employee.id}`, page: "Attendance", initials: l.employee.initials, color: l.employee.color, title: l.employee.name, detail: `Overtime · ${monthLabel(l.month)} · ${hoursLabel(l.request.minutes)}` })),
  ];

  return <Bento modern>
    <div className="span-8 lead-stack">
      <HeroTile eyebrow={todayLabel()} title={`Hello ${user.name.split(" ")[0]} 👋`}
        subtitle={waiting ? <><b>{waiting} {waiting === 1 ? "request" : "requests"}</b> from your team {waiting === 1 ? "is" : "are"} waiting for your approval. Approved requests go on to Admin for the final decision.</> : <>All caught up. Nothing from your team is waiting for you.</>}
        actions={waiting === 0 ? undefined : <>
          {waitingLeave.length > 0 && <button className="primary" onClick={() => onNavigate("Leave management")}><CalendarDays size={15} /> Review leave</button>}
          {waitingServices.length > 0 && <button className="primary" onClick={() => onNavigate("Service requests")}><ClipboardList size={15} /> Review services</button>}
          {waitingClaims.length > 0 && <button className="primary" onClick={() => onNavigate("Expense claims")}><Receipt size={15} /> Review claims</button>}
          {waitingOvertime.length > 0 && <button className="primary" onClick={onReviewOvertime}><Timer size={15} /> Review overtime</button>}
        </>} />
      <div className="lead-stats">
        <StatCard className="span-3" label="My team" value={String(team.length).padStart(2, "0")} hint={`${team.filter((e) => e.status === "On leave").length} on leave`} icon={Users} onClick={() => onNavigate("My team")} />
        <StatCard className="span-3" label="Waiting for you" value={String(waiting).padStart(2, "0")} hint="leave, services, claims, overtime" icon={CalendarDays} tone="amber" onClick={() => !waitingLeave.length && !waitingServices.length && !waitingClaims.length && waitingOvertime.length ? onReviewOvertime() : onNavigate(waitingLeave.length ? "Leave management" : waitingServices.length ? "Service requests" : "Expense claims")} />
        <StatCard className="span-3" label="Active projects" value={String(activeProjects.length).padStart(2, "0")} hint={`${projects.filter((p) => p.status === "Planned").length} planned`} icon={FolderKanban} onClick={() => onNavigate("Projects")} />
        <StatCard className="span-3" label="Team on a site" value={String(onSite).padStart(2, "0")} hint={`${team.length - onSite} not assigned`} icon={HardHat} onClick={() => onNavigate("Crew assignment")} />
      </div>
    </div>
    <PersonalInfoCard className="span-4" user={user} employees={employees} onOpenProfile={() => onNavigate("My profile")} />

    <Card className="span-6">
      <PanelHeader title="Waiting for your approval" subtitle={waiting ? `${waiting} from your team` : "Nothing waiting"} />
      {rows.length === 0 && <p className="form-hint">When someone in your team asks for leave, a letter, a service or a claim, it comes here first.</p>}
      <div className="list">{rows.slice(0, 6).map((r) => <ListRow key={r.key} leading={<MiniAvatar initials={r.initials} color={r.color} />} title={r.title} subtitle={r.detail}>
        <button className="outline small-btn" onClick={() => (r.page === "Attendance" ? onReviewOvertime() : onNavigate(r.page))}>Review</button>
      </ListRow>)}</div>
    </Card>
    <Card className="span-6">
      <PanelHeader title="My team" subtitle={`${team.length} people report to you`} action={viewAll("My team")} />
      {team.length === 0 && <p className="form-hint">No one is assigned to you yet. Admin sets the approving manager on each employee.</p>}
      <div className="list">{/* As many people as there are requests beside it (3 to 6), so the two cards end level. */}
      {team.slice(0, Math.max(3, Math.min(6, rows.length))).map((e) => <button type="button" className="leaveitem manager-team-row" key={e.id} onClick={() => onSelectEmployee(e)}>
        <MiniAvatar initials={e.initials} color={e.color} />
        <div className="leave-identity"><strong>{e.name}</strong><small>{e.role} · {siteOf(e.id)?.name ?? (e.workMode === "Office" ? "Office" : "Not on a site")}</small></div>
        <Badge value={e.status} />
      </button>)}</div>
    </Card>

    <QuickLinks className="span-12 quicklinks-wide" labels={["My team", "Projects", "Crew assignment", "Skills", "Tools & equipment", "Leave management"]} onNavigate={onNavigate} />
  </Bento>;
}
