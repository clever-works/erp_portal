import { Activity, IdCard, Banknote, Receipt, UsersRound, HandCoins, Bell, Building2, CalendarDays, CheckCheck, Clock3, FileBadge, FileSignature, FileText, FolderKanban, GraduationCap, Hammer, HardHat, Laptop, LayoutDashboard, Package, Settings, ShieldAlert, Users, Wallet, Wrench, Handshake } from "lucide-react";
import type { Announcement, Certificate, CrewAssignment, Dataset, Department, DemoUser, Dependent, Employee, EmployeeDetails, Incident, InboxNotice, Insurance, Leave, NavGroup, NavItem, PersonalLeave, Project, SalaryPackage, Skill, SkillCategory, SkillLevel, Tool, WfhRequest, WorkMode } from "./types";

/* Avatar tints from the brand palette */
export const avatarTints = ["#bbefff", "#befcff", "#fee9d5", "#fce2e0", "#fdfcdc"];
/* Older saved colours (previous themes) mapped onto the current palette */
const [t0, t1, t2, t3, t4] = avatarTints;
export const legacyTints: Record<string, string> = {
  "#f5e7e7": t0, "#ede5d8": t1, "#ddd6d2": t2, "#ebd0ce": t3, "#e7d9da": t4,
  "#ceddd1": t0, "#d0dae0": t1, "#dfe4dc": t2, "#b6cdc8": t3, "#d1e0e1": t4,
  "#e0e7ff": t0, "#fce7f3": t1, "#fef3c7": t2, "#d1fae5": t3, "#ede9fe": t4, "#e0f2fe": t0,
  "#e8effb": t0, "#f5eaf1": t1, "#f8eee1": t2, "#e9f2ed": t3, "#f2eafa": t4, "#e6eff6": t0,
};

export const seedNotices: InboxNotice[] = [
  { id: 1, title: "Leave requests need review", body: "Yahya and 2 others are waiting for approval.", time: "10 min ago", page: "Leave management", read: false, audience: "admin" },
  { id: 2, title: "Project milestone coming up", body: "Website redesign is due for review this Friday.", time: "1 hour ago", page: "Projects", read: false, audience: "everyone" },
  { id: 3, title: "Attendance needs attention", body: "6 team members arrived after the scheduled start.", time: "Today", page: "Attendance", read: false, audience: "admin" },
  { id: 4, title: "Q4 all-hands meeting", body: "Join us Thursday at 10:00 AM in the main hall.", time: "Yesterday", page: "Announcements", read: true, audience: "everyone" },
];

export const seedDepartments: Department[] = [
  { name: "Lifts & Escalators", head: "CleversSupervisor", headcount: 38, budget: 1450000, status: "Active" },
  { name: "Electrical", head: "Rashid", headcount: 34, budget: 980000, status: "Active" },
  { name: "Plumbing", head: "Salim", headcount: 26, budget: 640000, status: "Active" },
  { name: "HVAC", head: "Shafeeq", headcount: 30, budget: 920000, status: "Active" },
  { name: "Civil & Finishing", head: "Riyas", headcount: 42, budget: 1100000, status: "Active" },
  { name: "Maintenance", head: "—", headcount: 22, budget: 760000, status: "Active" },
  { name: "Projects", head: "Mansoor", headcount: 11, budget: 620000, status: "Active" },
  { name: "Operations", head: "CleversAdmin", headcount: 14, budget: 380000, status: "Active" },
  { name: "Human Resources", head: "Yahya", headcount: 8, budget: 260000, status: "Active" },
  { name: "Finance", head: "Ashik", headcount: 7, budget: 240000, status: "Active" },
  { name: "IT", head: "Ashraf", headcount: 3, budget: 180000, status: "Active" },
];
/** Departments from the old sample data (office-company style), dropped when saved data is upgraded. */
export const retiredDepartments = ["Engineering", "Design", "Marketing", "Sales", "Installation"];

export const seedAnnouncements: Announcement[] = [
  { id: 4, title: "Q4 all-hands meeting", body: "Join us Thursday at 10:00 AM in the main hall. We'll review Q4 results and share plans for next year.", audience: "everyone", priority: "Important", publishedAt: "2026-10-22T09:00:00", author: "CleversAdmin" },
  { id: 3, title: "Open enrollment starts soon", body: "Benefits and medical insurance enrollment opens next week. Check your family members' details before then.", audience: "everyone", priority: "Normal", publishedAt: "2026-10-18T09:00:00", author: "CleversAdmin" },
  { id: 2, title: "Toolbox talk: working at height", body: "Sunday 6:45 AM at each site before the shift. Bring your harness for the inspection. Supervisors, send the signed attendance sheet to HR.", audience: ["Lifts & Escalators", "Civil & Finishing"], priority: "Normal", publishedAt: "2026-10-16T09:00:00", author: "CleversAdmin" },
];

/** Company details used on payslips and as the default insured company. */
/** Older demo company names, replaced on load in saved data. */
export const legacyCompanyNames = ["Acme Arabia Trading Co.", "Acme Corporation"];
export const company = { name: "Bcore", crNumber: "1010 456 789", city: "Riyadh, Saudi Arabia", payday: 27 };

/** Saudi health insurers offered in the forms. */
export const insurers = ["Tawuniya", "Bupa Arabia", "Medgulf", "Al Rajhi Takaful", "Walaa Insurance", "Malath Insurance", "GIG Saudi"];
export const workModes: WorkMode[] = ["Site", "Office"];

const pay = (basic: number, other: number): SalaryPackage => ({ basic, housing: basic * 0.25, transport: basic * 0.1, other });
const insured = (provider: string): Insurance => ({ provider, insuredCompany: company.name });

export const skillLevels: SkillLevel[] = ["Beginner", "Intermediate", "Advanced"];
/** Suggestions shown while typing a skill (anything else can be typed too). */
/** Site trades (shown on Skills and offered first when adding a skill to a field worker). */
/** Skill categories for field and IT staff. "General" skills fit any worker. Admins can add skills (saved in the browser). */
export const seedSkillCategories: SkillCategory[] = [
  { name: "Lifts", skills: ["Lift installation", "Controller programming"] },
  { name: "Electrical", skills: ["Electrical wiring"] },
  { name: "Plumbing", skills: ["Plumbing"] },
  { name: "HVAC", skills: ["AC installation", "AC servicing"] },
  { name: "Civil & Finishing", skills: ["Carpentry", "Masonry", "Painting", "Scaffolding"] },
  { name: "Rigging & Welding", skills: ["Rigging", "Welding"] },
  { name: "IT & Networking", skills: ["Networking & cabling", "CCTV & security systems", "IT support", "Data center work"] },
  { name: "General", skills: ["Maintenance & servicing", "Safety supervision"] },
];
export const trades = seedSkillCategories.flatMap((c) => c.skills);
export const skillSuggestions = ["Lift installation", "Electrical wiring", "Plumbing", "AC installation", "AC servicing", "Carpentry", "Masonry", "Painting", "Welding", "Rigging", "Scaffolding", "Controller programming", "Maintenance & servicing", "Safety supervision", "Pipe fitting", "Refrigeration", "Tiling", "Plastering", "Gypsum works", "Steel fixing", "Panel wiring", "Fire alarm systems", "Hydraulics", "Driving (heavy vehicle)", "AutoCAD", "MEP coordination", "Quantity surveying", "Project management", "Excel", "Power BI", "IT support", "Networking", "Accounting", "IFRS", "Zakat and VAT", "Payroll", "Recruitment", "Labour law (KSA)", "Procurement", "Arabic", "English", "Hindi / Urdu"];

let nextTalentId = 1;
const sk = (name: string, level: SkillLevel): Skill => ({ id: nextTalentId++, name, level });
const cert = (name: string, issuer: string, issued: string, link?: string): Certificate => ({ id: nextTalentId++, name, issuer, issued, link });

