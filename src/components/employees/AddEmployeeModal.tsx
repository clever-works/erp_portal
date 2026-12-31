"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { company, insurers, workModes } from "@/lib/data";
import { accountTypeOf, adminAccounts } from "@/lib/approvals";
import { breakdown, formatSAR, grossOf } from "@/lib/payroll";
import { banks, genders, insuranceClasses, maritalStatuses, visaTypes, type DetailKey } from "@/lib/employeeSheet";
import type { AccountType, Employee, EmployeeDetails, NewEmployee, SkillCategory, WorkerDocument, WorkMode } from "@/lib/types";
import SkillPicker from "@/components/skills/SkillPicker";
import Modal, { ModalActions } from "@/components/ui/Modal";

/** Saudi mobile numbers: 05XXXXXXXX or +966 5X XXX XXXX. */
function normalizeSaudiMobile(input: string) {
  const digits = input.replace(/\D/g, "");
  const local = digits.startsWith("966") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  if (!/^5\d{8}$/.test(local)) return null;
  return `+966 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
}

const docOf = (e: Employee | undefined, type: string) => e?.documents?.find((d) => d.type === type);

/** Puts the Iqama / passport typed in the form into the document list (keeping any uploaded file and the rest). */
export function mergeIdDocs(existing: WorkerDocument[], ids: { type: string; number: string; expires: string }[]) {
  let docs = [...existing];
  ids.forEach(({ type, number, expires }, i) => {
    if (!number.trim()) return;
    const found = docs.find((d) => d.type === type);
    docs = found ? docs.map((d) => (d === found ? { ...d, number: number.trim(), expires: expires || d.expires } : d)) : [...docs, { id: Date.now() + i, type, number: number.trim(), expires }];
  });
  return docs;
}

type Props = {
  departments: string[]; skillCatalog?: SkillCategory[]; onClose: () => void;
  onCreate?: (employee: NewEmployee) => void;
  /** Edit mode: the employee to change, and where to send the changes. */
  employee?: Employee; onSave?: (id: string, patch: Partial<Employee>) => void;
  /** Off for HR: the salary and bank section is hidden, and an edit keeps the existing pay and bank details. */
  showPay?: boolean;
  /** Manager portal accounts to choose from: the chosen one approves this person's leave, letters and claims before Admin. */
  managers?: Employee[];
  /** Everyone on the team: people added as Admin show up in the "Reports to (Admin)" list. */
  people?: Employee[];
  /** Admin only: also create the person's sign-in when they are added. */
  canCreateLogin?: boolean;
};

/** Add or edit an employee with every column of the client's Employee Detail sheet, grouped into sections. */
export default function AddEmployeeModal({ departments, skillCatalog = [], onCreate, employee, onSave, onClose, showPay = true, managers = [], people = [], canCreateLogin = false }: Props) {
  // With an email address the invitation goes out by itself when the person is saved; without one, Admin gets a link (R, 2026-12-31).
  const [email, setEmail] = useState("");
  const [chosenLogin, setLogin] = useState<"email" | "link" | "" | null>(null);
  const login = chosenLogin ?? (email.trim() ? "email" : "link");
  const [managerId, setManagerId] = useState(employee?.managerId ?? "");
  const admins = adminAccounts(people).filter((a) => a.id !== employee?.id);
  const [reportsToAdmin, setReportsToAdmin] = useState(employee?.reportsToAdmin ?? admins[0]?.id ?? "");
  // First choice (R, 2026-12-08): Admin, Manager or Site worker decides which portal the person signs in to.
  const savedType = employee ? accountTypeOf(employee) : "Site worker";
  const [accountType, setAccountType] = useState<AccountType | "">(savedType === "Office staff" ? "" : savedType);
  const chooseType = (type: AccountType | "") => {
    setAccountType(type);
    if (type === "Manager" || type === "Admin") setManagerId(""); // managers' and admins' own requests go straight to Admin
    if (type && !editing) setForm((current) => ({ ...current, workMode: type === "Site worker" ? "Site" : "Office" }));
  };
  const editing = !!employee;
  const [skills, setSkills] = useState<string[]>([]);
  const toggleSkill = (name: string) => setSkills((current) => (current.includes(name) ? current.filter((s) => s !== name) : [...current, name]));
  const [form, setForm] = useState({
    name: employee?.name ?? "", department: employee?.department ?? departments[0], role: employee?.role ?? "", phone: employee?.phone ?? "", extension: employee && employee.extension !== "—" ? employee.extension : "",
    workMode: (employee?.workMode ?? "Site") as WorkMode,
    basic: employee ? String(employee.salary.basic) : "", housing: employee ? String(employee.salary.housing) : "", transport: employee ? String(employee.salary.transport) : "", other: employee ? String(employee.salary.other) : "",
    provider: employee?.insurance.provider ?? insurers[0], insuredCompany: employee?.insurance.insuredCompany ?? company.name,
    iqamaNo: docOf(employee, "Iqama")?.number ?? "", iqamaExpiry: docOf(employee, "Iqama")?.expires ?? "",
    passportNo: docOf(employee, "Passport")?.number ?? "", passportExpiry: docOf(employee, "Passport")?.expires ?? "",
  });
  const [details, setDetails] = useState<EmployeeDetails>(employee?.details ?? { gender: "Male", visaType: "Work visa", sponsor: company.name, endOfService: "YES", insuranceClass: "C" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => { if (!current[key]) return current; const next = { ...current }; delete next[key]; return next; });
  };
  const setDetail = (key: DetailKey) => (value: string) => { setDetails((d) => ({ ...d, [key]: value })); setErrors((c) => { if (!c[key]) return c; const n = { ...c }; delete n[key]; return n; }); };
  const num = (value: string) => Math.max(0, Number(value) || 0);
  const salary = { basic: num(form.basic), housing: num(form.housing), transport: num(form.transport), other: num(form.other) };

  const fillAllowances = () => { const basic = num(form.basic); setForm((current) => ({ ...current, housing: String(basic * 0.25), transport: String(basic * 0.1) })); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Enter the employee's name.";
    const phone = normalizeSaudiMobile(form.phone);
    if (!phone) next.phone = "Use a Saudi mobile number, e.g. 05X XXX XXXX or +966 5X XXX XXXX.";
    if (form.extension && !/^\d{2,6}$/.test(form.extension)) next.extension = "Extension should be 2–6 digits.";
    if (showPay && salary.basic <= 0) next.basic = "Enter the basic salary.";
    const iban = (details.iban ?? "").replace(/\s/g, "").toUpperCase();
    if (showPay && iban && !/^SA[0-9]{22}$/.test(iban)) next.iban = "A Saudi IBAN is SA followed by 22 digits.";
    const loginBy = canCreateLogin && !editing && accountType ? login : "";
    const address = email.trim().toLowerCase();
    const typedEmail = canCreateLogin && !editing && accountType ? address : "";
    if ((loginBy === "email" || typedEmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) next.email = typedEmail ? "Enter a valid email address." : "Enter the person's email, or choose another way to sign in.";
    else if (typedEmail && people.some((p) => p.email.toLowerCase() === address)) next.email = "Someone else already uses this email address.";
    setErrors(next);
    if (Object.keys(next).length || !phone) return;
    // HR can't see pay: keep whatever salary and bank details Admin entered.
    const cleanDetails: EmployeeDetails = showPay ? { ...details, iban: iban ? iban.replace(/(.{4})/g, "$1 ").trim() : "" } : { ...details, endOfService: employee?.details?.endOfService ?? details.endOfService, bankName: employee?.details?.bankName ?? "", iban: employee?.details?.iban ?? "" };
    const ids = [{ type: "Iqama", number: form.iqamaNo, expires: form.iqamaExpiry }, { type: "Passport", number: form.passportNo, expires: form.passportExpiry }];
    const common = { name: form.name.trim(), department: form.department, role: form.role.trim() || "Team member", phone, extension: form.extension || "—", workMode: form.workMode, salary: showPay ? salary : employee?.salary ?? salary, insurance: { provider: form.provider, insuredCompany: form.insuredCompany.trim() || company.name }, details: cleanDetails, managerId, accountType: accountType || undefined, reportsToAdmin: accountType === "Manager" ? reportsToAdmin : undefined };
    if (editing && employee && onSave) onSave(employee.id, { ...common, documents: mergeIdDocs(employee.documents ?? [], ids) });
    else onCreate?.({ ...common, documents: mergeIdDocs([], ids), dependents: [], ...(loginBy ? { login: loginBy } : {}), ...(typedEmail ? { email: typedEmail } : {}), skills: skills.map((name, i) => ({ id: Date.now() + i, name, level: "Intermediate" })) });
  };

  const field = (id: string, label: string, input: ReactNode, error?: string, wide = false) => <div className={`formrow${wide ? " wide" : ""}`}><label htmlFor={id}>{label}</label>{input}{error && <p className="field-error" role="alert">{error}</p>}</div>;
  const dText = (key: DetailKey, label: string, placeholder = "", wide = false) => field(`emp-${key}`, label, <input id={`emp-${key}`} placeholder={placeholder} value={details[key] ?? ""} onChange={(e) => setDetail(key)(e.target.value)} />, errors[key], wide);
  const dDate = (key: DetailKey, label: string) => field(`emp-${key}`, label, <input id={`emp-${key}`} type="date" value={details[key] ?? ""} onChange={(e) => setDetail(key)(e.target.value)} />);
  const dPick = (key: DetailKey, label: string, options: string[]) => field(`emp-${key}`, label, <select id={`emp-${key}`} value={details[key] ?? ""} onChange={(e) => setDetail(key)(e.target.value)}><option value="">—</option>{options.map((o) => <option key={o}>{o}</option>)}</select>);
  const fText = (key: keyof typeof form, label: string, placeholder = "", type = "text") => field(`emp-${key}`, label, <input id={`emp-${key}`} type={type} placeholder={placeholder} value={String(form[key])} onChange={(e) => set(key)(e.target.value)} />, errors[key]);

  return <Modal labelledBy="employee-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="employee-modal-title">{editing ? `Edit ${employee?.name}` : "Add a team member"}</h2>
    <p>{showPay ? "All the fields from the Employee Detail sheet. Only name, mobile and basic salary are required." : "All the fields from the Employee Detail sheet except salary and bank, which Admin fills in. Only name and mobile are required."}</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>User type</legend>
        {field("employee-type", "Admin, manager or site worker", <select id="employee-type" autoFocus value={accountType} onChange={(e) => chooseType(e.target.value as AccountType | "")}>
          <option value="Site worker">Site worker</option>
          <option value="Manager">Manager</option>
          <option value="Admin">Admin</option>
          {editing && accountType === "" && <option value="">Office staff (no portal sign-in)</option>}
        </select>)}
        {accountType === "Manager" && admins.length > 0 && field("employee-admin", "Reports to (Admin)", <select id="employee-admin" value={reportsToAdmin} onChange={(e) => setReportsToAdmin(e.target.value)}>
          {admins.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}
        </select>)}
        <p className="form-hint wide">{accountType === "Admin" ? "Opens the Admin portal with full access: employees, payroll, projects and the final approval of every request. Managers can be set to report to them."
          : accountType === "Manager" ? "Opens the Manager portal: their team, projects, crew, skills and tools, and first approval of the team's leave, letters and claims."
          : accountType === "Site worker" ? "Opens the site worker portal on their phone: check-in, leave, claims and payslips. Their requests go to the approving manager below first."
          : "Pick Admin, Manager or Site worker to give this person a portal sign-in."}</p>
      </fieldset>
      {canCreateLogin && !editing && accountType && <fieldset><legend>Portal sign-in</legend>
        {field("employee-email", "Their email (leave empty if they have none)", <input id="employee-email" type="email" dir="ltr" placeholder="name@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setErrors(({ email: _, ...rest }) => rest); }} />, errors.email)}
        {field("employee-login", "How they get their sign-in", <select id="employee-login" value={login} onChange={(e) => setLogin(e.target.value as typeof login)}>
          <option value="email">Email them an invitation</option>
          <option value="link">No email: give me a link to send them</option>
          <option value="">Not now</option>
        </select>)}
        <p className="form-hint wide">{login === "email" ? "The invitation is emailed as soon as you add them. They choose their own password and sign in with this email or their Employee ID. If it can't be sent, you get a link to send them."
          : login === "link" ? "You get a link to send them, for example on WhatsApp. They choose their own password and sign in with their Employee ID."
          : "You can create their sign-in later: open the person in Employees."}</p>
      </fieldset>}
      <fieldset><legend>Personal</legend>
        {field("employee-name", "Employee Name", <input id="employee-name" placeholder="e.g. Kamar" value={form.name} onChange={(e) => set("name")(e.target.value)} />, errors.name)}
        {dText("fatherName", "Father's Name")}
        {dText("nationality", "Nationality", "e.g. Indian")}
        {dDate("dob", "Date of Birth")}
        {dPick("gender", "Gender", genders)}
        {dPick("maritalStatus", "Marital Status", maritalStatuses)}
        {dPick("religion", "Religion (for Ramadan hours)", ["Muslim", "Non-Muslim"])}
        {dText("education", "Education", "e.g. Diploma in Electrical", true)}
      </fieldset>
      <fieldset><legend>Contact</legend>
        {field("employee-phone", "Mobile no", <input id="employee-phone" inputMode="tel" placeholder="+966 5X XXX XXXX" value={form.phone} onChange={(e) => set("phone")(e.target.value)} />, errors.phone)}
        {field("employee-ext", "Extension", <input id="employee-ext" inputMode="numeric" placeholder="e.g. 2145" value={form.extension} onChange={(e) => set("extension")(e.target.value)} />, errors.extension)}
        {dText("homeAddress", "Home address", "e.g. Al Malaz, Riyadh", true)}
      </fieldset>
      <fieldset><legend>Job</legend>
        {field("employee-role", "Position", <input id="employee-role" placeholder="e.g. Electrician" value={form.role} onChange={(e) => set("role")(e.target.value)} />)}
        {field("employee-dept", "Division", <select id="employee-dept" value={form.department} onChange={(e) => set("department")(e.target.value)}>{departments.map((dept) => <option key={dept}>{dept}</option>)}</select>)}
        {field("employee-mode", "Work mode", <select id="employee-mode" value={form.workMode} onChange={(e) => set("workMode")(e.target.value)}>{workModes.map((mode) => <option key={mode}>{mode}</option>)}</select>)}
        {dText("manager", "Manager")}
        {managers.length > 0 && accountType !== "Manager" && accountType !== "Admin" && field("employee-approver", "Approving manager", <select id="employee-approver" value={managerId} onChange={(e) => setManagerId(e.target.value)}>
          <option value="">None (requests go straight to Admin)</option>
          {managers.filter((m) => m.id !== employee?.id).map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
        </select>)}
        {dText("workLocation", "Work Location", "Site or office")}
        {dText("costCenter", "Cost Center", "e.g. CC-110 Site works")}
        {dDate("hireDate", "Hire Date")}
        {dDate("lastWorkingDate", "Last Working Date")}
      </fieldset>
      {!editing && skillCatalog.length > 0 && <fieldset><legend>Skills</legend>
        <div className="formrow wide"><SkillPicker catalog={skillCatalog} selected={skills} onToggle={toggleSkill} idPrefix="employee-skill" /></div>
      </fieldset>}
      <fieldset><legend>Iqama, passport and visa</legend>
        {fText("iqamaNo", "Iqama No", "2XXX XXX XXX")}
        {fText("iqamaExpiry", "Iqama Expiry Date", "", "date")}
        {fText("passportNo", "Passport No")}
        {fText("passportExpiry", "Passport Expiry Date", "", "date")}
        {dPick("visaType", "Visa Type", visaTypes)}
        {dText("sponsor", "Sponsor")}
        {dText("profession", "Profession", "As on the Iqama", true)}
      </fieldset>
      <fieldset><legend>GOSI and Qiwa</legend>
        {dDate("gosiStart", "GOSI Start date")}
        {dDate("qiwaStart", "Qiwa Start date")}
        {dDate("qiwaEnd", "Qiwa End date")}
      </fieldset>
      <fieldset><legend>Medical insurance</legend>
        {field("employee-insurer", "Insurance Company", <select id="employee-insurer" value={form.provider} onChange={(e) => set("provider")(e.target.value)}>{insurers.map((name) => <option key={name}>{name}</option>)}</select>)}
        {dText("insuranceNo", "Insurance No")}
        {dPick("insuranceClass", "Insurance Class", insuranceClasses)}
        {field("employee-insured", "Insured company", <input id="employee-insured" value={form.insuredCompany} onChange={(e) => set("insuredCompany")(e.target.value)} />)}
        {dDate("insuranceStart", "Insurance Start Date")}
        {dDate("insuranceExpiry", "Insurance Expiry Date")}
      </fieldset>
      {showPay && <fieldset><legend>Salary and bank (SAR)</legend>
        {field("employee-basic", "Basic (SAR)", <input id="employee-basic" inputMode="decimal" placeholder="e.g. 5000" value={form.basic} onChange={(e) => set("basic")(e.target.value)} onBlur={() => { if (!form.housing && !form.transport) fillAllowances(); }} />, errors.basic)}
        {field("employee-housing", "Housing (SAR)", <input id="employee-housing" inputMode="decimal" placeholder="25% of basic" value={form.housing} onChange={(e) => set("housing")(e.target.value)} />)}
        {field("employee-transport", "Transport (SAR)", <input id="employee-transport" inputMode="decimal" placeholder="10% of basic" value={form.transport} onChange={(e) => set("transport")(e.target.value)} />)}
        {field("employee-other", "Other allowances (SAR)", <input id="employee-other" inputMode="decimal" placeholder="0" value={form.other} onChange={(e) => set("other")(e.target.value)} />)}
        <p className="form-hint wide">Gross Salary: <b>{formatSAR(grossOf(salary))}</b> · Deductions (GOSI): <b>{formatSAR(breakdown(salary).totalDeductions)}</b></p>
        {dPick("endOfService", "End of services Included YES/NO", ["YES", "NO"])}
        {dPick("bankName", "Salary account Bank Name", banks)}
        {dText("iban", "BANK IBAN", "SA00 0000 0000 0000 0000 0000", true)}
      </fieldset>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">{editing ? "Save changes" : <><Plus size={15} /> Add employee</>}</button></ModalActions>
    </form>
  </Modal>;
}
