import { Activity, IdCard, Banknote, Receipt, UsersRound, HandCoins, Bell, Building2, CalendarDays, CheckCheck, ClipboardList, Clock3, FileBadge, FileText, FolderKanban, GraduationCap, Hammer, HardHat, Laptop, LayoutDashboard, Package, Settings, ShieldAlert, Users, Wallet, Wrench, Handshake } from "lucide-react";
import type { CompanySettings, Employee, Incident, NavGroup, NavItem, Project, SkillLevel, WorkMode } from "./types";

/* Avatar tints from the brand palette */
/* Soft blues and golds (R, 2026-12-27) */
export const avatarTints = ["#d3e0f8", "#e4ebf8", "#f5e8c3", "#dbe1ec", "#faf2dc"];
/* Older saved colours (previous themes) mapped onto the current palette */
const [t0, t1, t2, t3, t4] = avatarTints;
export const legacyTints: Record<string, string> = {
  "#bbefff": t0, "#befcff": t1, "#fee9d5": t2, "#fce2e0": t3, "#fdfcdc": t4,
  "#f5e7e7": t0, "#ede5d8": t1, "#ddd6d2": t2, "#ebd0ce": t3, "#e7d9da": t4,
  "#ceddd1": t0, "#d0dae0": t1, "#dfe4dc": t2, "#b6cdc8": t3, "#d1e0e1": t4,
  "#e0e7ff": t0, "#fce7f3": t1, "#fef3c7": t2, "#d1fae5": t3, "#ede9fe": t4, "#e0f2fe": t0,
  "#e8effb": t0, "#f5eaf1": t1, "#f8eee1": t2, "#e9f2ed": t3, "#f2eafa": t4, "#e6eff6": t0,
};

export const DEFAULT_PAYDAY = 27;
/** Company details used on payslips, letters and forms. They come from the database: the app shell sets them once per render. */
export const company: CompanySettings = { name: "", crNumber: "", city: "", payday: DEFAULT_PAYDAY, paydayHistory: [] };
export const setCompany = (details: CompanySettings) => { Object.assign(company, details); };

/** Saudi health insurers offered in the forms. */
export const insurers = ["Tawuniya", "Bupa Arabia", "Medgulf", "Al Rajhi Takaful", "Walaa Insurance", "Malath Insurance", "GIG Saudi"];
export const workModes: WorkMode[] = ["Site", "Office"];

export const skillLevels: SkillLevel[] = ["Beginner", "Intermediate", "Advanced"];
/** Document types offered in the forms (anything else can be typed under "Other"). */
export const documentTypes = ["Iqama", "Passport", "Work visa", "Driving licence", "Medical fitness", "Safety training", "Other"];
/** Categories of the shared files on Work → Documents. */
export const companyDocumentCategories = ["Policy", "Form", "Procedure", "Safety", "Template", "Other"];
/** Days before expiry that a document starts showing as "Expiring soon" (red/amber: renew now). */
export const EXPIRY_WARNING_DAYS = 30;
/** Days before expiry of the early "Renew soon" reminder (yellow), so HR can start an Iqama renewal before government fines apply. */
export const EXPIRY_NOTICE_DAYS = 60;

/** The trades that count as site crew (shown first when assigning crews). */
export const fieldDepartments = ["Lifts & Escalators", "Electrical", "Plumbing", "HVAC", "Civil & Finishing", "Maintenance"];
export const projectTypes = ["New construction", "Fit-out & finishing", "MEP installation", "Civil works", "Lifts & escalators", "Maintenance contract", "Repair"];
export const projectStatuses: Project["status"][] = ["Planned", "Active", "On hold", "Completed"];

export const toolCategories = ["Power tools", "Lifting & rigging", "Measuring", "Electrical testing", "Welding", "Safety gear", "Access equipment"];
export const toolConditions = ["Good", "Needs service", "Damaged", "Lost"];
export const incidentTypes: Incident["type"][] = ["Accident", "Near miss", "Unsafe condition", "First aid", "Missing tool", "Site issue"];
/** An empty record for a signed-in person who has no employee record yet: only what the sign-in itself tells us. */
export const blankEmployee = (person: Pick<Employee, "id" | "name" | "email" | "initials">): Employee => ({
  ...person, department: "", role: "", status: "Active", color: avatarTints[0], phone: "", extension: "", workMode: "Office",
  salary: { basic: 0, housing: 0, transport: 0, other: 0 }, insurance: { provider: "", insuredCompany: "" }, skills: [], certificates: [], documents: [], details: {}, dependents: [],
});

