import type { LucideIcon } from "lucide-react";

export type WorkMode = "Site" | "Office";
/** Monthly package in SAR. */
export type SalaryPackage = { basic: number; housing: number; transport: number; other: number };
export type Insurance = { provider: string; insuredCompany: string };
export type SkillLevel = "Beginner" | "Intermediate" | "Advanced";
export type Skill = { id: number; name: string; level: SkillLevel };
/** A certificate can carry a link, an uploaded file (kept as a data URL in this browser), or both. */
/** A file kept in this browser as a data URL (certificates, leave attachments). */
export type StoredFile = { name: string; type: string; dataUrl: string };
export type Certificate = { id: number; name: string; issuer: string; issued: string; link?: string; file?: StoredFile };
/** An ID or permit with an expiry date (Iqama, passport, visa, licence…). `expires` is yyyy-mm-dd. */
export type WorkerDocument = { id: number; type: string; number: string; expires: string; file?: StoredFile };
/** Extra HR fields from the client's "Employee Detail" sheet. Dates are yyyy-mm-dd. */
export type EmployeeDetails = Partial<Record<
  | "fatherName" | "nationality" | "dob" | "gender" | "maritalStatus" | "education" | "homeAddress"
  | "gosiStart" | "qiwaStart" | "qiwaEnd" | "visaType" | "manager" | "workLocation" | "sponsor" | "profession"
  | "hireDate" | "lastWorkingDate" | "insuranceNo" | "insuranceClass" | "insuranceStart" | "insuranceExpiry"
  | "endOfService" | "bankName" | "iban" | "costCenter" | "religion", string>>;
/** A family member on the employee's sponsorship or insurance (the "Dependents" sheet). */
export type Dependent = {
  id: number; category: string; name: string; relation: string; gender: string; iqamaNo: string; iqamaExpiry: string; dob: string;
  insuranceCompany: string; insuranceNo: string; insuranceClass: string; insuranceStart: string; insuranceExpiry: string;
};
export type Employee = {
  id: string; name: string; email: string; department: string; role: string; status: string; initials: string; color: string;
  phone: string; extension: string; workMode: WorkMode; salary: SalaryPackage; insurance: Insurance;
  skills: Skill[]; certificates: Certificate[]; documents: WorkerDocument[];
  details?: EmployeeDetails; dependents?: Dependent[];
  /** The Manager portal account that approves this person's leave, letters and claims before Admin does. */
  managerId?: string;
  /** Which portal this person signs in to (R, 2026-12-08): chosen first when Admin adds them. */
  accountType?: AccountType;
  /** Managers only: the Admin account (its employeeId) they report to. Any Admin can be chosen. */
  reportsToAdmin?: string;
};
export type AccountType = "Admin" | "Manager" | "Site worker";
/**
 * The first step of a request from someone who has a manager: the manager approves or rejects it,
 * and only a manager-approved request goes on to Admin / HR for the final decision.
 */
export type ManagerReview = { managerId: string; status: "Pending" | "Approved" | "Rejected"; by?: string; on?: string; note?: string };
export type ProjectStatus = "Planned" | "Active" | "On hold" | "Completed";
/** A job at one site (construction, fit-out, MEP, lifts, maintenance or repair). Dates are yyyy-mm-dd. */
export type Project = {
  id: string; name: string; client: string; site: string; city: string; type: string;
  start: string; end: string; status: ProjectStatus; supervisorId?: string; backupSupervisorId?: string; notes?: string;
  /** What the client was quoted for the whole job, in SAR. Finance compares what has been spent against it. */
  quote?: number;
};
/**
 * One worker on one project from `since` (yyyy-mm-dd). `until` is set when they leave the site (first day not there),
 * so timesheets keep the history. A worker has at most one open assignment (no `until`) at a time.
 */
export type CrewAssignment = { employeeId: string; projectId: string; since: string; until?: string };

export type ToolStatus = "In store" | "Issued" | "Under repair" | "Lost";
/** One issue or return of a tool. */
export type ToolMovement = { id: number; kind: "Issued" | "Returned"; date: string; projectId?: string; employeeId?: string; condition?: string; note?: string };
export type Tool = { id: string; name: string; category: string; serial: string; status: ToolStatus; projectId?: string; employeeId?: string; issuedOn?: string; dueBack?: string; history: ToolMovement[] };

export type IncidentType = "Accident" | "Near miss" | "Unsafe condition" | "First aid" | "Missing tool" | "Site issue";
/**
 * Real site attendance from the worker and supervisor portals: a worker's own check-in/out, or a supervisor
 * marking them present or absent. It counts for that person and day on every attendance page.
 */
export type FieldMark = {
  date: string; employeeId: string; projectId: string | null; status: "Present" | "Absent";
  checkInAt?: string; checkOutAt?: string; location?: { lat: number; lng: number } | null; markedBy: string; self: boolean;
};
/**
 * A correction to one day's check-in and check-out (minutes after midnight). `recordedIn` / `recordedOut` keep what was
 * recorded before it. The worker asks, the manager approves, then Admin; `byAdmin` marks one Admin made directly.
 */
