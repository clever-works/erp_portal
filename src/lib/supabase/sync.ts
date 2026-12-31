/**
 * Supabase sync (R, 2026-12-13). The database is the only place portal data is kept (R, 2026-12-27). This turns the portal's state into database rows and back.
 *
 * - `loadPortalData` reads every table the signed-in user may see (the database's security rules decide
 *   what each role gets) and rebuilds the same shapes the portal already uses.
 * - `savePortalData` compares the state before and after a change and writes only what changed:
 *   new or edited rows are upserted, removed rows are deleted. Lists that belong to one record
 *   (skills, certificates, tool history…) are replaced as a whole when they change.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Announcement, AttendanceDay, Certificate, CompanySettings, ContractAttendance, ContractPayment, ContractWorker, CrewAssignment, Department, Dependent, Employee,
  EmployeeAttendance, EmployeeDetails, ExpenseClaim, FieldMark, HolidayCalendar, Incident, InboxNotice, Leave, LetterRequest,
  ManagerReview, Material, OvertimeApproval, PayrollRecords, PersonalLeave, Project, ServiceOption, ServiceRequest, Skill, SkillCategory, StoredFile, TimeFix, Tool, Vehicle, WfhRequest, WorkerDocument,
} from "@/lib/types";
import type { ClientBook } from "@/lib/clients";
import { formatRange } from "@/lib/wfh";
import { DEFAULT_WORK_HOURS } from "@/lib/attendance";
import { DEFAULT_PAYDAY, blankEmployee } from "@/lib/data";

/** Everything the portal keeps in the database. */
export type PortalData = {
  employees: Employee[]; departments: Department[]; leaves: Leave[]; employeeLeave: PersonalLeave[];
  wfhRequests: WfhRequest[]; letterRequests: LetterRequest[]; announcements: Announcement[]; notices: InboxNotice[];
  projects: Project[]; crew: CrewAssignment[]; tools: Tool[]; incidents: Incident[]; fieldMarks: FieldMark[];
  skillCatalog: SkillCategory[]; claims: ExpenseClaim[]; materials: Material[]; payroll: PayrollRecords;
  holidayCal: HolidayCalendar; workHours: number; clientBook: ClientBook; contractWorkers: ContractWorker[];
  contractPayments: ContractPayment[]; contractAttendance: ContractAttendance[]; vehicles: Vehicle[];
  timesheetApprovals: Record<string, string>; employeeAttendance: EmployeeAttendance | null;
  serviceRequests: ServiceRequest[]; serviceOptions: ServiceOption[];
  /** Time corrections. (The database's `timesheets` table is not used.) */
  timeFixes: TimeFix[];
  /** Monthly overtime decisions. A month nobody has decided has no row. */
  overtimeApprovals: OvertimeApproval[];
  /** Company name, CR number, city and payday (Admin edits them; everyone reads them). */
  company: CompanySettings;
  /** Every office check-in this person may see, for the attendance pages. Only read: people save just their own `employeeAttendance`. */
  attendanceDays: AttendanceDay[];
  /** The signed-in person's own manager: name, job title and work contact only (their full record stays private). Only read. */
  myManager?: Employee;
};
/** Who is signed in: their login id (for notice "read" marks) and employee id (for their own records). */
export type SyncUser = { userId: string; employeeId?: string };

type Row = Record<string, unknown>;
const opt = <T,>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const dateOnly = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);

/* ---------- employees ---------- */

const detailColumns: Record<keyof EmployeeDetails, string> = {
  fatherName: "father_name", nationality: "nationality", dob: "dob", gender: "gender", maritalStatus: "marital_status", education: "education",
  homeAddress: "home_address", religion: "religion", gosiStart: "gosi_start", qiwaStart: "qiwa_start", qiwaEnd: "qiwa_end", visaType: "visa_type",
  manager: "manager_name", workLocation: "work_location", sponsor: "sponsor", profession: "profession", hireDate: "hire_date",
  lastWorkingDate: "last_working_date", endOfService: "end_of_service", insuranceNo: "insurance_no", insuranceClass: "insurance_class",
  insuranceStart: "insurance_start", insuranceExpiry: "insurance_expiry", bankName: "bank_name", iban: "iban", costCenter: "cost_center",
};
/** Columns typed as dates in the database: an empty text box is saved as no date. */
const dateDetails = new Set(["dob", "gosiStart", "qiwaStart", "qiwaEnd", "hireDate", "lastWorkingDate", "insuranceStart", "insuranceExpiry"]);

function employeeRow(e: Employee): Row {
  const row: Row = {
    id: e.id, name: e.name, email: e.email || null, department: e.department || null, job_title: e.role, status: e.status, initials: e.initials,
    color: e.color, phone: e.phone, extension: e.extension, work_mode: e.workMode, account_type: e.accountType ?? null,
    manager_id: e.managerId || null, reports_to_admin: e.reportsToAdmin || null,
    salary_basic: e.salary.basic, salary_housing: e.salary.housing, salary_transport: e.salary.transport, salary_other: e.salary.other,
    insurance_provider: e.insurance.provider, insured_company: e.insurance.insuredCompany,
  };
  for (const [field, column] of Object.entries(detailColumns)) {
    const value = e.details?.[field as keyof EmployeeDetails];
    row[column] = value === undefined || (value === "" && dateDetails.has(field)) ? null : value;
  }
  return row;
}

function employeeFrom(r: Row, kids: Kids): Employee {
  const details: EmployeeDetails = {};
  for (const [field, column] of Object.entries(detailColumns)) if (r[column] !== null && r[column] !== undefined) details[field as keyof EmployeeDetails] = String(r[column]);
  const id = String(r.id);
  return {
    id, name: String(r.name), email: (r.email as string) ?? "", department: (r.department as string) ?? "", role: (r.job_title as string) ?? "",
    status: String(r.status), initials: (r.initials as string) ?? "", color: (r.color as string) ?? "", phone: (r.phone as string) ?? "",
    extension: (r.extension as string) ?? "", workMode: r.work_mode as Employee["workMode"],
    salary: { basic: num(r.salary_basic), housing: num(r.salary_housing), transport: num(r.salary_transport), other: num(r.salary_other) },
    insurance: { provider: (r.insurance_provider as string) ?? "", insuredCompany: (r.insured_company as string) ?? "" },
    skills: kids.skills.get(id) ?? [], certificates: kids.certificates.get(id) ?? [], documents: kids.documents.get(id) ?? [],
    details, dependents: kids.dependents.get(id) ?? [],
    managerId: opt(r.manager_id as string | null), accountType: opt(r.account_type as Employee["accountType"] | null),
    reportsToAdmin: opt(r.reports_to_admin as string | null),
  };
}

