import { ArrowRight, Building2, CalendarDays, Globe, Hash, Mail, MapPin, Phone, UserRound, type LucideIcon } from "lucide-react";
import type { DemoUser, Employee } from "@/lib/types";
import { adminFor, managerOf } from "@/lib/approvals";
import { formatDate } from "@/lib/documents";
import { useProfilePhoto } from "@/lib/supabase/profilePhoto";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";

const isDate = (value?: string) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

type Props = {
  user: DemoUser;
  employees: Employee[];
  onOpenProfile: () => void;
  /** Identity on the left and details on the right on wide screens (for a full-width tile). */
  wide?: boolean;
  className?: string;
};

/**
 * "Personal information" tile on the dashboards (R, 2026-12-17): who is signed in, with their contact and job details.
 * Details that are not on record are left out. ID numbers, birth date and pay stay on My profile, not on the home screen.
 */
export default function PersonalInfoCard({ user, employees, onOpenProfile, wide = false, className = "" }: Props) {
  const photo = useProfilePhoto();
  const me = employees.find((e) => e.id === user.employeeId);
  const reportsTo = user.role === "admin" ? undefined : (user.role === "manager" ? me && adminFor(me, employees) : managerOf(employees, user.employeeId))?.name ?? "Admin";
  const hired = me?.details?.hireDate;
  const facts: { icon: LucideIcon; label: string; value?: string }[] = [
    { icon: Mail, label: "Email", value: user.email },
    { icon: Phone, label: "Mobile no", value: me?.phone },
    { icon: Hash, label: "Employee ID", value: user.employeeId },
    { icon: Building2, label: "Department", value: me?.department ?? user.department },
    { icon: UserRound, label: "Reports to", value: reportsTo },
    { icon: Globe, label: "Nationality", value: me?.details?.nationality },
    { icon: CalendarDays, label: "Joining date", value: isDate(hired) ? formatDate(hired!) : undefined },
    { icon: MapPin, label: "Work location", value: me?.details?.workLocation },
  ];
  const shown = facts.filter((f) => f.value && f.value !== "—");

  return <Card flush className={`me-card${wide ? " wide" : ""}${className ? ` ${className}` : ""}`}>
    <div className="me-head">
      <div className="me-banner"><h2>Personal information</h2></div>
      <div className="me-id">
        <Avatar initials={me?.initials ?? user.initials} large photo={photo} />
        <div className="me-name"><strong data-no-translate>{me?.name ?? user.name}</strong><small>{me?.role ?? user.jobTitle}</small></div>
      </div>
    </div>
    <dl className="me-facts">{shown.map(({ icon: Icon, label, value }) => <div key={label}>
      <dt><Icon size={13} aria-hidden="true" /><span>{label}</span></dt>
      <dd><bdi>{value}</bdi></dd>
    </div>)}</dl>
    <button type="button" className="me-open" onClick={onOpenProfile}><span>View full profile</span><ArrowRight size={15} aria-hidden="true" /></button>
  </Card>;
}