/** Pages hidden from the admin menu for now (R, 2026-12-03: Tasks was template sample data). The office staff portal still shows them. */
export const adminHiddenPages = ["Tasks"];
/**
 * Work from home is switched off for now (R, 2026-12-27). Set this to true to bring it back in every portal.
 * Only the page and its links, badge and notices are hidden: the code, saved requests and approved days are kept.
 */
export const WFH_ENABLED: boolean = false;
/** Pages switched off in every portal: no menu item, search result, shortcut, badge or notice. */
export const disabledPages: string[] = WFH_ENABLED ? [] : ["Work from home"];
/**
 * HR portal (R, 2026-12-05): the admin pages for people only. No payroll, salaries, finance, projects or company settings;
 * Settings shows just public holidays and Ramadan. Admin still sees everything.
 */
export const hrNavLabels = ["Dashboard", "Employees", "Attendance", "Leave management", "Work from home", "Service requests", "Employee documents", "Documents", "Announcements", "Settings"];
/**
 * Manager portal (R, 2026-12-08): their team's details, first approval of the team's leave, letters and claims,
 * and site work (projects, crew, skills, tools). No payroll, salaries, finance or company settings.
 */
export const managerNavLabels = ["Dashboard", "My team", "Contract workers", "Attendance", "Leave management", "Service requests", "Expense claims", "Projects", "Crew assignment", "Skills", "Tools & equipment", "Documents", "Announcements"];
export const employeeNavLabels = ["Dashboard", "Attendance", "Leave management", "Work from home", "Service requests", "My salary", "My skills", "Tasks", "Documents", "Announcements"];

export const navGroups: NavGroup[] = [
  { title: "Overview", items: [{ label: "Dashboard", icon: LayoutDashboard }, { label: "Reports", icon: Activity }] },
  { title: "People", items: [{ label: "Employees", icon: Users }, { label: "My team", icon: UsersRound, managerOnly: true }, { label: "Contract workers", icon: IdCard, count: "contract" }, { label: "Employee documents", icon: FileBadge, count: "docs" }, { label: "Departments", icon: Building2 }, { label: "Attendance", icon: Clock3, count: "attendance" }, { label: "Leave management", icon: CalendarDays, count: "leave" }, { label: "Work from home", icon: Laptop, count: "wfh" }, { label: "Service requests", icon: ClipboardList, count: "services" }, { label: "Expense claims", icon: Receipt, count: "claims", managerOnly: true }, { label: "My salary", icon: Banknote, employeeOnly: true }, { label: "My skills", icon: GraduationCap, employeeOnly: true }] },
  { title: "Sites", items: [
    { label: "Projects", icon: FolderKanban }, { label: "Crew assignment", icon: HardHat },
    { label: "Skills", icon: Wrench }, { label: "Tools & equipment", icon: Hammer },
    { label: "Safety & incidents", icon: ShieldAlert, count: "incidents" },
  ] },
  { title: "Work", items: [{ label: "Tasks", icon: CheckCheck }, { label: "Documents", icon: FileText }, { label: "Announcements", icon: Bell }] },
  { title: "Operations", items: [{ label: "Clients", icon: Handshake }, { label: "Assets", icon: Package }, { label: "Finance", icon: Wallet, count: "claims" }, { label: "Payroll", icon: HandCoins }] },
  { title: "System", items: [{ label: "Settings", icon: Settings }] },
];
export const nav: NavItem[] = navGroups.flatMap((group) => group.items);