type Kids = { skills: Map<string, Skill[]>; certificates: Map<string, Certificate[]>; documents: Map<string, WorkerDocument[]>; dependents: Map<string, Dependent[]> };

const dependentColumns: [keyof Dependent, string][] = [
  ["category", "category"], ["name", "name"], ["relation", "relation"], ["gender", "gender"], ["iqamaNo", "iqama_no"], ["iqamaExpiry", "iqama_expiry"],
  ["dob", "dob"], ["insuranceCompany", "insurance_company"], ["insuranceNo", "insurance_no"], ["insuranceClass", "insurance_class"],
  ["insuranceStart", "insurance_start"], ["insuranceExpiry", "insurance_expiry"],
];
const dependentDates = new Set(["iqama_expiry", "dob", "insurance_start", "insurance_expiry"]);

/* ---------- manager review (first approval step) ---------- */

const reviewRow = (review?: ManagerReview): Row => ({
  manager_id: review?.managerId ?? null, manager_status: review?.status ?? null, manager_by: review?.by ?? null,
  manager_on: review?.on || null, manager_note: review?.note ?? null,
});
const reviewFrom = (r: Row): ManagerReview | undefined => (r.manager_id && r.manager_status
  ? { managerId: String(r.manager_id), status: r.manager_status as ManagerReview["status"], by: opt(r.manager_by as string | null), on: dateOnly(r.manager_on), note: opt(r.manager_note as string | null) }
  : undefined);

/* ---------- table definitions ---------- */

/** One database table filled from a list in the portal state. Listed parents first, so new rows can point at them. */
type TableDef = {
  table: string; key: string[]; rows: (d: PortalData, u: SyncUser) => Row[];
  /** New rows are added and existing rows changed as two separate steps, not as one "add or replace" (see `saveInSteps`). */
  inSteps?: boolean;
  /** The id is a running number (TL-011). When someone else took it first, the new record gets the next free one (see `addNumbered`). */
  numbered?: boolean;
};
/** A list that belongs to one record (e.g. an employee's skills): replaced as a whole when it changes. */
type ChildDef = { table: string; parent: string; groups: (d: PortalData) => Map<string, Row[]> };

const group = <T,>(items: T[], parentOf: (item: T) => string, rowsOf: (item: T) => Row[]) => new Map(items.map((item) => [parentOf(item), rowsOf(item)]));

function leaveRows(d: PortalData, u: SyncUser): Row[] {
  const byName = new Map(d.employees.map((e) => [e.name, e.id]));
  const rows = new Map<number, Row>();
  const toRow = (l: Leave | PersonalLeave, employeeId: string | undefined) => ({
    id: l.id, employee_id: employeeId, kind: l.kind, start_date: l.start, end_date: l.end, status: l.status, late: !!l.late,
    reason: l.reason ?? null, attachment: l.attachment ?? null, ...reviewRow(l.managerReview),
  });
  for (const l of d.leaves) if (l.id && l.start && l.end) rows.set(l.id, toRow(l, l.employeeId ?? byName.get(l.name)));
  // The signed-in person's own copy of a request shares its id with the shared list; it only adds requests the shared list doesn't have.
  for (const l of d.employeeLeave) if (l.id && l.start && l.end && !rows.has(l.id) && u.employeeId) rows.set(l.id, toRow(l, u.employeeId));
  return [...rows.values()].filter((r) => r.employee_id);
}

const audienceRow = (audience: InboxNotice["audience"] | Announcement["audience"]) => (Array.isArray(audience)
  ? { audience_type: "departments", departments: audience }
  : { audience_type: audience ?? "everyone", departments: [] });
const audienceFrom = (r: Row) => (r.audience_type === "departments" ? (r.departments as string[]) : (r.audience_type as "admin" | "everyone"));

