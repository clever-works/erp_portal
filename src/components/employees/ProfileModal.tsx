import type { ReactNode } from "react";
import { Award, BadgeCheck, Briefcase, HeartPulse, IdCard, UserRound, UsersRound, Wallet, Wrench, type LucideIcon } from "lucide-react";
import type { DemoUser, ProfileTarget } from "@/lib/types";
import { daysUntil, documentRows, expiryStatus, formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import SalaryBreakdown from "@/components/payroll/SalaryBreakdown";
import { CertificateList, SkillChips } from "@/components/skills/SkillsView";
import { displayCell, sheetColumns } from "@/lib/employeeSheet";
import type { Employee } from "@/lib/types";

/** The Employee Detail sheet fields, grouped for the admin profile. */
const sheetGroups: [string, LucideIcon, string[]][] = [
  ["Personal", UserRound, ["Father's Name", "Nationality", "Date of Birth", "Gender", "Marital Status", "Education", "Home address"]],
  ["Job", Briefcase, ["Manager", "Work Location", "Cost Center", "Hire Date", "Last Working Date"]],
  ["Iqama, passport and visa", IdCard, ["Iqama No", "Iqama Expiry Date", "Passport No", "Passport Expiry Date", "Visa Type", "Sponsor", "Profession"]],
  ["GOSI and Qiwa", BadgeCheck, ["GOSI Start date", "Qiwa Start date", "Qiwa End date"]],
  ["Medical insurance", HeartPulse, ["Insurance Company", "Insurance No", "Insurance Class", "Insurance Start Date", "Insurance Expiry Date"]],
  ["Salary and bank", Wallet, ["Gross Salary (SAR)", "Basic (SAR)", "Housing (SAR)", "Transport (SAR)", "Deductions (SAR)", "End of services Included YES/NO", "Salary account Bank Name", "BANK IBAN"]],
];
export const sheetValue = (e: Employee, header: string) => { const c = sheetColumns.find((col) => col.header === header); return c ? displayCell(c, c.value(e, 0)) : "—"; };

/** Dates that run out: they show a coloured tag when they are close or past. */
const expiryHeaders = new Set(["Iqama Expiry Date", "Passport Expiry Date", "Qiwa End date", "Insurance Expiry Date"]);
function sheetItem(e: Employee, header: string): ReactNode {
  const text = sheetValue(e, header);
  if (header === "Gross Salary (SAR)") return <span className="profile-total">{text}</span>;
  const raw = expiryHeaders.has(header) ? sheetColumns.find((c) => c.header === header)?.value(e, 0) : "";
  const status = raw ? expiryStatus(daysUntil(raw)) : "Valid";
  return status === "Valid" ? text : <span className="profile-expiry"><Badge value={status} /> {text}</span>;
}

function Group({ title, icon: Icon, count, children }: { title: string; icon: LucideIcon; count?: number; children: ReactNode }) {
  return <section className="profile-group">
    <h3><span className="profile-group-icon"><Icon size={16} aria-hidden="true" /></span><span>{title}</span>{count !== undefined && <span className="pf-count">{count}</span>}</h3>
    {children}
  </section>;
}

/** Only the details that are filled in; the empty ones are named once in a quiet line. */
function DetailGroup({ title, icon, items }: { title: string; icon: LucideIcon; items: [string, ReactNode][] }) {
  const blank = (value: ReactNode) => !value || value === "—";
  const filled = items.filter(([, value]) => !blank(value));
  const missing = items.filter(([, value]) => blank(value));
  return <Group title={title} icon={icon}>
    {filled.length > 0 && <div className="profile-details">{filled.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>}
    {missing.length > 0 && <p className="pf-missing"><b>Not added yet</b>{missing.map(([label]) => <span key={label}>{label}</span>)}</p>}
  </Group>;
}

/** Blue header: who it is, and the details people open this for. */
function ProfileHeader({ initials, name, subtitle, status, facts }: { initials: string; name: string; subtitle: string; status?: string; facts: [string, ReactNode][] }) {
  return <header className="profile-top">
    <div className="profile-hero"><Avatar initials={initials} large /><div><h2 id="profile-title">{name}</h2><p>{subtitle}</p></div>{status && <Badge value={status} />}</div>
    <dl className="profile-facts">{facts.filter(([, value]) => value && value !== "—").map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </header>;
}

/**
 * Profile card for an employee (contact, work, salary, insurance), or for the signed-in admin / HR account ("admin").
 * `showSalary` off (HR portal) hides the salary and bank details.
 */
export default function ProfileModal({ profile, account, onClose, onOpenSettings, showSalary = true, onSetStatus, onEdit }: { profile: ProfileTarget; account: DemoUser; onClose: () => void; onOpenSettings?: () => void; showSalary?: boolean; onSetStatus?: (id: string, status: "Active" | "Inactive") => void; onEdit?: () => void }) {
  if (profile === "admin") {
    const admin = account;
    return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal" closeLabel="Close profile" focusClose>
      <ProfileHeader initials={admin.initials} name={admin.name} subtitle={[admin.jobTitle, admin.department].filter(Boolean).join(" · ")} facts={[["Employee ID", admin.employeeId], ["Email", admin.email]]} />
      <ModalActions>{onOpenSettings && <button className="outline" onClick={onOpenSettings}>Account settings</button>}<button className="primary" onClick={onClose}>Done</button></ModalActions>
    </Modal>;
  }

  return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal wide" closeLabel="Close profile" focusClose>
    <ProfileHeader initials={profile.initials} name={profile.name} subtitle={`${profile.role} · ${profile.department}`} status={profile.status}
      facts={[["Employee ID", profile.id], ["Mobile no", profile.phone && <a href={`tel:${profile.phone.replace(/\s/g, "")}`}><bdi>{profile.phone}</bdi></a>], ["Email", profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>], ["Extension", profile.extension], ["Work mode", profile.workMode]]} />
    <div className="profile-scroll">
      {onEdit ? <>
        {sheetGroups.filter(([title]) => showSalary || title !== "Salary and bank").map(([title, icon, headers]) => <DetailGroup key={title} title={title} icon={icon} items={headers.map((h): [string, ReactNode] => [h, sheetItem(profile, h)])} />)}
        <Group title="Dependents" icon={UsersRound} count={(profile.dependents ?? []).length}>
          {(profile.dependents ?? []).length ? <div className="profile-details">{(profile.dependents ?? []).map((d) => <div key={d.id}><small>{d.relation}</small><strong>{d.name}{d.iqamaNo ? ` · ${d.iqamaNo}` : ""}</strong></div>)}</div> : <p className="form-hint">None. Add them from Employees, then Dependents.</p>}
        </Group>
      </> : <>
        <DetailGroup title="Medical insurance" icon={HeartPulse} items={[["Insurance provider", profile.insurance.provider], ["Insured company", profile.insurance.insuredCompany]]} />
        {(profile.documents ?? []).length > 0 && <DetailGroup title="ID and permits" icon={IdCard} items={documentRows([{ ...profile, status: "Active" }]).map((r): [string, ReactNode] => [r.doc.type, <span key={r.doc.id}>{r.doc.number} · expires {formatDate(r.doc.expires)} {r.status !== "Valid" && <Badge value={r.status} />}</span>])} />}
      </>}
      <Group title="Skills" icon={Wrench}><SkillChips skills={profile.skills ?? []} hideLevel /></Group>
      <Group title="Certificates" icon={Award}><CertificateList certificates={profile.certificates ?? []} /></Group>
      {!onEdit && showSalary && <Group title="Monthly salary" icon={Wallet}><SalaryBreakdown salary={profile.salary} compact /></Group>}
    </div>
    <ModalActions>
      {onEdit && <button className="outline" onClick={onEdit}>Edit details</button>}
      {onSetStatus && (profile.status === "Inactive"
        ? <button className="outline success" onClick={() => onSetStatus(profile.id, "Active")}>Reactivate employee</button>
        : <button className="outline danger" onClick={() => onSetStatus(profile.id, "Inactive")}>Mark as inactive</button>)}
      <button className="primary" onClick={onClose}>Done</button>
    </ModalActions>
  </Modal>;
}
