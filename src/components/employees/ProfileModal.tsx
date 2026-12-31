import type { ReactNode } from "react";
import { Award, BadgeCheck, Briefcase, HeartPulse, IdCard, KeyRound, Mail, UserRound, UsersRound, Wallet, Wrench, type LucideIcon } from "lucide-react";
import type { DemoUser, ProfileTarget } from "@/lib/types";
import { daysUntil, documentRows, expiryStatus, formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import SalaryBreakdown from "@/components/payroll/SalaryBreakdown";
import { CertificateList, SkillChips } from "@/components/skills/SkillsView";
import { canHaveLogin } from "@/lib/logins";
import { displayCell, sheetColumns } from "@/lib/employeeSheet";
import type { Employee } from "@/lib/types";
import { Rows, Section, blank, type Row } from "./ProfileSection";

/** The Employee Detail sheet fields, grouped for the admin profile. */
const sheetGroups: [string, LucideIcon, string[]][] = [
  ["Personal", UserRound, ["Father's Name", "Nationality", "Date of Birth", "Gender", "Marital Status", "Education"]],
  ["Contact", Mail, ["Email", "Mobile no", "Extension", "Home address"]],
  ["Employment", Briefcase, ["Manager", "Work Location", "Cost Center", "Hire Date", "Last Working Date"]],
  ["Iqama, passport and visa", IdCard, ["Iqama No", "Iqama Expiry Date", "Passport No", "Passport Expiry Date", "Visa Type", "Sponsor", "Profession"]],
  ["GOSI and Qiwa", BadgeCheck, ["GOSI Start date", "Qiwa Start date", "Qiwa End date"]],
  ["Medical insurance", HeartPulse, ["Insurance Company", "Insurance No", "Insurance Class", "Insurance Start Date", "Insurance Expiry Date"]],
  ["Salary and bank", Wallet, ["Gross Salary (SAR)", "Basic (SAR)", "Housing (SAR)", "Transport (SAR)", "Deductions (SAR)", "End of services Included YES/NO", "Salary account Bank Name", "BANK IBAN"]],
];
export const sheetValue = (e: Employee, header: string) => { const c = sheetColumns.find((col) => col.header === header); return c ? displayCell(c, c.value(e, 0)) : "—"; };

/** Dates that run out: they show a coloured tag when they are close or past. */
const expiryHeaders = new Set(["Iqama Expiry Date", "Passport Expiry Date", "Qiwa End date", "Insurance Expiry Date"]);
function sheetItem(e: Employee, header: string): ReactNode {
  if (header === "Email") return e.email;
  if (header === "Extension") return e.extension;
  const text = sheetValue(e, header);
  if (header === "Gross Salary (SAR)") return <span className="profile-total">{text}</span>;
  const raw = expiryHeaders.has(header) ? sheetColumns.find((c) => c.header === header)?.value(e, 0) : "";
  const status = raw ? expiryStatus(daysUntil(raw)) : "Valid";
  return status === "Valid" ? text : <span className="profile-expiry"><Badge value={status} /> {text}</span>;
}

/** A box and roughly how tall it is, in lines, so the two columns can be filled evenly. */
type Box = { lines: number; box: ReactNode };
const rowsBox = (title: string, icon: LucideIcon, items: Row[]): Box => {
  const empty = items.filter(([, value]) => blank(value)).length;
  return { lines: items.length - empty + (empty ? 1 + Math.ceil(empty / 3) / 2 : 0), box: <Section key={title} title={title} icon={icon}><Rows items={items} /></Section> };
};
/** Two columns: each box goes to the shorter one, and the boxes then stretch so both columns end level. */
function BoxColumns({ boxes }: { boxes: Box[] }) {
  const columns: { lines: number; boxes: ReactNode[] }[] = [{ lines: 0, boxes: [] }, { lines: 0, boxes: [] }];
  for (const { lines, box } of boxes) {
    const column = columns[columns[1].lines < columns[0].lines ? 1 : 0];
    column.lines += lines + 2.5; // the box's own title and spacing
    column.boxes.push(box);
  }
  return <div className="profile-boxes">{columns.map((column, i) => <div key={i} className="pf-stack">{column.boxes}</div>)}</div>;
}

/** Blue header: who it is, and the details people open this for. */
function ProfileHeader({ initials, name, subtitle, status, facts }: { initials: string; name: string; subtitle: string; status?: string; facts: [string, ReactNode][] }) {
  return <header className="profile-top">
    <div className="profile-hero"><Avatar initials={initials} large /><div><h2 id="profile-title">{name}</h2><p>{subtitle}</p></div>{status && <Badge value={status} />}</div>
    <dl className="profile-facts">{facts.filter(([, value]) => value && value !== "—").map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </header>;
}

/**
 * Profile card for an employee, one box per topic like My profile (contact, work, salary, insurance), or for the signed-in admin / HR account ("admin").
 * `showSalary` off (HR portal) hides the salary and bank details.
 */
export default function ProfileModal({ profile, account, onClose, onOpenSettings, showSalary = true, onSetStatus, onEdit, login }: { /** The "Portal sign-in" part, for Admin only. */ login?: ReactNode; profile: ProfileTarget; account: DemoUser; onClose: () => void; onOpenSettings?: () => void; showSalary?: boolean; onSetStatus?: (id: string, status: "Active" | "Inactive") => void; onEdit?: () => void }) {
  if (profile === "admin") {
    const admin = account;
    return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal" closeLabel="Close profile" focusClose>
      <ProfileHeader initials={admin.initials} name={admin.name} subtitle={[admin.jobTitle, admin.department].filter(Boolean).join(" · ")} facts={[["Employee ID", admin.employeeId], ["Email", admin.email]]} />
      <ModalActions>{onOpenSettings && <button className="outline" onClick={onOpenSettings}>Account settings</button>}<button className="primary" onClick={onClose}>Done</button></ModalActions>
    </Modal>;
  }

  const dependents = profile.dependents ?? [], skills = profile.skills ?? [], certificates = profile.certificates ?? [];
  const boxes: Box[] = [
    ...(!onEdit && showSalary ? [{ lines: 12, box: <Section key="salary" title="Monthly salary" icon={Wallet}><SalaryBreakdown salary={profile.salary} compact /></Section> }] : []),
    ...(login ? [{ lines: canHaveLogin(profile) ? 7 : 1.5, box: <Section key="login" title="Portal sign-in" icon={KeyRound}>{login}</Section> }] : []),
    ...(onEdit ? [
      ...sheetGroups.filter(([title]) => showSalary || title !== "Salary and bank").map(([title, icon, headers]) => rowsBox(title, icon, headers.map((h): Row => [h, sheetItem(profile, h)]))),
      { lines: Math.max(1, dependents.length), box: <Section key="dependents" title="Dependents" icon={UsersRound} count={dependents.length}>
        {dependents.length ? <dl className="pf-rows">{dependents.map((d) => <div key={d.id}><dt>{d.relation}</dt><dd>{d.name}{d.iqamaNo ? ` · ${d.iqamaNo}` : ""}</dd></div>)}</dl> : <p className="form-hint">None. Add them from Employees, then Dependents.</p>}
      </Section> },
    ] : [
      rowsBox("Medical insurance", HeartPulse, [["Insurance provider", profile.insurance.provider], ["Insured company", profile.insurance.insuredCompany]]),
      ...((profile.documents ?? []).length > 0 ? [rowsBox("ID and permits", IdCard, documentRows([{ ...profile, status: "Active" }]).map((r): Row => [r.doc.type, <span key={r.doc.id}>{r.doc.number} · expires {formatDate(r.doc.expires)} {r.status !== "Valid" && <Badge value={r.status} />}</span>]))] : []),
    ]),
    { lines: Math.max(1, skills.length / 3), box: <Section key="skills" title="Skills" icon={Wrench}><SkillChips skills={skills} hideLevel /></Section> },
    { lines: Math.max(1, certificates.length * 2), box: <Section key="certificates" title="Certificates" icon={Award}><CertificateList certificates={certificates} /></Section> },
  ];

  return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal wide" closeLabel="Close profile" focusClose>
    <ProfileHeader initials={profile.initials} name={profile.name} subtitle={`${profile.role} · ${profile.department}`} status={profile.status}
      facts={[["Employee ID", profile.id], ["Mobile no", profile.phone && <a href={`tel:${profile.phone.replace(/\s/g, "")}`}><bdi>{profile.phone}</bdi></a>], ["Email", profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>], ["Extension", profile.extension], ["Work mode", profile.workMode]]} />
    <div className="profile-scroll"><BoxColumns boxes={boxes} /></div>
    <ModalActions>
      {onEdit && <button className="outline" onClick={onEdit}>Edit details</button>}
      {onSetStatus && (profile.status === "Inactive"
        ? <button className="outline success" onClick={() => onSetStatus(profile.id, "Active")}>Reactivate employee</button>
        : <button className="outline danger" onClick={() => onSetStatus(profile.id, "Inactive")}>Mark as inactive</button>)}
      <button className="primary" onClick={onClose}>Done</button>
    </ModalActions>
  </Modal>;
}