const tables: TableDef[] = [
  { table: "company_settings", key: ["id"], rows: (d) => [{ id: 1, name: d.company.name, cr_number: d.company.crNumber || null, city: d.company.city || null, payday: d.company.payday, payday_history: d.company.paydayHistory, work_hours: d.workHours }] },
  { table: "departments", key: ["name"], rows: (d) => d.departments.map((x) => ({ name: x.name, head: x.head, headcount: x.headcount, budget: x.budget, status: x.status })) },
  { table: "employees", key: ["id"], numbered: true, rows: (d) => d.employees.map(employeeRow) },
  { table: "projects", key: ["id"], numbered: true, rows: (d) => d.projects.map((p) => ({
    id: p.id, name: p.name, client: p.client, site: p.site, city: p.city, type: p.type, start_date: p.start || null, end_date: p.end || null, status: p.status,
    supervisor_id: p.supervisorId ?? null, backup_supervisor_id: p.backupSupervisorId ?? null, quote: p.quote ?? null, notes: p.notes ?? null,
  })) },
  { table: "leave_requests", key: ["id"], inSteps: true, rows: leaveRows },
  { table: "wfh_requests", key: ["id"], rows: (d) => d.wfhRequests.map((w) => ({ id: w.id, employee_id: w.employeeId, start_date: w.start, end_date: w.end, reason: w.reason, status: w.status, requested_at: w.requestedAt })) },
  { table: "letter_requests", key: ["id"], inSteps: true, rows: (d) => d.letterRequests.map((x) => ({
    id: x.id, employee_id: x.employeeId, type: x.type, addressed_to: x.addressedTo, purpose: x.purpose, note: x.note ?? null, status: x.status,
    requested_at: x.requestedAt, decided_on: x.decidedOn || null, ref_no: x.refNo ?? null, issued_on: x.issuedOn || null, hr_note: x.hrNote ?? null, ...reviewRow(x.managerReview),
  })) },
  { table: "service_options", key: ["id"], rows: (d) => d.serviceOptions.map((o) => ({ id: o.id, name: o.name, hint: o.hint, asks_dates: o.dates, asks_details: o.details, hidden: o.hidden })) },
  { table: "service_requests", key: ["id"], rows: (d) => d.serviceRequests.map((x) => ({
    id: x.id, employee_id: x.employeeId, type: x.type, start_date: x.start || null, end_date: x.end || null, details: x.details, attachment: x.attachment ?? null, status: x.status,
    requested_at: x.requestedAt, decided_on: x.decidedOn || null, hr_note: x.hrNote ?? null, ...reviewRow(x.managerReview),
  })) },
  { table: "time_fixes", key: ["id"], rows: (d) => d.timeFixes.map((f) => ({
    id: f.id, employee_id: f.employeeId, date: f.date, recorded_in_min: f.recordedIn, recorded_out_min: f.recordedOut, lat: f.location?.lat ?? null, lng: f.location?.lng ?? null,
    new_in_min: f.newIn, new_out_min: f.newOut, reason: f.reason, status: f.status, requested_at: f.requestedAt, by_admin: !!f.byAdmin,
    decided_by: f.decidedBy ?? null, decided_on: f.decidedOn || null, note: f.note ?? null, ...reviewRow(f.managerReview),
  })) },
  { table: "overtime_approvals", key: ["month", "employee_id"], rows: (d) => d.overtimeApprovals.map((o) => ({
    month: o.month, employee_id: o.employeeId, minutes: o.minutes, status: o.status, decided_by: o.decidedBy ?? null, decided_on: o.decidedOn || null, note: o.note ?? null,
    amount: o.amount ?? null, pay_month: o.payMonth ?? null, ...reviewRow(o.managerReview),
  })) },
  { table: "announcements", key: ["id"], rows: (d) => d.announcements.map((a) => ({ id: a.id, title: a.title, body: a.body, ...audienceRow(a.audience), priority: a.priority, author: a.author, published_at: a.publishedAt })) },
  { table: "notices", key: ["id"], inSteps: true, rows: (d) => d.notices.map((n) => ({
    id: n.id, title: n.title, body: n.body, page: n.page, time_label: n.time, ...audienceRow(n.audience), employee_id: n.employeeId ?? null, manager_id: n.managerId ?? null,
    key: n.key ?? null, from_announcement: !!n.fromAnnouncement, ...(n.createdAt ? { created_at: n.createdAt } : {}),
  })) },
  { table: "notice_reads", key: ["notice_id", "user_id"], rows: (d, u) => d.notices.filter((n) => n.read).map((n) => ({ notice_id: n.id, user_id: u.userId })) },
  { table: "crew_assignments", key: ["employee_id", "project_id", "since"], inSteps: true, rows: (d) => d.crew.map((c) => ({ employee_id: c.employeeId, project_id: c.projectId, since: c.since, until: c.until ?? null })) },
  { table: "field_marks", key: ["employee_id", "date"], rows: (d) => d.fieldMarks.map((m) => ({
    date: m.date, employee_id: m.employeeId, project_id: m.projectId, status: m.status, check_in_at: m.checkInAt ?? null, check_out_at: m.checkOutAt ?? null,
    lat: m.location?.lat ?? null, lng: m.location?.lng ?? null, marked_by: m.markedBy, self: m.self,
  })) },
  { table: "tools", key: ["id"], numbered: true, rows: (d) => d.tools.map((t) => ({
    id: t.id, name: t.name, category: t.category, serial: t.serial, status: t.status, project_id: t.projectId ?? null, employee_id: t.employeeId ?? null,
    issued_on: t.issuedOn || null, due_back: t.dueBack || null,
  })) },
  { table: "materials", key: ["id"], numbered: true, rows: (d) => d.materials.map((m) => ({ id: m.id, name: m.name, category: m.category, unit: m.unit, in_store: m.inStore, min_level: m.minLevel, unit_cost: m.unitCost })) },
  { table: "incidents", key: ["id"], inSteps: true, rows: (d) => d.incidents.map((i) => ({
    id: i.id, date: i.date, time: i.time || null, project_id: i.projectId || null, type: i.type, severity: i.severity, description: i.description, action: i.action,
    status: i.status, reported_by: i.reportedBy, closed_on: i.closedOn || null,
  })) },
  { table: "vehicles", key: ["id"], numbered: true, rows: (d) => d.vehicles.map((v) => ({
    id: v.id, plate: v.plate, make: v.make, model: v.model, year: v.year, type: v.type, status: v.status, driver_id: v.driverId ?? null, project_id: v.projectId ?? null,
    registration_expiry: v.registrationExpiry || null, insurance_expiry: v.insuranceExpiry || null, odometer_km: v.odometerKm ?? null, notes: v.notes ?? null,
  })) },
  { table: "expense_claims", key: ["id"], inSteps: true, rows: (d) => d.claims.map((c) => ({
    id: c.id, employee_id: c.employeeId, project_id: c.projectId ?? null, date: c.date, category: c.category, amount: c.amount, description: c.description,
    receipt: c.receipt ?? null, receipt_path: c.receipt?.name ?? null, status: c.status, submitted_at: c.submittedAt, decided_on: c.decidedOn || null,
    pay_month: c.payMonth ?? null, note: c.note ?? null, ...reviewRow(c.managerReview),
  })) },
  { table: "payroll_entries", key: ["month", "employee_id"], rows: (d) => Object.entries(d.payroll).flatMap(([month, people]) => Object.entries(people).map(([employeeId, e]) => ({
    month, employee_id: employeeId, status: e.status, approved_on: e.approvedOn || null, paid_on: e.paidOn || null,
  }))) },
  { table: "public_holidays", key: ["id"], rows: (d) => d.holidayCal.holidays.map((h) => ({ id: h.id, name: h.name, start_date: h.start, end_date: h.end })) },
  { table: "ramadan_periods", key: ["id"], rows: (d) => d.holidayCal.ramadan.map((r) => ({ id: r.id, start_date: r.start, end_date: r.end, office_start_min: r.officeStart, site_start_min: r.siteStart })) },
  { table: "clients", key: ["id"], numbered: true, rows: (d) => d.clientBook.clients.map((c) => ({
    id: c.id, name: c.name, contact_person: c.contactPerson, phone: c.phone, email: c.email, city: c.city, vat_number: c.vatNumber ?? null, address: c.address ?? null, created_at: c.createdAt,
  })) },
  { table: "purchase_orders", key: ["id"], numbered: true, rows: (d) => d.clientBook.orders.map((o) => ({ id: o.id, client_id: o.clientId, number: o.number, date: o.date, description: o.description, amount: o.amount, project_id: o.projectId ?? null })) },
  { table: "invoices", key: ["id"], numbered: true, rows: (d) => d.clientBook.invoices.map((i) => ({ id: i.id, po_id: i.poId, date: i.date, due_date: i.dueDate, amount: i.amount, note: i.note ?? null })) },
  { table: "contract_workers", key: ["id"], numbered: true, rows: (d) => d.contractWorkers.map((w) => ({
    id: w.id, name: w.name, mobile: w.mobile, iqama_id: w.iqamaId, nationality: w.nationality, wage_basis: w.wageBasis, day_rate: w.dayRate,
    project_id: w.projectId ?? null, manager_id: w.managerId, added_by: w.addedBy, added_on: w.addedOn, status: w.status,
  })) },
  { table: "contract_attendance", key: ["worker_id", "date"], rows: (d) => d.contractAttendance.map((a) => ({ date: a.date, worker_id: a.workerId, status: a.status, project_id: a.projectId ?? null, marked_by: a.markedBy })) },
  { table: "contract_payments", key: ["id"], inSteps: true, rows: (d) => d.contractPayments.map((p) => ({
    id: p.id, worker_id: p.workerId, from_date: p.from, to_date: p.to, days: p.days, amount: p.amount, requested_by: p.requestedBy, requested_on: p.requestedOn,
    status: p.status, decided_by: p.decidedBy ?? null, decided_on: p.decidedOn || null, note: p.note ?? null, ...reviewRow(p.managerReview),
  })) },
  { table: "skill_categories", key: ["id"], rows: (d) => d.skillCatalog.map((c) => ({ id: c.id, name: c.name })) },
  { table: "skill_catalog", key: ["id"], rows: (d) => d.skillCatalog.flatMap((c) => c.skills.map((name) => ({ id: c.skillIds[name], category_id: c.id, name }))) },
  { table: "timesheet_approvals", key: ["key"], rows: (d) => Object.entries(d.timesheetApprovals).map(([key, value]) => ({ key, approved_on: value })) },
  { table: "attendance_records", key: ["employee_id", "date"], rows: (d, u) => (d.employeeAttendance && u.employeeId
    ? [{ employee_id: u.employeeId, date: d.employeeAttendance.date, check_in_at: d.employeeAttendance.checkInAt, check_out_at: d.employeeAttendance.checkOutAt }]
    : []) },
];