/** Demo skills and certificates per employee id. */
const seedTalent: Record<string, { skills: Skill[]; certificates: Certificate[] }> = {
  "EMP-1060": { skills: [sk("Safety supervision", "Advanced"), sk("Lift installation", "Advanced"), sk("Rigging", "Advanced"), sk("Controller programming", "Intermediate")], certificates: [cert("OSHA 30-Hour Construction", "OSHA", "2024-02-10")] },
  "EMP-1061": { skills: [sk("Lift installation", "Advanced"), sk("Controller programming", "Intermediate"), sk("Rigging", "Intermediate")], certificates: [] },
  "EMP-1062": { skills: [sk("Plumbing", "Advanced"), sk("Welding", "Beginner")], certificates: [] },
  "EMP-1063": { skills: [sk("Electrical wiring", "Advanced"), sk("Controller programming", "Intermediate")], certificates: [cert("SEC Electrician Licence", "Saudi Electricity Company", "2023-08-01")] },
  "EMP-1064": { skills: [sk("Carpentry", "Advanced"), sk("Painting", "Intermediate"), sk("Scaffolding", "Beginner")], certificates: [] },
  "EMP-1065": { skills: [sk("AC installation", "Advanced"), sk("AC servicing", "Advanced"), sk("Electrical wiring", "Beginner")], certificates: [cert("EPA 608 Universal", "US EPA", "2022-04-18")] },
  "EMP-1066": { skills: [sk("Maintenance & servicing", "Intermediate"), sk("AC servicing", "Beginner"), sk("Plumbing", "Beginner")], certificates: [] },
  "EMP-1050": { skills: [sk("Procurement", "Intermediate"), sk("Excel", "Intermediate"), sk("Project management", "Beginner")], certificates: [] },
  "EMP-1048": { skills: [sk("Accounting", "Advanced"), sk("Excel", "Advanced"), sk("Zakat and VAT", "Intermediate"), sk("Power BI", "Beginner")], certificates: [cert("SOCPA Fellowship", "SOCPA", "2023-06-14")] },
  "EMP-1046": { skills: [sk("Document control", "Advanced"), sk("Excel", "Advanced"), sk("AutoCAD", "Beginner")], certificates: [] },
  "EMP-1042": { skills: [sk("Masonry", "Advanced"), sk("Painting", "Intermediate"), sk("Scaffolding", "Intermediate"), sk("Safety supervision", "Intermediate")], certificates: [cert("OSHA 10-Hour Construction", "OSHA", "2023-03-05")] },
  "EMP-1038": { skills: [sk("MEP coordination", "Advanced"), sk("AutoCAD", "Advanced"), sk("Project management", "Advanced"), sk("Quantity surveying", "Intermediate")], certificates: [cert("Saudi Council of Engineers membership", "SCE", "2021-01-20")] },
  "EMP-1035": { skills: [sk("Welding", "Advanced"), sk("Rigging", "Intermediate")], certificates: [cert("AWS Certified Welder", "American Welding Society", "2024-05-09")] },
  "EMP-1029": { skills: [sk("Recruitment", "Advanced"), sk("Labour law (KSA)", "Intermediate"), sk("Payroll", "Intermediate")], certificates: [cert("SHRM-CP", "SHRM", "2022-11-30")] },
  "EMP-1024": { skills: [sk("IT support", "Advanced"), sk("Networking & cabling", "Intermediate"), sk("CCTV & security systems", "Intermediate")], certificates: [cert("CompTIA A+", "CompTIA", "2023-10-02")] },
};
/** yyyy-mm-dd, `n` calendar days from today (negative = past), so demo expiry dates always look current. */
function dayOffset(n: number) {
  const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Document types offered in the forms (anything else can be typed under "Other"). */
export const documentTypes = ["Iqama", "Passport", "Work visa", "Driving licence", "Medical fitness", "Safety training", "Other"];
/** Days before expiry that a document starts showing as "Expiring soon" (red/amber: renew now). */
export const EXPIRY_WARNING_DAYS = 30;
/** Days before expiry of the early "Renew soon" reminder (yellow), so HR can start an Iqama renewal before government fines apply. */
export const EXPIRY_NOTICE_DAYS = 60;

/** Demo documents per employee: [type, number, days until expiry]. Some are expired or close on purpose. */
const seedDocs: Record<string, [string, string, number][]> = {
  "EMP-1060": [["Iqama", "2391 405 118", 210], ["Passport", "P4418207", 900], ["Driving licence", "DL-7730192", 45], ["Safety training", "OSHA-30 #88213", 20]],
  "EMP-1061": [["Iqama", "2417 882 034", -6], ["Passport", "M9021744", 400], ["Medical fitness", "MF-2026-0412", 120], ["Safety training", "OSHA-10 #55102", 160]],
  "EMP-1062": [["Iqama", "2450 117 903", 12], ["Passport", "N3388016", 700], ["Safety training", "OSHA-10 #55188", -20]],
  "EMP-1063": [["Iqama", "2388 640 275", 300], ["Passport", "T5520931", 25], ["Medical fitness", "MF-2026-0377", 8]],
  "EMP-1064": [["Iqama", "2502 913 466", 150], ["Passport", "K1170458", 1200], ["Medical fitness", "MF-2026-0291", -2]],
  "EMP-1065": [["Iqama", "2366 205 781", 27], ["Passport", "R6604127", 600], ["Driving licence", "DL-6612048", 500]],
  "EMP-1066": [["Iqama", "2521 774 309", 90], ["Passport", "J2290318", 350], ["Safety training", "OSHA-10 #55247", 55]],
  "EMP-1050": [["Iqama", "2311 506 842", 60], ["Passport", "L7712093", 820]],
  "EMP-1048": [["Iqama", "2298 431 607", 240], ["Passport", "Z8805416", 1000]],
  "EMP-1046": [["Iqama", "2342 077 915", 45], ["Passport", "V3319582", 540]], // Iqama due in 45 days so the staff demo shows the renewal banner
  "EMP-1038": [["Iqama", "2275 918 340", 18], ["Passport", "C4471065", 760]],
  "EMP-1042": [["Iqama", "2289 334 571", 140], ["Passport", "U2209817", 650]],
  "EMP-1035": [["Iqama", "2433 870 126", 75], ["Passport", "AB5530291", 480]],
  "EMP-1024": [["Iqama", "2398 152 604", 260], ["Passport", "W1180342", 900]],
};
const docsFor = (id: string) => (seedDocs[id] ?? []).map(([type, number, days]) => ({ id: nextTalentId++, type, number, expires: dayOffset(days) }));


/**
 * Demo HR details for the "Employee Detail" sheet columns.
 * [nationality, father's name, date of birth, marital status, education, home address, hire date, manager,
 *  work location, Iqama profession, insurance no, insurance class, bank, IBAN, cost center]
 */
const seedDetailRows: Record<string, [string, string, string, string, string, string, string, string, string, string, string, string, string, string, string]> = {
  "EMP-1060": ["Indian", "Abdul Rahman", "1984-03-12", "Married", "Diploma in Mechanical Engineering", "Al Narjis, Riyadh", "2016-05-10", "Mansoor", "Al Narjis Residential Tower", "Elevator Supervisor", "TAW-4471-0260", "B", "Al Rajhi Bank", "SA03 8000 0000 6080 1016 7519", "CC-110 Lifts"],
  "EMP-1061": ["Pakistani", "Muhammad Akram", "1991-07-04", "Married", "Technical Diploma (Elevators)", "Al Malaz, Riyadh", "2019-02-17", "CleversSupervisor", "Al Narjis Residential Tower", "Elevator Technician", "TAW-4471-0261", "C", "Al Rajhi Bank", "SA44 8000 0000 6080 1023 4410", "CC-110 Lifts"],
  "EMP-1062": ["Indian", "Abdul Kareem", "1988-11-21", "Married", "ITI Plumbing", "Al Olaya, Riyadh", "2018-09-02", "CleversSupervisor", "Olaya Business Centre", "Plumber", "TAW-4471-0262", "C", "Bank Albilad", "SA15 1500 0999 1234 5678 0001", "CC-130 Plumbing"],
  "EMP-1063": ["Pakistani", "Ghulam Rasool", "1990-01-30", "Single", "Diploma in Electrical", "Al Sulay, Riyadh", "2020-03-15", "CleversSupervisor", "Olaya Business Centre", "Electrician", "MED-8820-1063", "C", "Riyad Bank", "SA62 2000 0002 4518 9930 1001", "CC-120 Electrical"],
  "EMP-1064": ["Bangladeshi", "Abdul Jalil", "1993-06-18", "Single", "Secondary School", "Al Aziziyah, Riyadh", "2021-08-01", "Riyas", "Al Narjis Residential Tower", "Carpenter", "MED-8820-1064", "C", "Alinma Bank", "SA71 0500 0068 2029 4471 5003", "CC-150 Civil"],
  "EMP-1065": ["Indian", "Mohammed Basheer", "1987-09-09", "Married", "Diploma in Refrigeration & AC", "Al Rawdah, Jeddah", "2017-11-05", "CleversSupervisor", "Al Hamra Mall", "Air Conditioning Technician", "BUP-3390-1065", "C", "Al Rajhi Bank", "SA90 8000 0000 6080 1044 2287", "CC-140 HVAC"],
  "EMP-1066": ["Indian", "Abdul Majeed", "1992-04-25", "Married", "ITI Fitter", "Al Safa, Jeddah", "2020-06-21", "CleversSupervisor", "Al Hamra Mall", "Maintenance Technician", "BUP-3390-1066", "C", "Saudi National Bank (SNB)", "SA27 1000 0000 1234 9876 5402", "CC-160 Maintenance"],
  "EMP-1050": ["Egyptian", "Mahmoud Hassan", "1985-12-02", "Married", "Bachelor of Commerce", "Al Yasmin, Riyadh", "2015-01-11", "CleversAdmin", "Head office, Riyadh", "Operations Coordinator", "MED-8820-1050", "B", "Saudi National Bank (SNB)", "SA81 1000 0000 4455 2190 0304", "CC-200 Operations"],
  "EMP-1048": ["Indian", "Abdul Lateef", "1989-08-14", "Married", "Bachelor of Commerce, CMA", "Al Wurud, Riyadh", "2018-04-08", "CleversAdmin", "Head office, Riyadh", "Accountant", "ART-5521-1048", "B", "Al Rajhi Bank", "SA09 8000 0000 6080 1061 7734", "CC-300 Finance"],
  "EMP-1046": ["Indian", "Abdul Salam", "1994-02-27", "Single", "Diploma in Civil Engineering", "Al Malqa, Riyadh", "2022-01-16", "Mansoor", "Head office, Riyadh", "Document Controller", "TAW-4471-1046", "B", "Riyad Bank", "SA36 2000 0002 4518 7710 2046", "CC-210 Projects"],
  "EMP-1042": ["Indian", "Abdul Kader", "1986-10-05", "Married", "Diploma in Civil Engineering", "Al Narjis, Riyadh", "2017-03-26", "CleversSupervisor", "Al Narjis Residential Tower", "Civil Foreman", "TAW-4471-1042", "B", "Al Rajhi Bank", "SA58 8000 0000 6080 1072 9042", "CC-150 Civil"],
  "EMP-1038": ["Pakistani", "Tariq Mahmood", "1983-05-19", "Married", "B.Sc. Mechanical Engineering", "Hittin, Riyadh", "2014-09-14", "CleversAdmin", "Head office, Riyadh", "Mechanical Engineer", "BUP-3390-1038", "A", "SABB", "SA13 4500 0000 0071 2290 1038", "CC-210 Projects"],
  "EMP-1035": ["Pakistani", "Muhammad Iqbal", "1990-12-08", "Single", "Certified Welder (AWS)", "Al Shifa, Riyadh", "2019-10-20", "CleversSupervisor", "Olaya Business Centre", "Welder", "MED-8820-1035", "C", "Bank Albilad", "SA47 1500 0999 1290 4471 1035", "CC-110 Lifts"],
  "EMP-1029": ["Saudi", "Abdullah Al-Qahtani", "1992-08-03", "Married", "Bachelor of Business Administration (HR)", "Al Sahafa, Riyadh", "2019-05-05", "CleversAdmin", "Head office, Riyadh", "Human Resources Specialist", "TAW-4471-1029", "A", "Saudi National Bank (SNB)", "SA70 1000 0000 7781 3390 1029", "CC-400 HR"],
  "EMP-1024": ["Indian", "Abdul Hameed", "1995-03-16", "Single", "B.Sc. Computer Science", "Al Malaz, Riyadh", "2021-02-07", "Ahmed", "Head office, Riyadh", "Computer Technician", "BUP-3390-1024", "B", "Alinma Bank", "SA22 0500 0068 2033 1104 1024", "CC-500 IT"],
};
const addYears = (iso: string, years: number) => `${Number(iso.slice(0, 4)) + years}${iso.slice(4)}`;
const detailsFor = (id: string): EmployeeDetails | undefined => {
  const row = seedDetailRows[id];
  if (!row) return undefined;
  const [nationality, fatherName, dob, maritalStatus, education, homeAddress, hireDate, manager, workLocation, profession, insuranceNo, insuranceClass, bankName, iban, costCenter] = row;
  const saudi = nationality === "Saudi";
  // Qiwa contracts run two years from the hire date; this shows the current contract's end.
  let qiwaEnd = addYears(hireDate, 2);
  while (qiwaEnd < "2027-01-01") qiwaEnd = addYears(qiwaEnd, 2);
  return {
    fatherName, nationality, dob, gender: "Male", maritalStatus, education, homeAddress,
    gosiStart: hireDate, qiwaStart: hireDate, qiwaEnd, visaType: saudi ? "Saudi national" : "Work visa",
    manager, workLocation, sponsor: saudi ? "—" : company.name, profession, hireDate, lastWorkingDate: "",
    insuranceNo, insuranceClass, insuranceStart: "2026-04-01", insuranceExpiry: "2027-03-31",
    endOfService: "YES", bankName, iban, costCenter,
  };
};

let nextDependentId = 1;
/** [category, name, relation, gender, iqama no, iqama expiry, date of birth, insurance no, class] */
const seedDependentRows: Record<string, [string, string, string, string, string, string, string, string, string][]> = {
  "EMP-1060": [["Spouse", "Shabana", "Wife", "Female", "2391 405 201", "2027-07-01", "1988-06-14", "TAW-4471-0260-1", "B"], ["Children", "Ayaan", "Son", "Male", "2391 405 202", "2027-07-01", "2015-02-09", "TAW-4471-0260-2", "B"]],
  "EMP-1050": [["Spouse", "Mona", "Wife", "Female", "2311 506 911", "2027-02-01", "1990-09-23", "MED-8820-1050-1", "B"], ["Parents", "Fatma", "Mother", "Female", "2311 506 912", "2027-02-01", "1958-01-05", "MED-8820-1050-2", "B"]],
  "EMP-1048": [["Spouse", "Ruksana", "Wife", "Female", "2298 431 711", "2027-08-01", "1993-04-11", "ART-5521-1048-1", "B"]],
  "EMP-1038": [["Spouse", "Ayesha", "Wife", "Female", "2275 918 401", "2026-12-21", "1987-11-30", "BUP-3390-1038-1", "A"], ["Children", "Hamza", "Son", "Male", "2275 918 402", "2026-12-21", "2012-05-17", "BUP-3390-1038-2", "A"], ["Children", "Zainab", "Daughter", "Female", "2275 918 403", "2026-12-21", "2016-08-02", "BUP-3390-1038-3", "A"]],
  "EMP-1065": [["Spouse", "Fathima", "Wife", "Female", "2366 205 840", "2026-12-30", "1991-03-08", "BUP-3390-1065-1", "C"]],
};
const insurerOf: Record<string, string> = { TAW: "Tawuniya", MED: "Medgulf", BUP: "Bupa Arabia", ART: "Al Rajhi Takaful" };
const dependentsFor = (id: string): Dependent[] => (seedDependentRows[id] ?? []).map(([category, name, relation, gender, iqamaNo, iqamaExpiry, dob, insuranceNo, insuranceClass]) => ({
  id: nextDependentId++, category, name, relation, gender, iqamaNo, iqamaExpiry, dob,
  insuranceCompany: insurerOf[insuranceNo.slice(0, 3)] ?? "", insuranceNo, insuranceClass, insuranceStart: "2026-04-01", insuranceExpiry: "2027-03-31",
}));

/** The demo Manager portal account (CleversManager) and the team whose requests it approves first (R, 2026-12-08). */
export const DEMO_MANAGER_ID = "EMP-1070";
/** First password for people Admin adds as a Manager or Site worker (demo sign-in, kept in this browser). */
export const NEW_USER_PASSWORD = "Bcore@123";
export const seedManagerTeam = ["EMP-1060", "EMP-1061", "EMP-1062", "EMP-1063", "EMP-1064", "EMP-1065", "EMP-1066", "EMP-1042", "EMP-1035", "EMP-1046"];
const managerFor = (id: string) => (seedManagerTeam.includes(id) ? { managerId: DEMO_MANAGER_ID } : id === DEMO_MANAGER_ID ? { accountType: "Manager" as const } : {});

const withTalent = (e: Omit<Employee, "skills" | "certificates" | "documents">): Employee => ({ ...e, ...(seedTalent[e.id] ?? { skills: [], certificates: [] }), documents: docsFor(e.id), details: detailsFor(e.id), dependents: dependentsFor(e.id), ...managerFor(e.id) });

export const seedEmployees: Employee[] = ([
  { id: "EMP-1070", name: "CleversManager", email: "cleversmanager@acme.co", department: "Projects", role: "Projects Manager", status: "Active", initials: "MG", color: avatarTints[4], phone: "+966 50 455 7070", extension: "2300", workMode: "Office", salary: pay(18000, 1500), insurance: insured("Bupa Arabia") },
  { id: "EMP-1060", name: "CleversSupervisor", email: "cleverssupervisor@acme.co", department: "Lifts & Escalators", role: "Site Supervisor", status: "Active", initials: "SV", color: avatarTints[0], phone: "+966 50 618 2290", extension: "—", workMode: "Site", salary: pay(9000, 800), insurance: insured("Tawuniya") },
  { id: "EMP-1061", name: "CleversSiteWorker", email: "cleverssiteworker@acme.co", department: "Lifts & Escalators", role: "Lift Technician", status: "Active", initials: "SW", color: avatarTints[1], phone: "+966 53 204 7716", extension: "—", workMode: "Site", salary: pay(5500, 400), insurance: insured("Tawuniya") },
  { id: "EMP-1062", name: "Salim", email: "cleversalim@acme.co", department: "Plumbing", role: "Plumber", status: "Active", initials: "SA", color: avatarTints[2], phone: "+966 54 771 0382", extension: "—", workMode: "Site", salary: pay(4800, 400), insurance: insured("Tawuniya") },
  { id: "EMP-1063", name: "Rashid", email: "cleverrashid@acme.co", department: "Electrical", role: "Electrician", status: "Active", initials: "RA", color: avatarTints[3], phone: "+966 55 390 6624", extension: "—", workMode: "Site", salary: pay(5200, 400), insurance: insured("Medgulf") },
  { id: "EMP-1064", name: "Junaid", email: "cleverjunaid@acme.co", department: "Civil & Finishing", role: "Carpenter", status: "Active", initials: "JU", color: avatarTints[4], phone: "+966 56 118 4053", extension: "—", workMode: "Site", salary: pay(3000, 300), insurance: insured("Medgulf") },
  { id: "EMP-1065", name: "Shafeeq", email: "clevershafeeq@acme.co", department: "HVAC", role: "AC Technician", status: "Active", initials: "SH", color: avatarTints[0], phone: "+966 59 402 8817", extension: "—", workMode: "Site", salary: pay(5500, 400), insurance: insured("Bupa Arabia") },
  { id: "EMP-1066", name: "Noufal", email: "clevernoufal@acme.co", department: "Maintenance", role: "Maintenance Technician", status: "On leave", initials: "NO", color: avatarTints[1], phone: "+966 50 933 1460", extension: "—", workMode: "Site", salary: pay(4500, 300), insurance: insured("Bupa Arabia") },
  { id: "EMP-1050", name: "Ahmed", email: "cleverahmed@acme.co", department: "Operations", role: "Operations Coordinator", status: "Active", initials: "AH", color: avatarTints[2], phone: "+966 50 274 5513", extension: "2108", workMode: "Office", salary: pay(9500, 500), insurance: insured("Medgulf") },
  { id: "EMP-1048", name: "Ashik", email: "cleverashik@acme.co", department: "Finance", role: "Accountant", status: "Active", initials: "AK", color: avatarTints[0], phone: "+966 59 128 6605", extension: "2512", workMode: "Office", salary: pay(10000, 500), insurance: insured("Al Rajhi Takaful") },
  { id: "EMP-1046", name: "CleversStaff", email: "cleversstaff@acme.co", department: "Projects", role: "Document Controller", status: "Active", initials: "ST", color: avatarTints[1], phone: "+966 55 730 4418", extension: "2146", workMode: "Office", salary: pay(9000, 600), insurance: insured("Tawuniya") },
  { id: "EMP-1042", name: "Riyas", email: "cleverriyas@acme.co", department: "Civil & Finishing", role: "Civil Foreman", status: "Active", initials: "RI", color: avatarTints[2], phone: "+966 55 214 7830", extension: "2141", workMode: "Site", salary: pay(7500, 600), insurance: insured("Tawuniya") },
  { id: "EMP-1038", name: "Mansoor", email: "clevermansoor@acme.co", department: "Projects", role: "Project Engineer (MEP)", status: "Active", initials: "MA", color: avatarTints[3], phone: "+966 50 381 2264", extension: "2310", workMode: "Office", salary: pay(16000, 1200), insurance: insured("Bupa Arabia") },
  { id: "EMP-1035", name: "Umar", email: "cleverumar@acme.co", department: "Lifts & Escalators", role: "Welder", status: "Active", initials: "UM", color: avatarTints[4], phone: "+966 54 902 1187", extension: "2420", workMode: "Site", salary: pay(5000, 400), insurance: insured("Medgulf") },
  { id: "EMP-1029", name: "Yahya", email: "cleveryahya@acme.co", department: "Human Resources", role: "HR Specialist", status: "On leave", initials: "YA", color: avatarTints[0], phone: "+966 56 447 3019", extension: "2205", workMode: "Office", salary: pay(11000, 500), insurance: insured("Tawuniya") },
  { id: "EMP-1024", name: "Ashraf", email: "cleverashraf@acme.co", department: "IT", role: "IT Support Engineer", status: "Active", initials: "AF", color: avatarTints[1], phone: "+966 53 610 9952", extension: "2318", workMode: "Office", salary: pay(11000, 600), insurance: insured("Bupa Arabia") },
] as Omit<Employee, "skills" | "certificates" | "documents">[]).map(withTalent);

/** The trades that count as site crew (shown first when assigning crews). */
export const fieldDepartments = ["Lifts & Escalators", "Electrical", "Plumbing", "HVAC", "Civil & Finishing", "Maintenance"];
export const projectTypes = ["New construction", "Fit-out & finishing", "MEP installation", "Civil works", "Lifts & escalators", "Maintenance contract", "Repair"];
export const projectStatuses: Project["status"][] = ["Planned", "Active", "On hold", "Completed"];

export const seedProjects: Project[] = [
  { id: "PRJ-201", quote: 85000, name: "Al Narjis Residential Tower", client: "Al Noor Developments", site: "Al Narjis district, Northern Ring Rd", city: "Riyadh", type: "Lifts & escalators", start: dayOffset(-75), end: dayOffset(40), status: "Active", supervisorId: "EMP-1060", backupSupervisorId: "EMP-1042" },
  { id: "PRJ-202", quote: 40000, name: "Olaya Business Centre", client: "Sahara Real Estate", site: "Olaya St, Al Olaya", city: "Riyadh", type: "MEP installation", start: dayOffset(-30), end: dayOffset(55), status: "Active", supervisorId: "EMP-1060" },
  { id: "PRJ-203", quote: 30000, name: "Al Hamra Mall", client: "Red Sea Retail Co.", site: "Al Hamra, Prince Sultan Rd", city: "Jeddah", type: "Maintenance contract", start: dayOffset(-180), end: dayOffset(185), status: "Active", supervisorId: "EMP-1050", backupSupervisorId: "EMP-1060" },
  { id: "PRJ-204", quote: 60000, name: "Al Malqa Clinic Annex", client: "Care Plus Medical", site: "Al Malqa, Anas Ibn Malik Rd", city: "Riyadh", type: "New construction", start: dayOffset(14), end: dayOffset(120), status: "Planned", supervisorId: "EMP-1060" },
  { id: "PRJ-205", quote: 9500, name: "Corniche Villas", client: "Gulf Shore Homes", site: "Corniche Rd, Al Khobar", city: "Al Khobar", type: "Repair", start: dayOffset(-60), end: dayOffset(-21), status: "Completed", supervisorId: "EMP-1050" },
  { id: "PRJ-206", quote: 70000, name: "Diriyah Boutique Hotel", client: "Heritage Hospitality", site: "At-Turaif, Diriyah", city: "Riyadh", type: "Fit-out & finishing", start: dayOffset(-45), end: dayOffset(90), status: "On hold", notes: "Waiting for the client to approve the interior design." },
];

export const seedCrew: CrewAssignment[] = [
  { employeeId: "EMP-1061", projectId: "PRJ-201", since: dayOffset(-75) },
  { employeeId: "EMP-1064", projectId: "PRJ-201", since: dayOffset(-60) },
  { employeeId: "EMP-1062", projectId: "PRJ-202", since: dayOffset(-30) },
  { employeeId: "EMP-1063", projectId: "PRJ-202", since: dayOffset(-28) },
  { employeeId: "EMP-1065", projectId: "PRJ-203", since: dayOffset(-120) },
  { employeeId: "EMP-1066", projectId: "PRJ-203", since: dayOffset(-90) },
];

export const toolCategories = ["Power tools", "Lifting & rigging", "Measuring", "Electrical testing", "Welding", "Safety gear", "Access equipment"];
export const toolConditions = ["Good", "Needs service", "Damaged", "Lost"];
let nextMove = 1;
const move = (kind: "Issued" | "Returned", days: number, extra: { projectId?: string; employeeId?: string; condition?: string }) => ({ id: nextMove++, kind, date: dayOffset(days), ...extra });
export const seedTools: Tool[] = [
  { id: "TL-001", name: "Chain hoist 2 t", category: "Lifting & rigging", serial: "CH-2T-0418", status: "Issued", projectId: "PRJ-201", employeeId: "EMP-1061", issuedOn: dayOffset(-70), dueBack: dayOffset(40), history: [move("Issued", -70, { projectId: "PRJ-201", employeeId: "EMP-1061" })] },
  { id: "TL-002", name: "Laser plumb line", category: "Measuring", serial: "LP-5521", status: "Issued", projectId: "PRJ-201", employeeId: "EMP-1060", issuedOn: dayOffset(-74), dueBack: dayOffset(-3), history: [move("Issued", -74, { projectId: "PRJ-201", employeeId: "EMP-1060" })] },
  { id: "TL-003", name: "Insulation tester", category: "Electrical testing", serial: "IT-1507", status: "Issued", projectId: "PRJ-202", employeeId: "EMP-1063", issuedOn: dayOffset(-28), dueBack: dayOffset(55), history: [move("Issued", -28, { projectId: "PRJ-202", employeeId: "EMP-1063" })] },
  { id: "TL-004", name: "Hammer drill (SDS)", category: "Power tools", serial: "HD-8830", status: "Issued", projectId: "PRJ-202", employeeId: "EMP-1062", issuedOn: dayOffset(-30), history: [move("Issued", -30, { projectId: "PRJ-202", employeeId: "EMP-1062" })] },
  { id: "TL-005", name: "Full-body harness", category: "Safety gear", serial: "FH-2210", status: "Issued", projectId: "PRJ-201", employeeId: "EMP-1064", issuedOn: dayOffset(-60), history: [move("Issued", -60, { projectId: "PRJ-201", employeeId: "EMP-1064" })] },
  { id: "TL-006", name: "Full-body harness", category: "Safety gear", serial: "FH-2211", status: "In store", history: [move("Issued", -50, { projectId: "PRJ-205", employeeId: "EMP-1062" }), move("Returned", -21, { condition: "Good" })] },
  { id: "TL-007", name: "Arc welding set", category: "Welding", serial: "AW-0093", status: "Under repair", history: [move("Issued", -58, { projectId: "PRJ-205", employeeId: "EMP-1061" }), move("Returned", -21, { condition: "Damaged" })] },
  { id: "TL-008", name: "Mobile scaffold tower", category: "Access equipment", serial: "ST-3001", status: "Issued", projectId: "PRJ-203", issuedOn: dayOffset(-100), history: [move("Issued", -100, { projectId: "PRJ-203" })] },
  { id: "TL-009", name: "Digital multimeter", category: "Electrical testing", serial: "MM-7742", status: "In store", history: [] },
  { id: "TL-010", name: "Cordless impact driver", category: "Power tools", serial: "ID-4406", status: "Lost", history: [move("Issued", -40, { projectId: "PRJ-206", employeeId: "EMP-1064" }), move("Returned", -10, { condition: "Lost" })] },
];

export const incidentTypes: Incident["type"][] = ["Accident", "Near miss", "Unsafe condition", "First aid", "Missing tool", "Site issue"];
export const seedIncidents: Incident[] = [
  { id: 8001, date: dayOffset(-3), time: "10:20", projectId: "PRJ-201", type: "Near miss", severity: "High", employeeIds: ["EMP-1064"], description: "A bracket slipped from the 5th floor landing and fell down the shaft. No one was below.", action: "Stopped work in the shaft; toolbox talk on securing parts; added a toe board at landings.", status: "Open", reportedBy: "CleversSupervisor" },
  { id: 8002, date: dayOffset(-12), time: "14:05", projectId: "PRJ-202", type: "First aid", severity: "Low", employeeIds: ["EMP-1062"], description: "Small cut on the hand while cutting guide rail brackets.", action: "Cleaned and dressed on site. Reminded crew to wear cut-resistant gloves.", status: "Closed", reportedBy: "CleversSupervisor", closedOn: dayOffset(-12) },
  { id: 8003, date: dayOffset(-26), time: "09:40", projectId: "PRJ-203", type: "Unsafe condition", severity: "Medium", employeeIds: [], description: "Machine room door left unlocked and no warning sign.", action: "Lock fitted, sign posted, mall facilities team informed.", status: "Closed", reportedBy: "Shafeeq", closedOn: dayOffset(-24) },
  { id: 8004, date: dayOffset(-47), time: "11:15", projectId: "PRJ-205", type: "Accident", severity: "Medium", employeeIds: ["EMP-1061"], description: "Twisted ankle stepping off the car top during a repair.", action: "Clinic visit, 2 days rest. Added a step to the car-top access routine.", status: "Closed", reportedBy: "Ahmed", closedOn: dayOffset(-44) },
];

function migrateWorkMode(mode: string | undefined, department: string): WorkMode {
  if (mode === "Site" || mode === "Office") return mode;
  return fieldDepartments.includes(department) ? "Site" : "Office";
}

/** Fills in fields that older saved employees (or quick-added ones) don't have yet. */
/** Every login and work email starts with "clever" (R, 2026-12-03); older saved emails are upgraded with this. */
export const cleverEmail = (email: string) => (email.endsWith("@acme.co") && !email.startsWith("clever") ? `clever${email}` : email);

export function withEmployeeDefaults(person: Partial<Employee> & Pick<Employee, "id" | "name">): Employee {
  const seed = seedEmployees.find((entry) => entry.id === person.id);
  return {
    email: `clever${person.name.toLowerCase().replace(/\s+/g, ".")}@acme.co`, department: "Operations", role: "Team member", status: "Active", initials: person.name.slice(0, 2).toUpperCase(), color: avatarTints[0],
    phone: "—", extension: "—", salary: { basic: 0, housing: 0, transport: 0, other: 0 }, insurance: insured("Tawuniya"),
    skills: [], certificates: [], documents: [],
    ...seed,
    ...person,
    ...(seed && !person.salary ? { salary: seed.salary } : {}),
    // Field workers saved before trades were added get their demo trades.
    ...(seed && (!person.skills || (person.skills.length === 0 && fieldDepartments.includes(seed.department))) ? { skills: seed.skills } : {}),
    ...(seed && !person.certificates ? { certificates: seed.certificates } : {}),
    ...(!person.documents ? { documents: seed?.documents ?? [] } : {}),
    // Saved before the Employee Detail sheet fields (Dec 2026): add the demo details, dependents and any missing Iqama/passport.
    ...(seed && !person.details ? {
      details: seed.details, dependents: seed.dependents ?? [],
      documents: [...(person.documents ?? []), ...(seed.documents ?? []).filter((d) => !(person.documents ?? []).some((own) => own.type === d.type))],
    } : {}),
    // The company was renamed to Bcore (Dec 2026): update the sponsor and insured company in saved data.
    ...(person.details?.sponsor && legacyCompanyNames.includes(person.details.sponsor) ? { details: { ...person.details, sponsor: company.name } } : {}),
    ...(person.insurance && legacyCompanyNames.includes(person.insurance.insuredCompany) ? { insurance: { ...person.insurance, insuredCompany: company.name } } : {}),
    // Older saved work modes (Office/Remote, On site/Off site): field crews become Site, everyone else Office.
    workMode: migrateWorkMode(person.workMode, person.department ?? seed?.department ?? "Operations"),
  } as Employee;
}

/**
 * Every leave request the admin sees. CleversStaff's requests share their id with seedPersonalLeave,
 * so approving one here updates the employee's own history too.
 */
export const seedLeaves: Leave[] = [
  { id: 7101, start: "2026-12-07", end: "2026-12-09", name: "Yahya", kind: "Annual leave", dates: "Dec 7 – 9, 2026", initials: "YA", color: avatarTints[3], status: "Pending", reason: "Family wedding in Jeddah." },
  { id: 7002, start: "2026-12-03", end: "2026-12-03", name: "CleversStaff", kind: "Personal day", dates: "Dec 3, 2026", initials: "ST", color: avatarTints[1], status: "Pending", reason: "Moving to a new apartment." },
  { id: 7102, start: "2026-11-24", end: "2026-11-24", name: "Ashraf", kind: "Sick leave", dates: "Nov 24, 2026", initials: "AF", color: avatarTints[4], status: "Pending", reason: "Fever; doctor advised one day of rest.", late: true },
  { id: 7103, start: "2026-12-14", end: "2026-12-17", name: "Ashik", kind: "Annual leave", dates: "Dec 14 – 17, 2026", initials: "AK", color: avatarTints[0], status: "Pending", reason: "Umrah trip with family." },
  { id: 7001, start: "2026-11-17", end: "2026-11-19", name: "CleversStaff", kind: "Annual leave", dates: "Nov 17 – 19, 2026", initials: "ST", color: avatarTints[1], status: "Approved", reason: "Short holiday with family." },
  { id: 7104, start: "2026-11-02", end: "2026-11-05", name: "Mansoor", kind: "Annual leave", dates: "Nov 2 – 5, 2026", initials: "MA", color: avatarTints[3], status: "Approved", reason: "Visiting family in Riyadh." },
  { id: 7105, start: "2026-10-22", end: "2026-10-22", name: "Umar", kind: "Personal day", dates: "Oct 22, 2026", initials: "UM", color: avatarTints[2], status: "Rejected", reason: "Car registration renewal; clashed with the campaign launch." },
];

/** Earlier demo names, so data already saved in the browser is renamed on load. */
export const legacyPeople: Record<string, { name: string; email: string; initials: string }> = {
  "Alex Rivera": { name: "CleversAdmin", email: "cleversadmin@acme.co", initials: "AD" },
  "Jamie Chen": { name: "CleversStaff", email: "cleversstaff@acme.co", initials: "ST" },
  "Olivia Rhye": { name: "Riyas", email: "cleverriyas@acme.co", initials: "RI" },
  "Phoenix Baker": { name: "Mansoor", email: "clevermansoor@acme.co", initials: "MA" },
  "Lana Steiner": { name: "Umar", email: "cleverumar@acme.co", initials: "UM" },
  "Demi Wilkinson": { name: "Yahya", email: "cleveryahya@acme.co", initials: "YA" },
  "Candice Wu": { name: "Ashraf", email: "cleverashraf@acme.co", initials: "AF" },
  "Natali Craig": { name: "Ashik", email: "cleverashik@acme.co", initials: "AK" },
  "Kamar": { name: "CleversAdmin", email: "cleversadmin@acme.co", initials: "AD" },
  "Nawas": { name: "CleversStaff", email: "cleversstaff@acme.co", initials: "ST" },
  "Faisal": { name: "CleversSupervisor", email: "cleverssupervisor@acme.co", initials: "SV" },
  "Imran": { name: "CleversSiteWorker", email: "cleverssiteworker@acme.co", initials: "SW" },
  "CleversAdmin": { name: "CleversAdmin", email: "cleversadmin@acme.co", initials: "AD" }, // saved data renamed before migratePerson runs: fixes the initials
  "CleversStaff": { name: "CleversStaff", email: "cleversstaff@acme.co", initials: "ST" }, // saved data renamed before migratePerson runs: fixes the initials
  "CleversSupervisor": { name: "CleversSupervisor", email: "cleverssupervisor@acme.co", initials: "SV" }, // saved data renamed before migratePerson runs: fixes the initials
  "CleversSiteWorker": { name: "CleversSiteWorker", email: "cleverssiteworker@acme.co", initials: "SW" }, // saved data renamed before migratePerson runs: fixes the initials
  "Adhmed": { name: "Ahmed", email: "cleverahmed@acme.co", initials: "AH" },
};
/** Exact saved values to rename once (names, sign-in emails, initials stay with migratePerson). */
export const renamedDemoPeople: [string, string][] = [
  ["Kamar", "CleversAdmin"], ["Nawas", "CleversStaff"], ["Faisal", "CleversSupervisor"], ["Imran", "CleversSiteWorker"],
  ["cleveradmin@acme.co", "cleversadmin@acme.co"], ["clevernawas@acme.co", "cleversstaff@acme.co"], ["cleverfaisal@acme.co", "cleverssupervisor@acme.co"], ["cleverimran@acme.co", "cleverssiteworker@acme.co"],
];
/** Old demo sign-ins → current ones, so someone already signed in stays signed in. Logins gained a "clever" prefix, then the four demo accounts became CleversAdmin / Staff / Supervisor / SiteWorker (R, 2026-12-03). */
export const legacyLogins: Record<string, string> = { "jamie.chen@acme.co": "cleversstaff@acme.co", "admin@acme.co": "cleversadmin@acme.co", "nawas@acme.co": "cleversstaff@acme.co", "faisal@acme.co": "cleverssupervisor@acme.co", "imran@acme.co": "cleverssiteworker@acme.co",
  "cleveradmin@acme.co": "cleversadmin@acme.co", "clevernawas@acme.co": "cleversstaff@acme.co", "cleverfaisal@acme.co": "cleverssupervisor@acme.co", "cleverimran@acme.co": "cleverssiteworker@acme.co" };

/** Demo work-from-home requests (dates relative to today so they always look current). */
/** yyyy-mm-dd for the n-th Sat–Thu workday from today (negative = in the past). */
function workday(n: number) {
  const d = new Date(); const step = n >= 0 ? 1 : -1; let left = Math.abs(n);
  while (left > 0) { d.setDate(d.getDate() + step); if (d.getDay() !== 5) left--; }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function seedWfhRequests(): WfhRequest[] {
  return [
    { id: 9001, employeeId: "EMP-1050", name: "Ahmed", initials: "AH", color: avatarTints[2], start: workday(2), end: workday(3), reason: "Waiting for a furniture delivery at home.", status: "Pending", requestedAt: new Date().toISOString() },
    { id: 9002, employeeId: "EMP-1048", name: "Ashik", initials: "AK", color: avatarTints[0], start: workday(5), end: workday(5), reason: "Focus day to close the month-end reports.", status: "Pending", requestedAt: new Date().toISOString() },
    { id: 9003, employeeId: "EMP-1038", name: "Mansoor", initials: "MA", color: avatarTints[3], start: workday(-7), end: workday(-6), reason: "Car in for service.", status: "Approved", requestedAt: new Date(Date.now() - 12 * 86400000).toISOString() },
    { id: 9004, employeeId: "EMP-1046", name: "CleversStaff", initials: "ST", color: avatarTints[1], start: workday(-11), end: workday(-11), reason: "Doctor's appointment in the morning.", status: "Approved", requestedAt: new Date(Date.now() - 18 * 86400000).toISOString() },
  ];
}

export const seedPersonalLeave: PersonalLeave[] = [
  { id: 7001, kind: "Annual leave", dates: "Nov 17 – 19, 2026", start: "2026-11-17", end: "2026-11-19", status: "Approved", reason: "Short holiday with family." },
  { id: 7002, kind: "Personal day", dates: "Dec 3, 2026", start: "2026-12-03", end: "2026-12-03", status: "Pending", reason: "Moving to a new apartment." },
  { kind: "Sick leave", dates: "Sep 8, 2026", start: "2026-09-08", end: "2026-09-08", status: "Approved", reason: "Flu; doctor's note attached." },
  { kind: "Annual leave", dates: "Aug 2 – 6, 2026", start: "2026-08-02", end: "2026-08-06", status: "Rejected", reason: "Summer trip; clashed with the product launch." },
];

/**
 * Sign-in accounts. HR, office staff and supervisor logins were removed for now (R, 2026-12-08); their portals stay in the code.
 * People Admin adds as a Manager or Site worker can also sign in, with NEW_USER_PASSWORD (see accountFor).
 */
export const demoUsers: DemoUser[] = [
  { email: "cleversadmin@acme.co", password: "CleversAdmin123!", name: "CleversAdmin", role: "admin", department: "Operations", jobTitle: "Super Admin", initials: "AD", employeeId: "EMP-1001" },
  { email: "cleversmanager@acme.co", password: "CleversManager123!", name: "CleversManager", role: "manager", department: "Projects", jobTitle: "Projects Manager", initials: "MG", employeeId: "EMP-1070" },
  { email: "cleverssiteworker@acme.co", password: "CleversSiteWorker123!", name: "CleversSiteWorker", role: "worker", department: "Lifts & Escalators", jobTitle: "Lift Technician", initials: "SW", employeeId: "EMP-1061" },
];


/** Pages hidden from the admin menu for now (R, 2026-12-03: Tasks was template sample data). The office staff portal still shows them. */
export const adminHiddenPages = ["Tasks"];
/**
 * HR portal (R, 2026-12-05): the admin pages for people only. No payroll, salaries, finance, projects or company settings;
 * Settings shows just public holidays and Ramadan. Admin still sees everything.
 */
export const hrNavLabels = ["Dashboard", "Employees", "Attendance", "Leave management", "Work from home", "Letter requests", "Employee documents", "Announcements", "Settings"];
/**
 * Manager portal (R, 2026-12-08): their team's details, first approval of the team's leave, letters and claims,
 * and site work (projects, crew, skills, tools). No payroll, salaries, finance or company settings.
 */
export const managerNavLabels = ["Dashboard", "My team", "Contract workers", "Attendance", "Leave management", "Letter requests", "Expense claims", "Projects", "Crew assignment", "Skills", "Tools & equipment", "Announcements"];
export const employeeNavLabels = ["Dashboard", "Attendance", "Leave management", "Work from home", "Letter requests", "My salary", "My skills", "Tasks", "Documents", "Announcements"];

export const navGroups: NavGroup[] = [
  { title: "Overview", items: [{ label: "Dashboard", icon: LayoutDashboard }, { label: "Reports", icon: Activity }] },
  { title: "People", items: [{ label: "Employees", icon: Users }, { label: "My team", icon: UsersRound, managerOnly: true }, { label: "Contract workers", icon: IdCard, count: "contract" }, { label: "Employee documents", icon: FileBadge, count: "docs" }, { label: "Departments", icon: Building2 }, { label: "Attendance", icon: Clock3 }, { label: "Leave management", icon: CalendarDays, count: "leave" }, { label: "Work from home", icon: Laptop, count: "wfh" }, { label: "Letter requests", icon: FileSignature, count: "letters" }, { label: "Expense claims", icon: Receipt, count: "claims", managerOnly: true }, { label: "My salary", icon: Banknote, employeeOnly: true }, { label: "My skills", icon: GraduationCap, employeeOnly: true }] },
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

export const taskData = [
  { name: "Q4 brand guidelines", group: "Design team", done: 72, status: "In progress" },
  { name: "Mobile app redesign", group: "Product team", done: 48, status: "In progress" },
  { name: "October payroll review", group: "Finance team", done: 100, status: "Completed" },
  { name: "Website accessibility audit", group: "Engineering", done: 23, status: "In progress" },
];

export const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const headcountThisYear = [34, 49, 42, 61, 53, 68, 57, 76, 62, 83, 73, 94];
export const headcountLastYear = [25, 38, 31, 48, 43, 56, 49, 64, 55, 73, 65, 82];
/** Headcount per month as % of a 300-person scale, by year (Workforce overview chart). */
export const headcountByYear: Record<number, number[]> = {
  2026: headcountThisYear,
  2025: headcountLastYear,
  2024: [18, 24, 22, 30, 29, 36, 33, 41, 39, 47, 45, 52],
  2023: [10, 13, 12, 16, 17, 20, 19, 23, 24, 27, 26, 30],
};

export const toneByStatus: Record<string, string> = {
  Active: "success", Approved: "success", Completed: "success", Published: "success", "In stock": "success", Present: "success", "Checked in": "success", Everyone: "success",
  Pending: "warning", "Low stock": "warning", Late: "warning", "On leave": "warning", Medium: "warning", Important: "warning", Department: "warning",
  Rejected: "danger", Overdue: "danger", High: "danger", Restricted: "danger",
  "In progress": "info", "Workday complete": "info", Normal: "info",
  "On site": "info", "Off site": "violet",
  "Out of stock": "danger", Received: "success", Returned: "neutral",
  Absent: "danger", "Not in yet": "neutral", "In store": "success", Issued: "info", "Under repair": "warning", Lost: "danger",
  Open: "warning", Closed: "neutral", Accident: "danger", "Near miss": "warning", "Unsafe condition": "warning", "First aid": "info", Low: "neutral",
  Good: "success", "Needs service": "warning", Damaged: "danger", "Not approved": "neutral",
  Expired: "danger", "Expiring soon": "warning", "Renew soon": "caution", Valid: "success", Planned: "info", "On hold": "warning", Unassigned: "neutral", Assigned: "success",
  "With manager": "warning", "Manager approved": "info", Admin: "info", Ended: "neutral", "Half day": "warning", "Not marked": "neutral", Daily: "info", Weekly: "info", Monthly: "info", Manager: "violet", "Site worker": "success", "Office staff": "neutral", "In use": "info", Available: "success", "Under maintenance": "warning",
  "Partly paid": "info", Unpaid: "neutral", "Remote work": "violet", Remote: "violet", Office: "info", Site: "success", Paid: "success", Leave: "warning", Working: "success", Inactive: "neutral", Beginner: "neutral", Intermediate: "info", Advanced: "success",
};

export const pageDescriptions: Record<string, string> = {
  Employees: "Manage your people, profiles, and employee records.",
  Departments: "Organize teams, department leads, and budgets.",
  Attendance: "Who is in today, with check-in times, hours, overtime (OT) and history. Open By site to see each site's crew against the 7:00 AM shift.",
  "Leave management": "Review requests and keep time off moving smoothly.",
  Tasks: "Plan work, assign owners, and track what is moving.",
  Projects: "Every site you are working on: client, type of work, quote, supervisor and crew.",
  "Crew assignment": "Who is working at which site. Assign, move or free up workers in one place.",
  Skills: "Who can do what.",
  "Tools & equipment": "What was issued to which site or worker, what came back, and what is overdue.",
  "Safety & incidents": "Log accidents, near misses and unsafe conditions at each site, and track what was done.",
  "Employee documents": `Iqama, passport, visa, licence, Qiwa contract, medical insurance and dependents' Iqama expiry dates. Anything expiring within ${EXPIRY_NOTICE_DAYS} days is flagged, and within ${EXPIRY_WARNING_DAYS} days it turns urgent.`,
  Documents: "Find and organize your team's shared files.",
  Assets: "Company vehicles and site materials: who drives what, when papers expire, and what stock is running low.",
  Clients: "Your clients, the purchase orders they place, the invoices raised on each PO, and what is paid and still due.",
  Finance: "Expense claims from site staff, salary payments by month, and what each project costs.",
  Payroll: "Each person's salary for the month: approve it, then mark it paid. Approved expense claims are added in.",
  Announcements: "Share updates with the people who need them.",
  Reports: "Manpower per site and labour cost per project. Every table exports to CSV.",
  "My salary": "Your monthly pay, how it is split up, and your payslips.",
  "Work from home": "Request days to work remotely and track their approval.",
  "Letter requests": "Salary certificates, experience letters, NOCs and other HR letters. Approved letters download as a PDF.",
  "My team": "All site workers: their details, documents, skills and the site they are on.",
  "Contract workers": "Temporary workers on site, paid a day rate with no overtime. Each payment needs the manager's approval, then Admin's.",
  "Expense claims": "Bills your team paid for the job. Approve them here first; Admin then gives the final approval.",
  "My profile": "Everything on your record, and your reporting line.",
  "My skills": "Keep your skills and certificates up to date so the company knows what you can do.",
  Settings: "Set up your workspace and organization preferences.",
};

export const moduleDatasets: Record<string, Dataset> = {
  Departments: { columns: ["Department", "Department head", "Employees", "Annual budget", "Status"], rows: [["Engineering", "Mansoor", "48", "$1,240,000", "Active"], ["Design", "Riyas", "16", "$420,000", "Active"], ["Marketing", "Umar", "23", "$680,000", "Active"], ["Human Resources", "Yahya", "12", "$320,000", "Active"]] },
  Tasks: { columns: ["Task", "Team", "Due date", "Priority", "Status"], rows: [["Q4 brand guidelines", "Design team", "Oct 28, 2024", "High", "In progress"], ["Mobile app redesign", "Product team", "Nov 04, 2024", "Medium", "In progress"], ["October payroll review", "Finance team", "Oct 24, 2024", "High", "Completed"], ["Website accessibility audit", "Engineering", "Nov 08, 2024", "Low", "In progress"]] },
  Projects: { columns: ["Project", "Owner", "Members", "Deadline", "Progress"], rows: [["Website redesign", "Riyas", "8 members", "Nov 15, 2024", "72%"], ["Mobile app v2", "Mansoor", "12 members", "Dec 04, 2024", "48%"], ["Q4 growth campaign", "Umar", "6 members", "Nov 01, 2024", "85%"]] },
  Documents: { columns: ["Document", "Category", "Last updated", "Owner", "Access"], rows: [["Employee handbook.pdf", "Company", "Oct 18, 2024", "CleversAdmin", "Everyone"], ["Brand guidelines v3.fig", "Design", "Oct 17, 2024", "Riyas", "Department"], ["Q4 budget forecast.xlsx", "Finance", "Oct 16, 2024", "CleversAdmin", "Restricted"]] },
  Assets: { columns: ["Item", "Category", "Warehouse", "In stock", "Status"], rows: [["MacBook Pro 14-inch", "Electronics", "Main office", "12", "In stock"], ["Wireless keyboard", "Accessories", "Main office", "04", "Low stock"], ["USB-C docking station", "Accessories", "Warehouse A", "28", "In stock"]] },
  Finance: { columns: ["Expense", "Category", "Requested by", "Date", "Amount"], rows: [["Design software licenses", "Software", "Riyas", "Oct 22, 2024", "$2,480"], ["Team offsite travel", "Travel", "Mansoor", "Oct 21, 2024", "$1,250"], ["Office supplies", "Operations", "Umar", "Oct 20, 2024", "$384"]] },
  Announcements: { columns: ["Announcement", "Audience", "Published", "Priority", "Status"], rows: [["Q4 all-hands meeting", "Everyone", "Oct 22, 2024", "Important", "Published"], ["Open enrollment starts soon", "Everyone", "Oct 18, 2024", "Normal", "Published"], ["Design team showcase", "Design", "Oct 16, 2024", "Normal", "Published"]] },
  Reports: { columns: ["Report", "Category", "Last generated", "Owner"], rows: [["Headcount overview", "People", "Oct 23, 2024", "CleversAdmin"], ["Attendance summary", "People", "Oct 22, 2024", "CleversAdmin"], ["Department expenses", "Finance", "Oct 20, 2024", "CleversAdmin"]] },
};

export const employeeModuleDatasets: Record<string, Dataset> = {
  Tasks: { columns: ["Task", "Team", "Due date", "Priority", "Status"], rows: [["Design system review", "Design team", "Oct 29, 2024", "High", "In progress"], ["Mobile prototype feedback", "Product team", "Oct 30, 2024", "Medium", "In progress"]] },
  Documents: { columns: ["Document", "Category", "Last updated", "Owner", "Access"], rows: [["Employee handbook.pdf", "Company", "Oct 18, 2024", "People team", "Everyone"], ["Brand guidelines v3.fig", "Design", "Oct 17, 2024", "Riyas", "Department"]] },
  Announcements: moduleDatasets.Announcements,
};

/** Columns rendered as status badges in module tables. */
export const badgeColumns = ["Status", "Priority", "Access"];