export type TimeFix = {
  id: number; employeeId: string; date: string; recordedIn: number | null; recordedOut: number | null; location?: { lat: number; lng: number } | null;
  newIn: number; newOut: number; reason: string; status: "Pending" | "Approved" | "Rejected"; requestedAt: string; byAdmin?: boolean;
  decidedBy?: string; decidedOn?: string; note?: string; managerReview?: ManagerReview;
};
/**
 * A worker's bill for something they paid for the job (fuel, a small part, a taxi to site…).
 * Approved claims are paid back with the salary of `payMonth` (yyyy-mm); they show as Paid once that payroll is paid.
 */
export type ExpenseClaim = {
  id: number; employeeId: string; projectId?: string; date: string; category: string; amount: number; description: string;
  receipt?: StoredFile; status: "Pending" | "Approved" | "Rejected"; submittedAt: string; decidedOn?: string; payMonth?: string; note?: string;
  managerReview?: ManagerReview;
};
/** One person's salary for one month. Months without a saved entry use the default (paid on payday once it has passed). */
export type PayrollEntry = { status: "Pending" | "Approved" | "Paid"; approvedOn?: string; paidOn?: string };
/**
 * One person's overtime for one month (yyyy-mm), in minutes, approved once by the manager and then by Admin.
 * Admin's approval sets `amount` (SAR) and `payMonth`, the salary it is paid with.
 */
export type OvertimeApproval = {
  month: string; employeeId: string; minutes: number; status: "Pending" | "Approved" | "Rejected"; managerReview?: ManagerReview;
  decidedBy?: string; decidedOn?: string; note?: string; amount?: number; payMonth?: string;
};
/** month (yyyy-mm) → employee id → entry */
export type PayrollRecords = Record<string, Record<string, PayrollEntry>>;
/** Site materials that get used up (lift parts, pipes, cable, AC gas, cement…). */
export type MaterialMovement = { id: number; kind: "Received" | "Issued" | "Returned"; date: string; qty: number; projectId?: string; note?: string; by?: string };
export type Material = { id: string; name: string; category: string; unit: string; inStore: number; minLevel: number; unitCost: number; movements: MaterialMovement[] };
export type Incident = {
  id: number; date: string; time: string; projectId: string; type: IncidentType; severity: "Low" | "Medium" | "High";
  employeeIds: string[]; description: string; action: string; status: "Open" | "Closed"; reportedBy: string; closedOn?: string;
};
/** Fields an admin fills in when adding a team member. */
export type NewEmployee = Pick<Employee, "name" | "department" | "role" | "phone" | "extension" | "workMode" | "salary" | "insurance" | "managerId" | "accountType" | "reportsToAdmin"> & { skills?: Skill[]; details?: EmployeeDetails; dependents?: Dependent[]; documents?: WorkerDocument[];
  /** Set when Admin also creates their sign-in: by an email invitation (sent to `email`), or by a link to pass on. `email` is also kept on their record. */
  login?: "email" | "link"; email?: string };
/** A group of skills on Skills and in the Add employee form (admins can add skills). */
/** A skill group and its skills. `id` and `skillIds` (by skill name) are their database ids. */
export type SkillCategory = { id: number; name: string; skills: string[]; skillIds: Record<string, number> };
/** "hr" uses the admin portal with only the people pages (no payroll, salaries, projects or company settings). */
/** "manager" approves their team's requests first and runs projects, crews, skills and tools. */
export type UserRole = "admin" | "hr" | "manager" | "employee" | "supervisor" | "worker";
/** The signed-in person. */
export type DemoUser = { email: string; name: string; role: UserRole; department: string; jobTitle: string; initials: string; employeeId: string };
/** `id` links an employee's own request to the admin's copy; `late` = sick leave filed after the fact. */
export type Leave = { name: string; kind: string; dates: string; initials: string; color: string; status: string; id?: number; late?: boolean; reason?: string; attachment?: StoredFile; start?: string; end?: string; employeeId?: string; managerReview?: ManagerReview };
export type PersonalLeave = { kind: string; dates: string; status: string; id?: number; start?: string; end?: string; late?: boolean; reason?: string; attachment?: StoredFile; managerReview?: ManagerReview };
/** Who a notice or announcement is for: admins only, everyone, or a list of departments. */
export type Audience = "admin" | "everyone" | string[];
/** `employeeId` targets one employee (e.g. "your WFH request was approved"). */
/** `key` marks an automatic reminder (e.g. a document expiry stage) so the same one is never sent twice. */
/** `managerId` sends it only to that manager (a request from their team waiting for them). */
export type InboxNotice = { id: number; title: string; body: string; time: string; page: string; read: boolean; audience?: Audience; createdAt?: string; fromAnnouncement?: boolean; employeeId?: string; key?: string; managerId?: string };
/** A Saudi public holiday (one day or a range, yyyy-mm-dd). Nobody is marked absent and no leave is counted on these days. */
export type PublicHoliday = { id: number; name: string; start: string; end: string };
/**
 * Ramadan for one year (yyyy-mm-dd). Saudi labour law limits Muslim employees to 6 hours a day,
 * so attendance and late marks use these start times (minutes after midnight) and a 6-hour day.
 */