const children: ChildDef[] = [
  { table: "employee_skills", parent: "employee_id", groups: (d) => group(d.employees, (e) => e.id, (e) => e.skills.map((s) => ({ employee_id: e.id, name: s.name, level: s.level }))) },
  { table: "certificates", parent: "employee_id", groups: (d) => group(d.employees, (e) => e.id, (e) => e.certificates.map((c) => ({
    employee_id: e.id, name: c.name, issuer: c.issuer, issued: c.issued || null, link: c.link ?? null, file: c.file ?? null,
  }))) },
  { table: "employee_documents", parent: "employee_id", groups: (d) => group(d.employees, (e) => e.id, (e) => e.documents.map((x) => ({
    employee_id: e.id, type: x.type, number: x.number, expires: x.expires || null, file: x.file ?? null,
  }))) },
  { table: "dependents", parent: "employee_id", groups: (d) => group(d.employees, (e) => e.id, (e) => (e.dependents ?? []).map((x) => {
    const row: Row = { employee_id: e.id };
    for (const [field, column] of dependentColumns) row[column] = x[field] === "" && dependentDates.has(column) ? null : x[field];
    return row;
  })) },
  { table: "tool_movements", parent: "tool_id", groups: (d) => group(d.tools, (t) => t.id, (t) => t.history.map((m) => ({
    tool_id: t.id, kind: m.kind, date: m.date, project_id: m.projectId ?? null, employee_id: m.employeeId ?? null, condition: m.condition ?? null, note: m.note ?? null,
  }))) },
  { table: "material_movements", parent: "material_id", groups: (d) => group(d.materials, (m) => m.id, (m) => m.movements.map((x) => ({
    material_id: m.id, kind: x.kind, date: x.date, qty: x.qty, project_id: x.projectId ?? null, note: x.note ?? null, by: x.by ?? null,
  }))) },
  { table: "incident_employees", parent: "incident_id", groups: (d) => group(d.incidents, (i) => String(i.id), (i) => i.employeeIds.map((employeeId) => ({ incident_id: i.id, employee_id: employeeId }))) },
  { table: "invoice_payments", parent: "invoice_id", groups: (d) => group(d.clientBook.invoices, (i) => i.id, (i) => i.payments.map((p) => ({
    invoice_id: i.id, date: p.date, amount: p.amount, method: p.method, reference: p.reference ?? null,
  }))) },
];

/* ---------- save ---------- */

const keyOf = (row: Row, key: string[]) => key.map((k) => String(row[k])).join("|");

/** A record that got another number than the one shown when it was added: [number it had, number it got]. */
export type Renumbered = [from: string, to: string];
export type SaveResult = { failed: string[]; renumbered: Renumbered[] };

/**
 * Adds one record with a running number. When that number was taken in the meantime (two people adding at the same
 * time), it tries the next free one, so nobody's record is overwritten. Returns the number it got, or null when not saved.
 */
async function addNumbered(db: SupabaseClient, table: string, row: Row, inUse: Set<string>): Promise<string | null> {
  let id = String(row.id);
  for (let tries = 0; tries < 50; tries++) {
    const { error } = await db.from(table).insert({ ...row, id });
    if (!error) return id;
    if (error.code !== "23505" || !error.message.includes(`${table}_pkey`)) return null;
    do id = id.replace(/\d+$/, (n) => String(Number(n) + 1).padStart(n.length, "0")); while (inUse.has(id));
  }
  return null;
}

