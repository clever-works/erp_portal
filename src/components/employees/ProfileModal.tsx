import type { ReactNode } from "react";
import { demoUsers } from "@/lib/data";
import type { DemoUser, ProfileTarget } from "@/lib/types";
import { documentRows, formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import SalaryBreakdown from "@/components/payroll/SalaryBreakdown";
import { CertificateList, SkillChips } from "@/components/skills/SkillsView";
import { displayCell, sheetColumns } from "@/lib/employeeSheet";
import type { Employee } from "@/lib/types";

/** The Employee Detail sheet fields, grouped for the admin profile. */
export const sheetGroups: [string, string[]][] = [
  ["Personal", ["Employee ID", "Father's Name", "Nationality", "Date of Birth", "Gender", "Marital Status", "Education"]],
  ["Job", ["Position", "Division", "Manager", "Work Location", "Cost Center", "Hire Date", "Last Working Date"]],
  ["Iqama, passport and visa", ["Iqama No", "Iqama Expiry Date", "Passport No", "Passport Expiry Date", "Visa Type", "Sponsor", "Profession"]],
  ["GOSI and Qiwa", ["GOSI Start date", "Qiwa Start date", "Qiwa End date"]],
  ["Medical insurance", ["Insurance Company", "Insurance No", "Insurance Class", "Insurance Start Date", "Insurance Expiry Date"]],
  ["Salary and bank", ["Gross Salary (SAR)", "Basic (SAR)", "Housing (SAR)", "Transport (SAR)", "Deductions (SAR)", "End of services Included YES/NO", "Salary account Bank Name", "BANK IBAN"]],
];
export const sheetValue = (e: Employee, header: string) => { const c = sheetColumns.find((col) => col.header === header); return c ? displayCell(c, c.value(e, 0)) : "—"; };

export function DetailGroup({ title, items }: { title: string; items: [string, ReactNode][] }) {
  return <section className="profile-group">
    <h3>{title}</h3>
    <div className="profile-details">{items.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
  </section>;
}

/**
 * Profile card for an employee (contact, work, salary, insurance), or for the signed-in admin / HR account ("admin").
 * `showSalary` off (HR portal) hides the salary and bank details.
 */
export default function ProfileModal({ profile, account = demoUsers[0], onClose, onOpenSettings, showSalary = true, onSetStatus, onEdit }: { profile: ProfileTarget; account?: DemoUser; onClose: () => void; onOpenSettings?: () => void; showSalary?: boolean; onSetStatus?: (id: string, status: "Active" | "Inactive") => void; onEdit?: () => void }) {
  if (profile === "admin") {
    const admin = account;
    return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal" closeLabel="Close profile" focusClose>
      <div className="profile-hero"><Avatar initials={admin.initials} large /><div><h2 id="profile-title">{admin.name}</h2><p>{admin.jobTitle} · {admin.department}</p></div></div>
      <DetailGroup title="Contact" items={[["Email", admin.email], ["Employee ID", admin.employeeId], ["Phone", admin.role === "hr" ? "+966 50 100 2002" : "+966 50 100 2001"], ["Extension", admin.role === "hr" ? "2002" : "2001"], ["Work location", "Riyadh, Saudi Arabia"], ["Department", admin.department]]} />
      <ModalActions>{onOpenSettings && <button className="outline" onClick={onOpenSettings}>Account settings</button>}<button className="primary" onClick={onClose}>Done</button></ModalActions>
    </Modal>;
  }

  return <Modal labelledBy="profile-title" onClose={onClose} className="user-profile-modal wide" closeLabel="Close profile" focusClose>
    <div className="profile-hero"><Avatar initials={profile.initials} large /><div><h2 id="profile-title">{profile.name}</h2><p>{profile.role} · {profile.department}</p></div><Badge value={profile.status} /></div>
    {onEdit ? <div className="profile-scroll">
      <DetailGroup title="Contact" items={[["Email", profile.email], ["Mobile no", profile.phone], ["Extension", profile.extension], ["Home address", profile.details?.homeAddress || "—"], ["Work mode", <Badge key="mode" value={profile.workMode} />], ["Status", <Badge key="status" value={profile.status} />]]} />
      {sheetGroups.filter(([title]) => showSalary || title !== "Salary and bank").map(([title, headers]) => <DetailGroup key={title} title={title} items={headers.map((h): [string, ReactNode] => [h, sheetValue(profile, h)])} />)}
      <section className="profile-group"><h3>Dependents ({(profile.dependents ?? []).length})</h3>
        {(profile.dependents ?? []).length ? <div className="profile-details">{(profile.dependents ?? []).map((d) => <div key={d.id}><small>{d.relation}</small><strong>{d.name}{d.iqamaNo ? ` · ${d.iqamaNo}` : ""}</strong></div>)}</div> : <p className="form-hint">None. Add them from Employees, then Dependents.</p>}
      </section>
      <section className="profile-group"><h3>Skills</h3><SkillChips skills={profile.skills ?? []} hideLevel /></section>
      <section className="profile-group"><h3>Certificates</h3><CertificateList certificates={profile.certificates ?? []} /></section>
    </div> : <div className="profile-scroll">
      <DetailGroup title="Contact" items={[["Email", profile.email], ["Phone", profile.phone], ["Extension", profile.extension], ["Employee ID", profile.id]]} />
      <DetailGroup title="Work" items={[["Department", profile.department], ["Job title", profile.role], ["Work mode", <Badge key="mode" value={profile.workMode} />], ["Status", <Badge key="status" value={profile.status} />]]} />
      <DetailGroup title="Medical insurance" items={[["Insurance provider", profile.insurance.provider], ["Insured company", profile.insurance.insuredCompany]]} />
      <section className="profile-group"><h3>Skills</h3><SkillChips skills={profile.skills ?? []} hideLevel /></section>
      {(profile.documents ?? []).length > 0 && <DetailGroup title="ID and permits" items={documentRows([{ ...profile, status: "Active" }]).map((r): [string, ReactNode] => [r.doc.type, <span key={r.doc.id}>{r.doc.number} · expires {formatDate(r.doc.expires)} {r.status !== "Valid" && <Badge value={r.status} />}</span>])} />}
      <section className="profile-group"><h3>Certificates</h3><CertificateList certificates={profile.certificates ?? []} /></section>
      {showSalary && <section className="profile-group"><h3>Monthly salary</h3><SalaryBreakdown salary={profile.salary} compact /></section>}
    </div>}
    <ModalActions>
      {onEdit && <button className="outline" onClick={onEdit}>Edit details</button>}
      {onSetStatus && (profile.status === "Inactive"
        ? <button className="outline success" onClick={() => onSetStatus(profile.id, "Active")}>Reactivate employee</button>
        : <button className="outline danger" onClick={() => onSetStatus(profile.id, "Inactive")}>Mark as inactive</button>)}
      <button className="primary" onClick={onClose}>Done</button>
    </ModalActions>
  </Modal>;
}