export const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const toneByStatus: Record<string, string> = {
  Active: "success", Approved: "success", Completed: "success", Published: "success", "In stock": "success", Present: "success", "Checked in": "success", Everyone: "success",
  Pending: "warning", "Low stock": "warning", Late: "warning", "On leave": "warning", Medium: "warning", Important: "warning", Department: "warning",
  Rejected: "danger", Overdue: "danger", High: "danger", Restricted: "danger",
  "In progress": "info", "Workday complete": "info", Normal: "info",
  "On site": "info", "Off site": "violet",
  "Out of stock": "danger", Received: "success", Returned: "neutral",
  Absent: "danger", "Not in yet": "neutral", "No record": "neutral", "In store": "success", Issued: "info", "Under repair": "warning", Lost: "danger",
  Open: "warning", Closed: "neutral", Accident: "danger", "Near miss": "warning", "Unsafe condition": "warning", "First aid": "info", Low: "neutral",
  Good: "success", "Needs service": "warning", Damaged: "danger", "Not approved": "neutral",
  Expired: "danger", "Expiring soon": "warning", "Renew soon": "caution", Valid: "success", Planned: "info", "On hold": "warning", Unassigned: "neutral", Assigned: "success",
  "No check-out": "warning", "With manager": "warning", "Manager approved": "info", Admin: "info", Ended: "neutral", "Half day": "warning", "Not marked": "neutral", Daily: "info", Weekly: "info", Monthly: "info", Manager: "violet", "Site worker": "success", "Office staff": "neutral", "In use": "info", Available: "success", "Under maintenance": "warning",
  "Partly paid": "info", Unpaid: "neutral", "Remote work": "violet", Remote: "violet", Office: "info", Site: "success", Paid: "success", Leave: "warning", Working: "success", Inactive: "neutral", Beginner: "neutral", Intermediate: "info", Advanced: "success",
  Invited: "warning", "Link not used yet": "warning", "Switched off": "danger",
};

export const pageDescriptions: Record<string, string> = {
  Employees: "Manage your people, profiles, and employee records.",
  Departments: "Organize teams and department leads.",
  Attendance: "Who is in today, with check-in times, hours, overtime (OT) and history. Open By site to see each site's crew against the 7:00 AM shift.",
  "Leave management": "Review requests and keep time off moving smoothly.",
  Tasks: "Plan work, assign owners, and track what is moving.",
  Projects: "Every site you are working on: client, type of work, quote, supervisor and crew.",
  "Crew assignment": "Who is working at which site. Assign, move or free up workers in one place.",
  Skills: "Who can do what.",
  "Tools & equipment": "What was issued to which site or worker, what came back, and what is overdue.",
  "Safety & incidents": "Log accidents, near misses and unsafe conditions at each site, and track what was done.",
  "Employee documents": `Iqama, passport, visa, licence, Qiwa contract, medical insurance and dependents' Iqama expiry dates. Anything expiring within ${EXPIRY_NOTICE_DAYS} days is flagged, and within ${EXPIRY_WARNING_DAYS} days it turns urgent.`,
  Documents: "Company files such as policies and forms, to view or download.",
  Assets: "Company vehicles and site materials: who drives what, when papers expire, and what stock is running low.",
  Clients: "Your clients, the purchase orders they place, the invoices raised on each PO, and what is paid and still due.",
  Finance: "Expense claims from site staff, salary payments by month, and what each project costs.",
  Payroll: "Each person's salary for the month: approve it, then mark it paid. Approved expense claims are added in.",
  Announcements: "Share updates with the people who need them.",
  Reports: "Manpower per site and labour cost per project. Every table exports to CSV.",
  "My salary": "Your monthly pay, how it is split up, and your payslips.",
  "Work from home": "Request days to work remotely and track their approval.",
  "Service requests": "Visas, Iqama, passport, GOSI, benefits, business trips and HR letters. Approved letters download as a PDF.",
  "My team": "All site workers: their details, documents, skills and the site they are on.",
  "Contract workers": "Temporary workers on site, paid a day rate with no overtime. Each payment needs the manager's approval, then Admin's.",
  "Expense claims": "Bills your team paid for the job. Approve them here first; Admin then gives the final approval.",
  "My profile": "Everything on your record, and your reporting line.",
  "My skills": "Keep your skills and certificates up to date so the company knows what you can do.",
  Settings: "Set up your workspace and organization preferences.",
};

/** Columns rendered as status badges in module tables. */
export const badgeColumns = ["Status", "Priority", "Access"];