/** Puts a record's new number everywhere the portal's state uses the old one, also inside keys such as "2026-12|BCEMP0001". */
export function renumber<T>(data: T, [from, to]: Renumbered): T {
  const swap = (text: string) => (text === from ? to : text.length < 200 && text.includes(from) ? text.split(/([|:])/).map((part) => (part === from ? to : part)).join("") : text);
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return swap(value);
    if (Array.isArray(value)) { const next = value.map(walk); return next.some((v, i) => v !== value[i]) ? next : value; }
    if (!value || typeof value !== "object") return value;
    const entries = Object.entries(value);
    const next = entries.map(([k, v]) => [swap(k), walk(v)] as const);
    return next.some(([k, v], i) => k !== entries[i][0] || v !== entries[i][1]) ? Object.fromEntries(next) : value;
  };
  return walk(data) as T;
}

/**
 * Saves changed rows without "add or replace", which the database refuses when the table has no unique rule for
 * the key (crew assignments), when the person may change a row but not add one (a manager's approval), or when they
 * may add a row but not read it back (a bell notice to someone else).
 * Removed rows go first, then edits, then new rows: a worker may only have one open assignment at a time.
 * Returns false when something was not saved. Records that got another number are added to `renumbered`.
 */
async function saveInSteps(db: SupabaseClient, def: TableDef, old: Map<string, Row>, changed: Row[], gone: Row[], renumbered: Renumbered[]): Promise<boolean> {
  for (const row of gone) {
    let query = db.from(def.table).delete();
    for (const k of def.key) query = query.eq(k, row[k] as string);
    const { error } = await query;
    if (error) return false;
  }
  let saved = true;
  const added = changed.filter((r) => !old.has(keyOf(r, def.key)));
  const fresh = def.numbered ? [] : added;
  for (const row of changed.filter((r) => old.has(keyOf(r, def.key)))) {
    let query = db.from(def.table).update(row, { count: "exact" });
    for (const k of def.key) query = query.eq(k, row[k] as string);
    const { error, count } = await query;
    if (error) { saved = false; continue; }
    // Nothing matched: an earlier save of this row never reached the database, so add it now.
    if (count === 0) fresh.push(row);
  }
  if (def.numbered) {
    const inUse = new Set([...old.keys(), ...added.map((r) => String(r.id))]);
    for (const row of added) {
      const id = await addNumbered(db, def.table, row, inUse);
      if (!id) { saved = false; continue; }
      inUse.add(id);
      if (id !== row.id) renumbered.push([String(row.id), id]);
    }
  }
  if (!fresh.length) return saved;
  const { error } = await db.from(def.table).insert(fresh);
  return saved && !error;
}

/**
 * Writes the difference between two states. Returns the tables that could not be saved (e.g. not allowed for this role)
 * and the new records that got another number.
 */
export async function savePortalData(db: SupabaseClient, before: PortalData, latest: PortalData, user: SyncUser): Promise<SaveResult> {
  let after = latest;
  const renumbered: Renumbered[] = [];
  const failed: string[] = [];
  const removals: { def: TableDef; rows: Row[] }[] = [];
  for (const def of tables) {
    const old = new Map(def.rows(before, user).map((r) => [keyOf(r, def.key), r]));
    const now = new Map(def.rows(after, user).map((r) => [keyOf(r, def.key), r]));
    const changed = [...now].filter(([k, r]) => JSON.stringify(old.get(k)) !== JSON.stringify(r)).map(([, r]) => r);
    const gone = [...old].filter(([k]) => !now.has(k)).map(([, r]) => r);
    if (def.inSteps || def.numbered) {
      const known = renumbered.length;
      if ((changed.length || gone.length) && !(await saveInSteps(db, def, old, changed, gone, renumbered))) failed.push(def.table);
      // The rows saved after this one must point at the new number.
      for (const change of renumbered.slice(known)) after = renumber(after, change);
      continue;
    }
    if (changed.length) {
      const { error } = await db.from(def.table).upsert(changed, { onConflict: def.key.join(",") });
      if (error) failed.push(def.table);
    }
    if (gone.length) removals.push({ def, rows: gone });
  }
  for (const def of children) {
    const old = def.groups(before);
    const now = def.groups(after);
    for (const parent of new Set([...old.keys(), ...now.keys()])) {
      const prev = old.get(parent) ?? [];
      const next = now.get(parent) ?? [];
      if (JSON.stringify(prev) === JSON.stringify(next)) continue;
      // Only additions at the end: add just those. People may add to their own records but not delete from them,
      // so replacing the whole list would store the old rows twice.
      if (next.length > prev.length && JSON.stringify(prev) === JSON.stringify(next.slice(0, prev.length))) {
        const { error } = await db.from(def.table).insert(next.slice(prev.length));
        if (error) failed.push(def.table);
        continue;
      }
      const { error } = await db.from(def.table).delete().eq(def.parent, parent);
      if (error) { failed.push(def.table); continue; }
      if (next.length) { const { error: insertError } = await db.from(def.table).insert(next); if (insertError) failed.push(def.table); }
    }
  }
  // Children first, so a removed parent is not blocked by rows that point at it.
  for (const { def, rows } of removals.reverse()) {
    for (const row of rows) {
      let query = db.from(def.table).delete();
      for (const k of def.key) query = query.eq(k, row[k] as string);
      const { error } = await query;
      if (error) { failed.push(def.table); break; }
    }
  }
  return { failed: [...new Set(failed)], renumbered };
}

/* ---------- load ---------- */

async function all(db: SupabaseClient, table: string, order?: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let query = db.from(table).select("*").range(from, from + 999);
    if (order) query = query.order(order);
    const { data, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data as Row[]));
    if (!data || data.length < 1000) return rows;
  }
}

const listBy = <T,>(rows: Row[], parentCol: string, make: (r: Row, i: number) => T) => {
  const map = new Map<string, T[]>();
  rows.forEach((r, i) => { const k = String(r[parentCol]); map.set(k, [...(map.get(k) ?? []), make(r, i + 1)]); });
  return map;
};
const file = (v: unknown) => (v && typeof v === "object" ? (v as StoredFile) : undefined);

