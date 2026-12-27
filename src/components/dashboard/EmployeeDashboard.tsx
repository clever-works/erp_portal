import { AlertTriangle, BellRing, CalendarDays } from "lucide-react";
import MiniDonut from "@/components/ui/MiniDonut";
import type { Announcement, DemoUser, EmployeeAttendance, Leave } from "@/lib/types";
import { todayLabel } from "@/lib/utils";
import { daysLeftLabel, formatDate, rowLabel, type DocumentRow } from "@/lib/documents";
import { holidayName, ramadanOn, keepsRamadanHours, shiftFor, formatClock } from "@/lib/attendance";
import type { Employee } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import AttendanceCard, { attendanceStatus } from "@/components/attendance/AttendanceCard";
import HeroTile from "./HeroTile";
import QuickLinks from "./QuickLinks";
import { ANNUAL_LEAVE_DAYS, leaveBalance } from "@/components/field/fieldLib";

/** Employee home as a bento grid: hero, attendance, balances and announcements. */
export default function EmployeeDashboard({ user, me, docAlerts = [], checkedIn, attendance, onToggleAttendance, leaves, announcements, onNavigate }: { user: DemoUser; me?: Employee; docAlerts?: DocumentRow[]; checkedIn: boolean; attendance: EmployeeAttendance | null; onToggleAttendance: () => void; leaves: Leave[]; announcements: Announcement[]; onNavigate: (page: string) => void }) {
  const mine = leaves.filter((item) => item.employeeId === user.employeeId);
  const leaveLeft = leaveBalance(mine, user.name);
  const count = (status: string) => mine.filter((item) => item.status === status).length;
  const pending = count("Pending");
  const urgent = docAlerts.some((r) => r.status !== "Renew soon");
  const now = new Date();
  const holiday = holidayName(now);
  const ramadan = me && ramadanOn(now) && keepsRamadanHours(me) ? shiftFor(me, now) : null;
  return <Bento>
    {docAlerts.length > 0 && <div className={`doc-alert span-12${urgent ? "" : " caution"}`} role="status">
      {urgent ? <AlertTriangle size={18} aria-hidden="true" /> : <BellRing size={18} aria-hidden="true" />}
      <div><p><b>{docAlerts.length === 1 ? "One of your documents needs renewing." : `${docAlerts.length} of your documents need renewing.`}</b> Please contact HR to start the renewal. A late Iqama renewal brings government fines.</p>
        <ul>{docAlerts.map((r) => <li key={r.doc.id}>{rowLabel(r)} {r.doc.number !== "—" ? r.doc.number : ""}: {r.status === "Expired" ? "expired" : "expires"} {formatDate(r.doc.expires)} ({daysLeftLabel(r.daysLeft).toLowerCase()})</li>)}</ul></div>
    </div>}
    {(holiday || ramadan) && <div className="doc-alert caution span-12" role="status"><CalendarDays size={18} aria-hidden="true" />
      <p>{holiday ? <><b>Today is {holiday}.</b> It is a public holiday, so it doesn&apos;t count as leave or absence.</> : ramadan && <><b>Ramadan hours.</b> Your working day is 6 hours, from {formatClock(ramadan.start)} to {formatClock(ramadan.start + ramadan.regularMinutes)}. Late after {formatClock(ramadan.start + ramadan.graceMinutes)}.</>}</p>
    </div>}
    <HeroTile className="span-7" eyebrow={todayLabel()} title={`Hello ${user.name.split(" ")[0]} 👋`}
      subtitle={<>You have <b>{leaveLeft} days</b> of leave left this year.</>}
      actions={<><button className="primary" onClick={() => onNavigate("Leave management")}><CalendarDays size={15} /> Request time off</button></>} />
    <AttendanceCard className="span-5 employee-dashboard-attendance" attendance={attendance} checkedIn={checkedIn} onToggle={onToggleAttendance}
      header={<PanelHeader title="My attendance" subtitle="Today's check-in and work hours" action={<Badge value={attendanceStatus(attendance, checkedIn)} />} />} />

    <StatCard className="span-6" label="Annual leave balance" value={`${leaveLeft} days`} hint={`of ${ANNUAL_LEAVE_DAYS} days this year`}
      chart={<MiniDonut label="Annual leave" center={`${Math.round((leaveLeft / ANNUAL_LEAVE_DAYS) * 100)}%`} segments={[{ label: "Left", value: leaveLeft, color: "var(--primary)" }, { label: "Used", value: ANNUAL_LEAVE_DAYS - leaveLeft, color: "var(--chart-warm)" }]} />} />
    <StatCard className="span-6" label="Leave requests" value={`${pending} pending`} hint={`${mine.length} requests in your history`}
      chart={<MiniDonut label="Leave requests" center={String(mine.length)} segments={[{ label: "Approved", value: count("Approved"), color: "var(--accent)" }, { label: "Pending", value: pending, color: "var(--chart-warm)" }, { label: "Rejected", value: count("Rejected"), color: "var(--alert)" }]} />} />
    <Card className="span-8">
      <PanelHeader title="Company announcements" subtitle="Updates for your workspace" action={<button className="linkbtn" onClick={() => onNavigate("Announcements")}>View all</button>} />
      {announcements.length === 0 && <div className="employee-news"><span>No announcements for your department yet.</span></div>}
      {[...announcements].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 2).map((item) => <div className="employee-news" key={item.id}><strong>{item.title}</strong><span>{item.body.length > 80 ? `${item.body.slice(0, 77)}…` : item.body}</span></div>)}
    </Card>
    <QuickLinks className="span-4" labels={["My salary", "Attendance", "Leave management", "Documents"]} onNavigate={onNavigate} />
  </Bento>;
}