export type RamadanPeriod = { id: number; start: string; end: string; officeStart: number; siteStart: number };
/** The official calendar admins keep up to date in Settings (Eid dates follow the moon, so they are editable). */
export type HolidayCalendar = { holidays: PublicHoliday[]; ramadan: RamadanPeriod[] };
export type Department = { name: string; head: string; headcount: number; budget: number; status: string };
/** A file the company shares on Work → Documents (R, 2026-12-27). The file itself is in private storage at `filePath`. */
export type CompanyDocument = { id: string; title: string; category: string; audience: "everyone" | string[]; filePath: string; fileName: string; fileType: string; fileSize: number; updatedAt: string };
export type Announcement = { id: number; title: string; body: string; audience: "everyone" | string[]; priority: "Normal" | "Important"; publishedAt: string; author: string };
export type EmployeeAttendance = { date: string; checkInAt: string; checkOutAt: string | null };
/** A saved office check-in: whose it is, and the times. */
export type AttendanceDay = EmployeeAttendance & { employeeId: string };
/** Company details, kept in the database and shown on payslips, letters, profiles and Settings. */
/** `payday` (1 to 31) is the current setting. `paydayHistory`, oldest first, keeps the payday of earlier months: each applies to months up to and including `until` (yyyy-mm). `opensBefore` is set only where overtime approval did not open the usual two days before payday (negative = after it). */
export type CompanySettings = { name: string; crNumber: string; city: string; payday: number; paydayHistory: { until: string; payday: number; opensBefore?: number }[] };
/** `count` names which pending-items badge (if any) the menu item shows. */
export type NavItem = { label: string; icon: LucideIcon; count?: "leave" | "wfh" | "services" | "docs" | "incidents" | "claims" | "contract" | "attendance"; employeeOnly?: boolean; managerOnly?: boolean };
export type WfhRequest = { id: number; employeeId: string; name: string; initials: string; color: string; start: string; end: string; reason: string; status: "Pending" | "Approved" | "Rejected"; requestedAt: string };
/** An office employee's request for an HR letter (salary certificate, NOC…). `refNo` and `issuedOn` are set when HR approves it. */
export type LetterRequest = {
  id: number; employeeId: string; name: string; initials: string; color: string;
  type: string; addressedTo: string; purpose: string; note?: string;
  status: "Pending" | "Approved" | "Rejected"; requestedAt: string; decidedOn?: string; refNo?: string; issuedOn?: string; hrNote?: string;
  managerReview?: ManagerReview;
};
/** One thing employees can ask for (Admin manages the list). `dates` / `details` are what the employee must fill in. */
export type ServiceOption = { id: number; name: string; hint: string; dates: boolean; details: boolean; hidden: boolean };
/** An employee's request for one of the service options. `type` is the option's name when it was sent; dates are yyyy-mm-dd. */
export type ServiceRequest = {
  id: number; employeeId: string; name: string; initials: string; color: string;
  type: string; start?: string; end?: string; details: string; attachment?: StoredFile;
  status: "Pending" | "Approved" | "Rejected"; requestedAt: string; decidedOn?: string; hrNote?: string;
  managerReview?: ManagerReview;
};
export type NavGroup = { title: string; items: NavItem[] };
export type Dataset = { columns: string[]; rows: string[][] };
/** "admin" is the built-in administrator profile card. */
export type ProfileTarget = Employee | "admin";

/** How a contract worker is paid (R, 2026-12-08). Always a per-day rate; no overtime. */
export type WageBasis = "Daily" | "Weekly" | "Monthly";
/** A temporary worker on a site, added by a manager. Not an employee: no portal sign-in, no OT. */
export type ContractWorker = {
  id: string; name: string; mobile: string; iqamaId: string; nationality: string;
  wageBasis: WageBasis; dayRate: number; projectId?: string; managerId: string; addedBy: string; addedOn: string; status: "Active" | "Ended";
};
/** A payment to a contract worker: approved by the manager first, then by Admin. */
export type ContractPayment = {
  id: number; workerId: string; from: string; to: string; days: number; amount: number; requestedBy: string; requestedOn: string;
  status: "Pending" | "Approved" | "Rejected"; managerReview?: ManagerReview; decidedBy?: string; decidedOn?: string; note?: string;
};
/** One day of a contract worker, marked by a manager (R, 2026-12-08). Half day pays half the day rate. */
export type ContractAttendanceStatus = "Present" | "Half day" | "Absent";
export type ContractAttendance = { date: string; workerId: string; status: ContractAttendanceStatus; projectId?: string; markedBy: string };
/** A company vehicle, tracked on the Assets page (R, 2026-12-08). Expiry dates are yyyy-mm-dd. */
export type VehicleStatus = "In use" | "Available" | "Under maintenance";
export type Vehicle = {
  id: string; plate: string; make: string; model: string; year: number; type: string; status: VehicleStatus;
  driverId?: string; projectId?: string; registrationExpiry: string; insuranceExpiry: string; odometerKm?: number; notes?: string;
};