/** What the portal holds while nobody is signed in: nothing. */
export const emptyPortalData = (): PortalData => ({
  employees: [], departments: [], leaves: [], employeeLeave: [], wfhRequests: [], letterRequests: [], announcements: [], notices: [], projects: [], crew: [], tools: [],
  incidents: [], fieldMarks: [], skillCatalog: [], claims: [], materials: [], payroll: {}, holidayCal: { holidays: [], ramadan: [] }, workHours: DEFAULT_WORK_HOURS,
  clientBook: { clients: [], orders: [], invoices: [] }, contractWorkers: [], contractPayments: [], contractAttendance: [], vehicles: [], timesheetApprovals: {},
  employeeAttendance: null, serviceRequests: [], serviceOptions: [], timeFixes: [], overtimeApprovals: [], attendanceDays: [],
  company: { name: "", crNumber: "", city: "", payday: DEFAULT_PAYDAY, paydayHistory: [] },
});

/**
 * The signed-in person's manager, from the database's `my_manager` function. People can't read their manager's
 * record (it holds pay and personal details), so the function gives only what a profile shows.
 */
async function myManager(db: SupabaseClient): Promise<Employee | undefined> {
  const { data, error } = await db.rpc("my_manager");
  const r = error ? undefined : (data as Row[] | null)?.[0];
  if (!r) return undefined;
  return {
    ...blankEmployee({ id: String(r.id), name: String(r.name), email: (r.email as string) ?? "", initials: (r.initials as string) ?? "" }),
    role: (r.job_title as string) ?? "", phone: (r.phone as string) ?? "", ...(r.color ? { color: String(r.color) } : {}),
  };
}

/** Reads everything the signed-in user is allowed to see, in the portal's own shapes. */
export async function loadPortalData(db: SupabaseClient, user: SyncUser): Promise<PortalData> {
  const names = ["company_settings", "departments", "employees", "employee_skills", "certificates", "employee_documents", "dependents", "projects",
    "leave_requests", "wfh_requests", "letter_requests", "announcements", "notices", "notice_reads", "crew_assignments", "field_marks", "tools",
    "tool_movements", "materials", "material_movements", "incidents", "incident_employees", "vehicles", "expense_claims", "payroll_entries",
    "public_holidays", "ramadan_periods", "skill_categories", "skill_catalog", "clients", "purchase_orders", "invoices", "invoice_payments",
    "contract_workers", "contract_attendance", "contract_payments", "timesheet_approvals", "attendance_records", "service_requests", "service_options", "time_fixes", "overtime_approvals"] as const;
  // Tables keyed by something other than an `id` column are read in any order.
  const noId = new Set(["company_settings", "departments", "notice_reads", "incident_employees", "contract_attendance", "payroll_entries", "timesheet_approvals", "overtime_approvals"]);
  const [boss, loaded] = await Promise.all([myManager(db), Promise.all(names.map((n) => all(db, n, noId.has(n) ? undefined : "id")))]);
  const t = Object.fromEntries(names.map((n, i) => [n, loaded[i]])) as Record<(typeof names)[number], Row[]>;

  const kids: Kids = {
    skills: listBy(t.employee_skills, "employee_id", (r, i) => ({ id: i, name: String(r.name), level: r.level as Skill["level"] })),
    certificates: listBy(t.certificates, "employee_id", (r, i) => ({ id: i, name: String(r.name), issuer: (r.issuer as string) ?? "", issued: (r.issued as string) ?? "", link: opt(r.link as string | null), file: file(r.file) })),
    documents: listBy(t.employee_documents, "employee_id", (r, i) => ({ id: i, type: String(r.type), number: (r.number as string) ?? "", expires: (r.expires as string) ?? "", file: file(r.file) })),
    dependents: listBy(t.dependents, "employee_id", (r, i) => {
      const dep = { id: i } as Dependent;
      for (const [field, column] of dependentColumns) (dep as Record<string, unknown>)[field] = (r[column] as string) ?? "";
      return dep;
    }),
  };
  const employees = t.employees.map((r) => employeeFrom(r, kids));
  const person = new Map(employees.map((e) => [e.id, e]));
  const settings = t.company_settings[0];
  const read = new Set(t.notice_reads.map((r) => Number(r.notice_id)));

  const leaves: Leave[] = t.leave_requests.map((r) => {
    const e = person.get(String(r.employee_id));
    return {
      id: Number(r.id), employeeId: String(r.employee_id), name: e?.name ?? String(r.employee_id), initials: e?.initials ?? "", color: e?.color ?? "",
      kind: String(r.kind), start: String(r.start_date), end: String(r.end_date), dates: formatRange(String(r.start_date), String(r.end_date)),
      status: String(r.status), late: !!r.late, reason: opt(r.reason as string | null), attachment: file(r.attachment), managerReview: reviewFrom(r),
    };
  });
  const employeeLeave: PersonalLeave[] = leaves.filter((l) => l.employeeId === user.employeeId)
    .map(({ kind, dates, status, id, start, end, late, reason, attachment, managerReview }) => ({ kind, dates, status, id, start, end, late, reason, attachment, managerReview }));
  const who = (id: unknown) => { const e = person.get(String(id)); return { name: e?.name ?? String(id), initials: e?.initials ?? "", color: e?.color ?? "" }; };

  const movements = listBy(t.tool_movements, "tool_id", (r, i) => ({ id: i, kind: r.kind as "Issued" | "Returned", date: String(r.date), projectId: opt(r.project_id as string | null), employeeId: opt(r.employee_id as string | null), condition: opt(r.condition as string | null), note: opt(r.note as string | null) }));
  const stock = listBy(t.material_movements, "material_id", (r, i) => ({ id: i, kind: r.kind as "Received" | "Issued" | "Returned", date: String(r.date), qty: num(r.qty), projectId: opt(r.project_id as string | null), note: opt(r.note as string | null), by: opt(r.by as string | null) }));
  const involved = listBy(t.incident_employees, "incident_id", (r) => String(r.employee_id));
  const paid = listBy(t.invoice_payments, "invoice_id", (r) => ({ date: String(r.date), amount: num(r.amount), method: r.method as "Bank transfer" | "Cheque" | "Cash", reference: opt(r.reference as string | null) }));
  const catalog = listBy(t.skill_catalog, "category_id", (r) => ({ id: Number(r.id), name: String(r.name) }));

  const payroll: PayrollRecords = {};
  for (const r of t.payroll_entries) {
    const month = String(r.month);
    payroll[month] = { ...payroll[month], [String(r.employee_id)]: { status: r.status as "Pending" | "Approved" | "Paid", approvedOn: opt(r.approved_on as string | null), paidOn: opt(r.paid_on as string | null) } };
  }
  const today = new Date().toLocaleDateString("en-CA");
  const attendanceDays: AttendanceDay[] = t.attendance_records.filter((r) => r.check_in_at)
    .map((r) => ({ employeeId: String(r.employee_id), date: String(r.date), checkInAt: String(r.check_in_at), checkOutAt: (r.check_out_at as string) ?? null }));
  const mine = attendanceDays.find((a) => a.employeeId === user.employeeId && a.date === today);

  return {
    employees,
    departments: t.departments.map((r) => ({ name: String(r.name), head: (r.head as string) ?? "", headcount: num(r.headcount), budget: num(r.budget), status: String(r.status) })),
    leaves, employeeLeave,
    wfhRequests: t.wfh_requests.map((r) => ({ id: Number(r.id), employeeId: String(r.employee_id), ...who(r.employee_id), start: String(r.start_date), end: String(r.end_date), reason: (r.reason as string) ?? "", status: r.status as WfhRequest["status"], requestedAt: String(r.requested_at) })),
    letterRequests: t.letter_requests.map((r) => ({
      id: Number(r.id), employeeId: String(r.employee_id), ...who(r.employee_id), type: String(r.type), addressedTo: (r.addressed_to as string) ?? "", purpose: (r.purpose as string) ?? "",
      note: opt(r.note as string | null), status: r.status as LetterRequest["status"], requestedAt: String(r.requested_at), decidedOn: opt(r.decided_on as string | null),
      refNo: opt(r.ref_no as string | null), issuedOn: opt(r.issued_on as string | null), hrNote: opt(r.hr_note as string | null), managerReview: reviewFrom(r),
    })),
    serviceRequests: t.service_requests.map((r) => ({
      id: Number(r.id), employeeId: String(r.employee_id), ...who(r.employee_id), type: String(r.type), start: opt(r.start_date as string | null), end: opt(r.end_date as string | null),
      details: (r.details as string) ?? "", attachment: file(r.attachment), status: r.status as ServiceRequest["status"], requestedAt: String(r.requested_at),
      decidedOn: opt(r.decided_on as string | null), hrNote: opt(r.hr_note as string | null), managerReview: reviewFrom(r),
    })),
    serviceOptions: t.service_options.map((r) => ({ id: Number(r.id), name: String(r.name), hint: (r.hint as string) ?? "", dates: !!r.asks_dates, details: !!r.asks_details, hidden: !!r.hidden })),
    overtimeApprovals: t.overtime_approvals.map((r) => ({
      month: String(r.month), employeeId: String(r.employee_id), minutes: num(r.minutes), status: r.status as OvertimeApproval["status"], managerReview: reviewFrom(r),
      decidedBy: opt(r.decided_by as string | null), decidedOn: opt(r.decided_on as string | null), note: opt(r.note as string | null),
      amount: r.amount === null ? undefined : num(r.amount), payMonth: opt(r.pay_month as string | null),
    })),
    timeFixes: t.time_fixes.map((r) => ({
      id: Number(r.id), employeeId: String(r.employee_id), date: String(r.date), recordedIn: r.recorded_in_min as number | null, recordedOut: r.recorded_out_min as number | null,
      location: r.lat === null || r.lat === undefined ? null : { lat: num(r.lat), lng: num(r.lng) }, newIn: num(r.new_in_min), newOut: num(r.new_out_min),
      reason: (r.reason as string) ?? "", status: r.status as TimeFix["status"], requestedAt: String(r.requested_at), byAdmin: !!r.by_admin,
      decidedBy: opt(r.decided_by as string | null), decidedOn: opt(r.decided_on as string | null), note: opt(r.note as string | null), managerReview: reviewFrom(r),
    })),
    announcements: t.announcements.map((r) => ({ id: Number(r.id), title: String(r.title), body: String(r.body), audience: audienceFrom(r) as Announcement["audience"], priority: r.priority as Announcement["priority"], publishedAt: String(r.published_at), author: (r.author as string) ?? "" }))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    notices: t.notices.map((r) => ({
      id: Number(r.id), title: String(r.title), body: (r.body as string) ?? "", time: (r.time_label as string) ?? "", page: (r.page as string) ?? "Dashboard", read: read.has(Number(r.id)),
      audience: audienceFrom(r), createdAt: opt(r.created_at as string | null), fromAnnouncement: !!r.from_announcement, employeeId: opt(r.employee_id as string | null),
      key: opt(r.key as string | null), managerId: opt(r.manager_id as string | null),
    })).sort((a, b) => b.id - a.id),
    projects: t.projects.map((r) => ({
      id: String(r.id), name: String(r.name), client: (r.client as string) ?? "", site: (r.site as string) ?? "", city: (r.city as string) ?? "", type: (r.type as string) ?? "",
      start: (r.start_date as string) ?? "", end: (r.end_date as string) ?? "", status: r.status as Project["status"], supervisorId: opt(r.supervisor_id as string | null),
      backupSupervisorId: opt(r.backup_supervisor_id as string | null), notes: opt(r.notes as string | null), quote: r.quote === null ? undefined : num(r.quote),
    })),
    crew: t.crew_assignments.map((r) => ({ employeeId: String(r.employee_id), projectId: String(r.project_id), since: String(r.since), until: opt(r.until as string | null) })),
    tools: t.tools.map((r) => ({
      id: String(r.id), name: String(r.name), category: (r.category as string) ?? "", serial: (r.serial as string) ?? "", status: r.status as Tool["status"],
      projectId: opt(r.project_id as string | null), employeeId: opt(r.employee_id as string | null), issuedOn: opt(r.issued_on as string | null), dueBack: opt(r.due_back as string | null),
      history: movements.get(String(r.id)) ?? [],
    })),
    incidents: t.incidents.map((r) => ({
      id: Number(r.id), date: String(r.date), time: String(r.time ?? "").slice(0, 5), projectId: (r.project_id as string) ?? "", type: r.type as Incident["type"], severity: r.severity as Incident["severity"],
      employeeIds: involved.get(String(r.id)) ?? [], description: (r.description as string) ?? "", action: (r.action as string) ?? "", status: r.status as Incident["status"],
      reportedBy: (r.reported_by as string) ?? "", closedOn: opt(r.closed_on as string | null),
    })).sort((a, b) => b.date.localeCompare(a.date)),
    fieldMarks: t.field_marks.map((r) => ({
      date: String(r.date), employeeId: String(r.employee_id), projectId: (r.project_id as string) ?? null, status: r.status as FieldMark["status"],
      checkInAt: opt(r.check_in_at as string | null), checkOutAt: opt(r.check_out_at as string | null),
      location: r.lat === null || r.lat === undefined ? null : { lat: num(r.lat), lng: num(r.lng) }, markedBy: String(r.marked_by), self: !!r.self,
    })),
    skillCatalog: t.skill_categories.map((r) => {
      const skills = catalog.get(String(r.id)) ?? [];
      return { id: Number(r.id), name: String(r.name), skills: skills.map((x) => x.name), skillIds: Object.fromEntries(skills.map((x) => [x.name, x.id])) };
    }),
    claims: t.expense_claims.map((r) => ({
      id: Number(r.id), employeeId: String(r.employee_id), projectId: opt(r.project_id as string | null), date: String(r.date), category: String(r.category), amount: num(r.amount),
      description: (r.description as string) ?? "", receipt: file(r.receipt), status: r.status as ExpenseClaim["status"], submittedAt: String(r.submitted_at),
      decidedOn: opt(r.decided_on as string | null), payMonth: opt(r.pay_month as string | null), note: opt(r.note as string | null), managerReview: reviewFrom(r),
    })).sort((a, b) => b.date.localeCompare(a.date)),
    materials: t.materials.map((r) => ({ id: String(r.id), name: String(r.name), category: (r.category as string) ?? "", unit: (r.unit as string) ?? "", inStore: num(r.in_store), minLevel: num(r.min_level), unitCost: num(r.unit_cost), movements: stock.get(String(r.id)) ?? [] })),
    payroll,
    holidayCal: {
      holidays: t.public_holidays.map((r) => ({ id: Number(r.id), name: String(r.name), start: String(r.start_date), end: String(r.end_date) })),
      ramadan: t.ramadan_periods.map((r) => ({ id: Number(r.id), start: String(r.start_date), end: String(r.end_date), officeStart: num(r.office_start_min), siteStart: num(r.site_start_min) })),
    },
    workHours: settings ? num(settings.work_hours) : DEFAULT_WORK_HOURS,
    company: { name: (settings?.name as string) ?? "", crNumber: (settings?.cr_number as string) ?? "", city: (settings?.city as string) ?? "", payday: num(settings?.payday) || DEFAULT_PAYDAY, paydayHistory: (settings?.payday_history as CompanySettings["paydayHistory"]) ?? [] },
    attendanceDays,
    clientBook: {
      clients: t.clients.map((r) => ({ id: String(r.id), name: String(r.name), contactPerson: (r.contact_person as string) ?? "", phone: (r.phone as string) ?? "", email: (r.email as string) ?? "", city: (r.city as string) ?? "", vatNumber: opt(r.vat_number as string | null), address: opt(r.address as string | null), createdAt: dateOnly(r.created_at) ?? "" })),
      orders: t.purchase_orders.map((r) => ({ id: String(r.id), clientId: String(r.client_id), number: String(r.number), date: String(r.date), description: (r.description as string) ?? "", amount: num(r.amount), projectId: opt(r.project_id as string | null) })),
      invoices: t.invoices.map((r) => ({ id: String(r.id), poId: String(r.po_id), date: String(r.date), dueDate: String(r.due_date), amount: num(r.amount), note: opt(r.note as string | null), payments: paid.get(String(r.id)) ?? [] })),
    },
    contractWorkers: t.contract_workers.map((r) => ({
      id: String(r.id), name: String(r.name), mobile: (r.mobile as string) ?? "", iqamaId: (r.iqama_id as string) ?? "", nationality: (r.nationality as string) ?? "",
      wageBasis: r.wage_basis as ContractWorker["wageBasis"], dayRate: num(r.day_rate), projectId: opt(r.project_id as string | null), managerId: String(r.manager_id),
      addedBy: (r.added_by as string) ?? "", addedOn: String(r.added_on), status: r.status as ContractWorker["status"],
    })),
    contractPayments: t.contract_payments.map((r) => ({
      id: Number(r.id), workerId: String(r.worker_id), from: String(r.from_date), to: String(r.to_date), days: num(r.days), amount: num(r.amount),
      requestedBy: (r.requested_by as string) ?? "", requestedOn: String(r.requested_on), status: r.status as ContractPayment["status"], managerReview: reviewFrom(r),
      decidedBy: opt(r.decided_by as string | null), decidedOn: opt(r.decided_on as string | null), note: opt(r.note as string | null),
    })),
    contractAttendance: t.contract_attendance.map((r) => ({ date: String(r.date), workerId: String(r.worker_id), status: r.status as ContractAttendance["status"], projectId: opt(r.project_id as string | null), markedBy: String(r.marked_by) })),
    vehicles: t.vehicles.map((r) => ({
      id: String(r.id), plate: String(r.plate), make: (r.make as string) ?? "", model: (r.model as string) ?? "", year: num(r.year), type: (r.type as string) ?? "", status: r.status as Vehicle["status"],
      driverId: opt(r.driver_id as string | null), projectId: opt(r.project_id as string | null), registrationExpiry: (r.registration_expiry as string) ?? "",
      insuranceExpiry: (r.insurance_expiry as string) ?? "", odometerKm: r.odometer_km === null ? undefined : num(r.odometer_km), notes: opt(r.notes as string | null),
    })),
    timesheetApprovals: Object.fromEntries(t.timesheet_approvals.map((r) => [String(r.key), String(r.approved_on)])),
    myManager: boss,
    employeeAttendance: mine ? { date: mine.date, checkInAt: mine.checkInAt, checkOutAt: mine.checkOutAt } : null,
  };
}
