"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Megaphone, Plus } from "lucide-react";
import { NEW_USER_PASSWORD, adminHiddenPages, avatarTints, cleverEmail, demoUsers, disabledPages, employeeNavLabels, hrNavLabels, managerNavLabels, legacyPeople, nav, renamedDemoPeople, navGroups, retiredDepartments, seedAnnouncements, seedCrew, seedDepartments, seedEmployees, seedIncidents, seedLeaves, seedNotices, seedPersonalLeave, seedProjects, seedSkillCategories, seedTools, seedWfhRequests, withEmployeeDefaults } from "@/lib/data";
import type { Announcement, ContractAttendance, ContractPayment, ContractWorker, CrewAssignment, Department, DemoUser, Employee, EmployeeAttendance, ExpenseClaim, FieldMark, Material, PayrollRecords, Vehicle, HolidayCalendar, Incident, InboxNotice, Leave, NewEmployee, PersonalLeave, ProfileTarget, Project, SkillCategory, Tool, WfhRequest, WorkerDocument, LetterRequest, ManagerReview, ServiceOption, ServiceRequest, TimeFix, Timesheet } from "@/lib/types";
import { accountFor, accountTypeOf, awaitingAdmin, awaitingManager, isManager, managerOf, newReview } from "@/lib/approvals";
import MyProfilePage from "@/components/employees/MyProfilePage";
import ManagerDashboard from "@/components/manager/ManagerDashboard";
import ManagerClaimsPanel from "@/components/manager/ManagerClaimsPanel";
import SkillsTradesPanel from "@/components/site/SkillsTradesPanel";
import ToolsPanel from "@/components/site/ToolsPanel";
import ContractWorkersPanel, { type AttendanceMark, type ContractWorkerDraft, type PaymentDraft } from "@/components/contracts/ContractWorkersPanel";
import { nextContractId, seedContractAttendance, seedContractPayments, seedContractWorkers } from "@/lib/contracts";
import SafetyPanel from "@/components/site/SafetyPanel";
import SiteReportsPanel from "@/components/site/SiteReportsPanel";
import InventoryPanel from "@/components/inventory/InventoryPanel";
import { seedVehicles } from "@/lib/vehicles";
import FinancePanel from "@/components/finance/FinancePanel";
import PayrollPanel from "@/components/finance/PayrollPanel";
import { monthLabel, payMonthFor, seedClaims, seedMaterials } from "@/lib/finance";
import { documentAlertCount, documentAlertsFor, documentRows, formatDate, reminderStage, rowLabel, type DocumentRow } from "@/lib/documents";
import ProjectsPanel from "@/components/projects/ProjectsPanel";
import ClientsPanel from "@/components/clients/ClientsPanel";
import { seedClientBook, type ClientBook } from "@/lib/clients";
import AddProjectModal, { type NewProject } from "@/components/projects/AddProjectModal";
import CrewPanel from "@/components/crew/CrewPanel";
import WorkerDocumentsPanel from "@/components/documents/WorkerDocumentsPanel";
import DocumentModal, { type DocumentTarget } from "@/components/documents/DocumentModal";
import { formatRange, remoteOverrides } from "@/lib/wfh";
import { DEFAULT_WORK_HOURS, seedHolidayCalendar, setFieldMarks, setHolidayCalendar, setRemoteDays, setWorkHours } from "@/lib/attendance";
import FieldPortal from "@/components/field/FieldPortal";
import { pushPage, replacePage, setPageHandler, useBackLayer } from "@/lib/backStack";
import type { ClaimDraft, LeaveDraft, ReportDraft } from "@/components/field/WorkerViews";
import { upsertMarks } from "@/components/field/fieldLib";
import WfhRequestsPanel from "@/components/wfh/WfhRequestsPanel";
import MyWfhPanel, { type WfhDraft } from "@/components/wfh/MyWfhPanel";
import { nextRefNo, seedLetterRequests, type LetterDraft } from "@/lib/letters";
import ServiceRequestsPanel from "@/components/services/ServiceRequestsPanel";
import ManagerServicesPanel from "@/components/services/ManagerServicesPanel";
import MyServicesPanel from "@/components/services/MyServicesPanel";
import { isLetter, seedServiceOptions, withLetterOptions, type AnyRequest, type ServiceDraft } from "@/lib/services";
import { audienceLabel, noticeVisibleTo, reaches } from "@/lib/audience";
import AddDepartmentModal from "@/components/departments/AddDepartmentModal";
import AnnouncementComposer, { type AnnouncementDraft } from "@/components/announcements/AnnouncementComposer";
import AnnouncementFeed from "@/components/announcements/AnnouncementFeed";
import { formatAttendanceTime, initialsOf, localDateKey, migratePerson, pageDescription } from "@/lib/utils";
import SalaryPanel from "@/components/payroll/SalaryPanel";
import MySkillsPanel from "@/components/skills/MySkillsPanel";

import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { MobileDrawer, MobileTabBar } from "@/components/layout/MobileNav";
import SectionTabs from "@/components/layout/SectionTabs";
import PageHeader from "@/components/ui/PageHeader";
import Toast from "@/components/ui/Toast";
import LoginScreen from "@/components/auth/LoginScreen";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import EmployeeDashboard from "@/components/dashboard/EmployeeDashboard";
import EmployeeDirectory from "@/components/employees/EmployeeDirectory";
import AddEmployeeModal from "@/components/employees/AddEmployeeModal";
import ProfileModal from "@/components/employees/ProfileModal";
import LeaveRequestsPanel from "@/components/leave/LeaveRequestsPanel";
import EmployeeLeavePanel from "@/components/leave/EmployeeLeavePanel";
import TeamAttendancePanel from "@/components/attendance/TeamAttendancePanel";
import TimeFixesPanel from "@/components/attendance/TimeFixesPanel";
import TimesheetsPanel from "@/components/attendance/TimesheetsPanel";
import { isLocked, monthDays, sheetFor, sheetTotals, withFixes, type TimeFixDraft } from "@/lib/timesheets";
import EmployeeAttendancePanel from "@/components/attendance/EmployeeAttendancePanel";
import SettingsPanel from "@/components/settings/SettingsPanel";
import ResetDataModal from "@/components/settings/ResetDataModal";
import ModulePanel from "@/components/modules/ModulePanel";
import { clearSavedSignIn, supabase } from "@/lib/supabase/client";
import { loadPortalData, savePortalData, type PortalData, type SyncUser } from "@/lib/supabase/sync";
import { clearProfilePhoto, loadProfilePhoto } from "@/lib/supabase/profilePhoto";

/** Old page names (saved notices, browser history) mapped to their current name. */
const renamedPages: Record<string, string> = { "Worker documents": "Employee documents", "Letter requests": "Service requests" };
/** A page that is switched off (disabledPages) opens the Dashboard, e.g. on a back swipe to it. */
const currentPageName = (name: string) => { const current = renamedPages[name] ?? name; return disabledPages.includes(current) ? "Dashboard" : current; };

/*
 * Manager approval step (R, 2026-12-08). Requests from the demo manager's team that were already pending
 * (sample data, or saved before the Manager portal existed) go to that manager first, once (managerV1).
 */
const seedManagerOf = (employeeId?: string) => seedEmployees.find((e) => e.id === employeeId)?.managerId;
const seedLeaveOwner = (leave: Leave) => leave.employeeId ?? seedEmployees.find((e) => e.name === leave.name)?.id;
function routeToManager<T extends { status: string; managerReview?: ManagerReview }>(items: T[], ownerOf: (item: T) => string | undefined): T[] {
  return items.map((item) => {
    const managerId = item.status === "Pending" && !item.managerReview ? seedManagerOf(ownerOf(item)) : undefined;
    return managerId ? { ...item, managerReview: { managerId, status: "Pending" as const } } : item;
  });
}
/** The employee's own copy of a leave request follows the shared one (same id). */
const syncPersonalLeave = (personal: PersonalLeave[], all: Leave[]) => personal.map((p) => { const shared = p.id ? all.find((l) => l.id === p.id) : undefined; return shared?.managerReview ? { ...p, managerReview: shared.managerReview } : p; });
const routedSeedLeaves = () => routeToManager(seedLeaves, seedLeaveOwner);

type SavedState = { employees?: Employee[]; leaves?: Leave[]; dark?: boolean; checkedIn?: boolean; employeeCheckedIn?: boolean; employeeAttendance?: EmployeeAttendance | null; employeeLeave?: PersonalLeave[]; notices?: InboxNotice[]; departments?: Department[]; announcements?: Announcement[]; wfhRequests?: WfhRequest[]; letterRequests?: LetterRequest[]; projects?: Project[]; crew?: CrewAssignment[]; tools?: Tool[]; incidents?: Incident[]; timesheetApprovals?: Record<string, string>; workModeV2?: boolean; sampleV5?: boolean; backupV1?: boolean; quoteV1?: boolean; typesV1?: boolean; namesV1?: boolean; fieldMarks?: FieldMark[]; skillCatalog?: SkillCategory[]; claims?: ExpenseClaim[]; materials?: Material[]; payroll?: PayrollRecords; holidayCalendar?: HolidayCalendar; workHours?: number; clientBook?: ClientBook; expiryDemoV1?: boolean; managerV1?: boolean; contractWorkers?: ContractWorker[]; contractPayments?: ContractPayment[]; contractAttendance?: ContractAttendance[]; vehicles?: Vehicle[]; serviceRequests?: ServiceRequest[]; serviceOptions?: ServiceOption[]; timeFixes?: TimeFix[]; timesheets?: Timesheet[] };

/**
 * App shell: holds the portal state (saved to localStorage), handles sign-in,
 * and decides which page component to show. All UI lives in the imported components.
 */
export default function ERPPortal() {
  /* ---------- state ---------- */
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<DemoUser | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  // Password accepted, but this person turned on two-factor: the sign-in page asks for the code from their app.
  const [codeFor, setCodeFor] = useState<{ userId: string; email: string } | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);

  const [page, setPage] = useState("Dashboard");
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [addingDepartment, setAddingDepartment] = useState(false);
  const [composing, setComposing] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [profileView, setProfileView] = useState<ProfileTarget | null>(null);
  const [departments, setDepartments] = useState(seedDepartments);
  const [announcements, setAnnouncements] = useState(seedAnnouncements);
  const [wfhRequests, setWfhRequests] = useState<WfhRequest[]>(seedWfhRequests);
  const [letterRequests, setLetterRequests] = useState<LetterRequest[]>(() => routeToManager(seedLetterRequests(), (r) => r.employeeId));
  // Service requests (visa, Iqama, GOSI…) and the options employees choose from, which Admin manages.
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [serviceOptions, setServiceOptions] = useState<ServiceOption[]>(seedServiceOptions);
  // Corrections to check-in times, and the monthly timesheets site workers send for approval.
  const [timeFixes, setTimeFixes] = useState<TimeFix[]>([]);
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>(seedProjects);
  const [crew, setCrew] = useState<CrewAssignment[]>(seedCrew);
  const [addingProject, setAddingProject] = useState(false);
  const [documentTarget, setDocumentTarget] = useState<DocumentTarget | null>(null);
  const [tools, setTools] = useState<Tool[]>(seedTools);
  const [contractWorkers, setContractWorkers] = useState<ContractWorker[]>(seedContractWorkers);
  const [contractPayments, setContractPayments] = useState<ContractPayment[]>(seedContractPayments);
  const [contractAttendance, setContractAttendance] = useState<ContractAttendance[]>(seedContractAttendance);
  const [addingContract, setAddingContract] = useState(false);
  const [incidents, setIncidents] = useState<Incident[]>(seedIncidents);
  const [timesheetApprovals, setTimesheetApprovals] = useState<Record<string, string>>({});
  const [addingTool, setAddingTool] = useState(false);
  const [loggingIncident, setLoggingIncident] = useState(false);
  const [fieldMarks, setFieldMarksState] = useState<FieldMark[]>([]);
  const [skillCatalog, setSkillCatalog] = useState<SkillCategory[]>(seedSkillCategories);
  const [claims, setClaims] = useState<ExpenseClaim[]>(() => routeToManager(seedClaims(), (c) => c.employeeId));
  const [materials, setMaterials] = useState<Material[]>(seedMaterials);
  const [payroll, setPayroll] = useState<PayrollRecords>({});
  // Saudi public holidays and Ramadan dates; admins edit them in Settings.
  const [holidayCal, setHolidayCal] = useState<HolidayCalendar>(seedHolidayCalendar);
  // Standard working hours a day for everyone (Admin → Settings). Time worked beyond it is overtime.
  const [workHours, setWorkHoursState] = useState(DEFAULT_WORK_HOURS);
  const [addingMaterial, setAddingMaterial] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>(seedVehicles);
  // Client management (Admin): clients, their purchase orders and the invoices on each PO.
  const [clientBook, setClientBook] = useState<ClientBook>(seedClientBook);
  const [addingClient, setAddingClient] = useState(false);

  const [employees, setEmployees] = useState(seedEmployees);
  const [leaves, setLeaves] = useState<Leave[]>(routedSeedLeaves);
  const [notices, setNotices] = useState(seedNotices);
  const [checkedIn, setCheckedIn] = useState(false);
  const [employeeLeave, setEmployeeLeave] = useState<PersonalLeave[]>(() => syncPersonalLeave(seedPersonalLeave, routedSeedLeaves()));
  const [employeeCheckedIn, setEmployeeCheckedIn] = useState(false);
  const [employeeAttendance, setEmployeeAttendance] = useState<EmployeeAttendance | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  /* ---------- persistence ---------- */
  useEffect(() => {
    try {
      const stored = localStorage.getItem("nexus-erp");
      if (stored) {
        const parsed = JSON.parse(stored) as SavedState;
        // The four demo accounts were renamed CleversAdmin / Staff / Supervisor / SiteWorker (R, 2026-12-03): rename them everywhere in saved data once.
        const state = parsed.namesV1 ? parsed : JSON.parse(renamedDemoPeople.reduce((text, [from, to]) => text.split(`"${from}"`).join(`"${to}"`), stored)) as SavedState;
        if (state.employees) {
          // Rename old demo names, fill in new fields (phone, salary, insurance…), and add new seed people.
          // Work mode became Site / Office (Dec 2026): re-derive it once from the department.
          const resetMode = !state.workModeV2;
          // Sample staff became trades (Dec 2026): give the demo people their new department, job, pay and trades once.
          const upgradeSamples = !state.sampleV5;
          const saved = state.employees.map((person) => {
            const seed = upgradeSamples ? seedEmployees.find((entry) => entry.id === person.id) : undefined;
            const base = seed ? { ...person, department: seed.department, role: seed.role, workMode: seed.workMode, salary: seed.salary, skills: seed.skills, certificates: seed.certificates } : resetMode ? ({ ...person, workMode: undefined } as unknown as Employee) : person;
            const upgraded = withEmployeeDefaults(migratePerson(base, legacyPeople));
            return { ...upgraded, email: cleverEmail(upgraded.email) };
          });
          // Expiry reminders (Dec 2026): the CleversStaff demo Iqama now falls due within 60 days, so the staff banner can be seen. Once only.
          if (!state.expiryDemoV1) {
            const seedStaff = seedEmployees.find((e) => e.id === "EMP-1046");
            saved.forEach((person, i) => { if (person.id === "EMP-1046" && seedStaff) saved[i] = { ...person, documents: (person.documents ?? []).map((doc) => { const seedDoc = seedStaff.documents.find((d) => d.number === doc.number); return seedDoc && doc.type === "Iqama" ? { ...doc, expires: seedDoc.expires } : doc; }) }; });
          }
          const missing = seedEmployees.filter((seed) => !saved.some((person) => person.id === seed.id));
          setEmployees([...missing, ...saved]);
        }
        if (state.leaves) {
          // Older saves held demo requests without ids (so approvals couldn't reach the employee); swap those for the current demo list.
          const tracked = state.leaves.filter((leave) => leave.id).map((leave) => migratePerson(leave, legacyPeople));
          const loaded = tracked.length === state.leaves.length ? tracked : [...tracked, ...seedLeaves.filter((seed) => !tracked.some((leave) => leave.id === seed.id))];
          state.leaves = state.managerV1 ? loaded : routeToManager(loaded, seedLeaveOwner);
          setLeaves(state.leaves);
        }
        const savedTheme = localStorage.getItem("nexus-theme");
        setDark(savedTheme ? savedTheme === "dark" : !!state.dark);
        setCheckedIn(!!state.checkedIn);
        const today = localDateKey(new Date());
        const attendance = state.employeeAttendance ?? (state.employeeCheckedIn ? { date: today, checkInAt: `${today}T09:14:00`, checkOutAt: null } : null);
        setEmployeeAttendance(attendance);
        setEmployeeCheckedIn(!!attendance && attendance.date === today && !attendance.checkOutAt);
        if (state.employeeLeave) {
          // Older saves stored demo requests without real dates; swap those for the current demo requests.
          const dated = state.employeeLeave.filter((leave) => leave.start && leave.end)
            .map((leave) => leave.id ? leave : { ...leave, id: seedPersonalLeave.find((seed) => seed.kind === leave.kind && seed.start === leave.start)?.id });
          const personal = dated.length === state.employeeLeave.length ? dated : [...dated, ...seedPersonalLeave.filter((seed) => !dated.some((leave) => leave.kind === seed.kind && leave.start === seed.start))];
          setEmployeeLeave(state.managerV1 ? personal : syncPersonalLeave(personal, state.leaves ?? routedSeedLeaves()));
        }
        // Add departments that were introduced after the data was saved (e.g. Installation, Maintenance).
        // Sample upgrade also drops the old office-style departments (Design, Marketing…).
        if (state.departments) {
          const kept = state.sampleV5 ? state.departments : state.departments.filter((dept) => !retiredDepartments.includes(dept.name));
          setDepartments([...kept, ...seedDepartments.filter((seed) => !kept.some((dept) => dept.name === seed.name))]);
        }
        // Backup supervisors arrived with the site portals: copy them onto saved demo projects once.
        if (state.projects) setProjects((state.backupV1 ? state.projects : state.projects.map((p) => ({ ...p, backupSupervisorId: p.backupSupervisorId ?? seedProjects.find((seed) => seed.id === p.id)?.backupSupervisorId })))
          // Quotes were added later: sample projects get their sample quote once (quoteV1).
          .map((p) => { const seed = seedProjects.find((s) => s.id === p.id); return !state.quoteV1 && seed ? { ...p, quote: seed.quote } : p; })
          // Projects are no longer lift-only (R): sample projects get their new type of work once (typesV1).
          .map((p) => { const seed = seedProjects.find((s) => s.id === p.id); return !state.typesV1 && seed ? { ...p, type: seed.type, notes: seed.notes } : p; }));
        if (state.fieldMarks) setFieldMarksState(state.fieldMarks);
        if (state.skillCatalog) setSkillCatalog(state.skillCatalog);
        if (state.crew) setCrew(state.crew);
        if (state.tools) setTools(state.tools);
        if (state.contractWorkers) setContractWorkers(state.contractWorkers);
        if (state.contractPayments) setContractPayments(state.contractPayments);
        if (state.contractAttendance) setContractAttendance(state.contractAttendance);
        if (state.incidents) setIncidents(state.incidents);
        // Timesheets used to be approved a whole month at a time; approvals are now per person ("yyyy-mm|EMP-…").
        if (state.timesheetApprovals) setTimesheetApprovals(Object.fromEntries(Object.entries(state.timesheetApprovals).filter(([key]) => key.includes("|"))));
        if (state.claims) setClaims(state.managerV1 ? state.claims : routeToManager(state.claims, (c) => c.employeeId));
        if (state.materials) setMaterials(state.materials);
        if (state.vehicles) setVehicles(state.vehicles);
        if (state.serviceRequests) setServiceRequests(state.serviceRequests);
        if (state.serviceOptions) setServiceOptions(withLetterOptions(state.serviceOptions));
        if (state.timeFixes) setTimeFixes(state.timeFixes);
        if (state.timesheets) setTimesheets(state.timesheets);
        if (state.payroll) setPayroll(state.payroll);
        if (state.holidayCalendar) setHolidayCal(state.holidayCalendar);
        if (state.workHours) setWorkHoursState(state.workHours);
        if (state.clientBook) setClientBook(state.clientBook);
        if (state.announcements) setAnnouncements(state.sampleV5 ? state.announcements : state.announcements.map((a) => seedAnnouncements.find((seed) => seed.id === a.id && a.title === "Design team showcase") ?? a));
        if (state.wfhRequests) setWfhRequests(state.sampleV5 ? state.wfhRequests : state.wfhRequests.map((r) => (r.id === 9001 && r.employeeId === "EMP-1042" ? seedWfhRequests().find((seed) => seed.id === 9001) ?? r : r)));
        if (state.letterRequests) setLetterRequests(state.managerV1 ? state.letterRequests : routeToManager(state.letterRequests, (r) => r.employeeId));
        if (state.notices) setNotices(state.notices.map((notice) => ({ ...notice, body: Object.entries(legacyPeople).reduce((body, [oldName, person]) => body.replaceAll(oldName, person.name), notice.body) })));
      } else {
        setDark(localStorage.getItem("nexus-theme") === "dark");
      }
    } catch { /* use demo defaults */ } finally { setHydrated(true); }
    // Opening the portal always starts at the sign-in page (R, 2026-12-26): no saved sign-in is restored.
    clearSavedSignIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Supabase database (R, 2026-12-13) ---------- */
  // The last state written to (or read from) the database; changes are compared against it so only edits are saved.
  const dbSnapshot = useRef<PortalData | null>(null);
  const dbUser = useRef<SyncUser | null>(null);
  const portalData: PortalData = { employees, departments, leaves, employeeLeave, wfhRequests, letterRequests, announcements, notices, projects, crew, tools, incidents, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, timesheetApprovals, employeeAttendance, serviceRequests, serviceOptions, timeFixes, timesheets };
  const applyPortalData = (d: PortalData) => {
    setEmployees(d.employees); setDepartments(d.departments); setLeaves(d.leaves); setEmployeeLeave(d.employeeLeave); setWfhRequests(d.wfhRequests);
    setLetterRequests(d.letterRequests); setAnnouncements(d.announcements); setNotices(d.notices); setProjects(d.projects); setCrew(d.crew); setTools(d.tools);
    setIncidents(d.incidents); setFieldMarksState(d.fieldMarks); setSkillCatalog(d.skillCatalog); setClaims(d.claims); setMaterials(d.materials); setPayroll(d.payroll);
    setHolidayCal(d.holidayCal); setWorkHoursState(d.workHours); setClientBook(d.clientBook); setContractWorkers(d.contractWorkers); setContractPayments(d.contractPayments);
    setContractAttendance(d.contractAttendance); setVehicles(d.vehicles); setTimesheetApprovals(d.timesheetApprovals);
    // Without the service request tables in the database, this browser's own copy stays.
    if (d.serviceRequests) setServiceRequests(d.serviceRequests);
    if (d.serviceOptions) setServiceOptions(d.serviceOptions);
    if (d.timeFixes) setTimeFixes(d.timeFixes);
    if (d.timesheets) setTimesheets(d.timesheets);
    setEmployeeAttendance(d.employeeAttendance); setEmployeeCheckedIn(!!d.employeeAttendance && !d.employeeAttendance.checkOutAt);
  };
  /** Signs in with the Supabase login: reads the person's role, then loads everything they are allowed to see. */
  async function connectSupabase(userId: string, email: string): Promise<string | null> {
    if (!supabase) return "Supabase is not set up.";
    const { data: level, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError) return "The database is not responding yet. Wait a minute and try again.";
    if (level.nextLevel === "aal2" && level.currentLevel !== "aal2") { setCodeFor({ userId, email }); return null; }
    const { data: profile, error } = await supabase.from("profiles").select("role, employee_id").eq("user_id", userId).maybeSingle();
    if (error || !profile) { await supabase.auth.signOut(); return "This login has no portal access yet. Ask Admin to set it up."; }
    const user: SyncUser = { userId, employeeId: profile.employee_id ?? undefined };
    let data: PortalData;
    try { data = await loadPortalData(supabase, user); } catch { return "Could not load data from the database. Check your connection and try again."; }
    const me = data.employees.find((e) => e.id === profile.employee_id);
    const demo = demoUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
    const account: DemoUser = {
      email, password: "", role: profile.role as DemoUser["role"], employeeId: profile.employee_id ?? demo?.employeeId ?? "",
      name: me?.name ?? demo?.name ?? email, department: me?.department ?? demo?.department ?? "", jobTitle: me?.role ?? demo?.jobTitle ?? "", initials: me?.initials ?? demo?.initials ?? email.slice(0, 2).toUpperCase(),
    };
    dbUser.current = user; dbSnapshot.current = data;
    applyPortalData(data);
    setAuthUser(account); setPage("Dashboard"); replacePage("Dashboard");
    void loadProfilePhoto();
    return null;
  }
  /** Second sign-in step: checks the code from the authenticator app, then opens the portal. */
  async function submitCode(code: string) {
    if (!supabase || !codeFor || codeBusy) return;
    setCodeBusy(true); setLoginError("");
    try {
      const { data: factors, error } = await supabase.auth.mfa.listFactors();
      const factorId = factors?.totp[0]?.id;
      if (error || !factorId) { setLoginError("The database is not responding yet. Wait a minute and try again."); return; }
      const { error: wrong } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (wrong) { setLoginError("That code is not correct. Try the newest one in your app."); return; }
      const problem = await connectSupabase(codeFor.userId, codeFor.email);
      if (problem) setLoginError(problem); else setCodeFor(null);
    } catch { setLoginError("The database is not responding yet. Wait a minute and try again."); } finally { setCodeBusy(false); }
  }
  // Every change is written to the database shortly after it happens (only the rows that changed).
  useEffect(() => {
    if (!supabase || !dbSnapshot.current || !dbUser.current) return;
    // Service requests, time corrections and timesheets are only written when their tables exist (they were loaded at sign-in).
    const next: PortalData = {
      ...portalData,
      ...(dbSnapshot.current.serviceRequests ? {} : { serviceRequests: undefined, serviceOptions: undefined }),
      ...(dbSnapshot.current.timesheets ? {} : { timeFixes: undefined, timesheets: undefined }),
    };
    const timer = setTimeout(() => {
      const before = dbSnapshot.current; const user = dbUser.current;
      if (!supabase || !before || !user) return;
      dbSnapshot.current = next;
      void savePortalData(supabase, before, next, user).then((failed) => { if (failed.length) setToast("Some changes could not be saved to the database"); });
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, departments, leaves, employeeLeave, wfhRequests, letterRequests, announcements, notices, projects, crew, tools, incidents, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, timesheetApprovals, employeeAttendance, serviceRequests, serviceOptions, timeFixes, timesheets]);

  useEffect(() => {
    if (!hydrated) return;
    // Uploaded certificate files live here too; if the browser's storage is full, keep working and say so.
    try { localStorage.setItem("nexus-erp", JSON.stringify({ employees, leaves, dark, checkedIn, employeeCheckedIn, employeeAttendance, employeeLeave, notices, departments, announcements, wfhRequests, letterRequests, projects, crew, tools, incidents, timesheetApprovals, workModeV2: true, sampleV5: true, backupV1: true, quoteV1: true, typesV1: true, namesV1: true, expiryDemoV1: true, managerV1: true, fieldMarks, skillCatalog, claims, materials, payroll, holidayCalendar: holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, serviceRequests, serviceOptions, timeFixes, timesheets })); }
    catch { setToast("Browser storage is full: remove a large certificate file so changes can be saved"); }
  }, [employees, leaves, dark, checkedIn, employeeCheckedIn, employeeAttendance, employeeLeave, notices, departments, announcements, wfhRequests, letterRequests, projects, crew, tools, incidents, timesheetApprovals, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, serviceRequests, serviceOptions, timeFixes, timesheets, hydrated]);

  /*
   * Iqama / passport / Qiwa / insurance reminders: when a document reaches 60 days, 30 days or its expiry date,
   * the employee gets a bell notice and HR gets one summary notice. Each stage is sent once (the notice `key`),
   * and renewing the document (a new expiry date) starts a fresh cycle.
   */
  useEffect(() => {
    if (!hydrated) return;
    const keyOf = (r: DocumentRow, stage: string) => `doc:${r.employee.id}:${r.doc.type}:${r.holder ?? ""}:${r.doc.expires}:${stage}`;
    const due = documentRows(employees).flatMap((r) => { const stage = reminderStage(r.status); return stage ? [{ r, key: keyOf(r, stage) }] : []; });
    setNotices((current) => {
      const sent = new Set(current.map((n) => n.key).filter(Boolean));
      const fresh = due.filter((d) => !sent.has(d.key));
      if (fresh.length === 0) return current;
      const now = new Date().toISOString();
      let id = Date.now();
      const when = (r: DocumentRow) => `${r.status === "Expired" ? "expired on" : "expires on"} ${formatDate(r.doc.expires)}`;
      const personal: InboxNotice[] = fresh.map(({ r, key }) => ({ id: id++, key, title: r.status === "Expired" ? `${r.doc.type} expired` : `${r.doc.type} renewal reminder`, body: `Your ${rowLabel(r)} ${when(r)}. Please contact HR to renew it.`, time: "Just now", createdAt: now, page: "Dashboard", read: false, employeeId: r.employee.id }));
      const names = fresh.slice(0, 3).map(({ r }) => `${r.employee.name}'s ${rowLabel(r)} (${formatDate(r.doc.expires)})`).join(", ");
      const hr: InboxNotice = { id: id++, key: `docs-hr:${now}`, title: fresh.length === 1 ? "Document renewal due" : `${fresh.length} documents due for renewal`, body: fresh.length === 1 ? `${fresh[0].r.employee.name}'s ${rowLabel(fresh[0].r)} ${when(fresh[0].r)}.` : `${names}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ""}.`, time: "Just now", createdAt: now, page: "Employee documents", read: false, audience: "admin" };
      return [hr, ...personal, ...current];
    });
  }, [employees, hydrated]);

  // Phone back swipe: go to the previous page instead of leaving the site; the open mobile menu closes first.
  useEffect(() => { setPageHandler((previous) => { setPage(currentPageName(previous)); setMenu(false); }); return () => setPageHandler(null); }, []);
  useBackLayer(menu, () => setMenu(false));

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 2600); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!addingEmployee && !addingDepartment && !addingProject && !documentTarget && !addingTool && !addingMaterial && !loggingIncident && !composing && !profileView && returnFocusRef.current) { returnFocusRef.current.focus(); returnFocusRef.current = null; } }, [addingEmployee, addingDepartment, addingProject, documentTarget, addingTool, addingMaterial, loggingIncident, composing, profileView]);
  useEffect(() => { document.documentElement.classList.toggle("dark-root", dark); }, [dark]);
  // iPhone/iPad Safari zooms the page when a field with text under 16px is tapped. maximum-scale=1 stops that
  // auto-zoom; iOS still lets people pinch to zoom. Only added on iOS, so Android keeps pinch-zoom untouched.
  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (ios && meta && !meta.content.includes("maximum-scale")) meta.content = `${meta.content}, maximum-scale=1`;
  }, []);

  /* ---------- actions ---------- */
  const notify = (message: string) => setToast(message);
  const employeeMode = authUser?.role === "employee";
  // HR portal: the admin layout and pages, limited to people work (hrNavLabels). No payroll or salaries.
  const hrMode = authUser?.role === "hr";
  // Manager portal: the admin layout with their team, first approvals and site work (managerNavLabels). No pay.
  const managerMode = authUser?.role === "manager";
  const canSeePay = !hrMode && !managerMode;
  const canOpenPage = (value: string) => !disabledPages.includes(value) && (value === "My profile" || (employeeMode ? employeeNavLabels.includes(value)
    : hrMode ? hrNavLabels.includes(value)
    : managerMode ? managerNavLabels.includes(value)
    : !nav.find((item) => item.label === value)?.employeeOnly && !nav.find((item) => item.label === value)?.managerOnly && !adminHiddenPages.includes(value)));
  /** A new request goes to the person's manager first (a notice only they see), or straight to Admin when they have none. */
  const firstApprover = (review?: ManagerReview): Pick<InboxNotice, "audience" | "managerId"> => (review ? { managerId: review.managerId } : { audience: "admin" });
  /** Who is on which site right now (the full `crew` list also keeps past assignments for timesheets). */
  const activeCrew = crew.filter((c) => !c.until);

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (supabase) {
      const db = supabase;
      setLoginError("");
      void db.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword }).then(async ({ data, error }) => {
        // Only a 400 means the details were refused; anything else (database waking up, no internet) is not the person's mistake.
        if (error && error.status !== 400) { setLoginError("The database is not responding yet. Wait a minute and try again."); return; }
        if (error || !data.user) { setLoginError("Email or password is incorrect."); return; }
        const problem = await connectSupabase(data.user.id, data.user.email ?? loginEmail.trim());
        if (problem) setLoginError(problem); else setLoginPassword("");
      });
      return;
    }
    const account = demoUsers.find((user) => user.email.toLowerCase() === loginEmail.trim().toLowerCase() && user.password === loginPassword)
      ?? accountFor(employees, loginEmail, loginPassword);
    if (!account) { setLoginError("Email or password is incorrect."); return; }
    setAuthUser(account); setPage("Dashboard"); setLoginError(""); setLoginPassword(""); replacePage("Dashboard");
  };
  const signOut = () => { if (supabase) { dbSnapshot.current = null; dbUser.current = null; void supabase.auth.signOut(); } clearProfilePhoto(); setCodeFor(null); setAuthUser(null); setProfileView(null); setPage("Dashboard"); setLoginPassword(""); };

  const saveTheme = (nextDark: boolean) => { try { localStorage.setItem("nexus-theme", nextDark ? "dark" : "light"); } catch { /* theme still changes for this session */ } setDark(nextDark); };

  const switchPage = (name: string) => {
    const value = currentPageName(name);
    if (!canOpenPage(value)) return;
    if (value !== page) pushPage(value);
    setPage(value); setMenu(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".content h1")?.focus());
  };

  const createEmployee = (draft: NewEmployee) => {
    const nextNumber = Math.max(1050, ...employees.map((e) => Number(e.id.replace(/\D/g, "")) || 0)) + 1;
    setEmployees([{ ...draft, id: `EMP-${nextNumber}`, email: `clever${draft.name.toLowerCase().replace(/\s+/g, ".")}@acme.co`, status: "Active", initials: initialsOf(draft.name), color: avatarTints[employees.length % avatarTints.length], skills: draft.skills ?? [], certificates: [], documents: draft.documents ?? [], details: draft.details ?? {}, dependents: draft.dependents ?? [] }, ...employees]);
    const email = `clever${draft.name.toLowerCase().replace(/\s+/g, ".")}@acme.co`;
    setAddingEmployee(false); notify(draft.accountType ? `${draft.accountType} added. Sign-in: ${email} / ${NEW_USER_PASSWORD}` : "Employee added successfully");
  };
  const createDepartment = (department: Department) => {
    setDepartments([...departments, department]); setAddingDepartment(false);
    notify(`${department.name} department added`);
  };
  const createProject = (draft: NewProject) => {
    const nextNumber = Math.max(200, ...projects.map((p) => Number(p.id.replace(/\D/g, "")) || 0)) + 1;
    setProjects([{ ...draft, id: `PRJ-${nextNumber}` }, ...projects]);
    setAddingProject(false); notify(`${draft.name} created. Open it to assign the crew.`);
  };
  const updateProject = (id: string, patch: Partial<Project>) => {
    const project = projects.find((p) => p.id === id);
    setProjects(projects.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    // A finished project frees its crew for other sites.
    if (patch.status === "Completed" && project?.status !== "Completed") {
      const freed = activeCrew.filter((c) => c.projectId === id).length;
      setCrew(closeAssignments(crew, (c) => c.projectId === id));
      if (freed) notify(`${project?.name} completed. ${freed} worker${freed === 1 ? "" : "s"} now available.`);
    }
  };
  /** Ends open assignments that match (sets `until` = today so timesheets keep the history; same-day ones are dropped). */
  const closeAssignments = (list: CrewAssignment[], match: (c: CrewAssignment) => boolean) => {
    const today = localDateKey(new Date());
    return list.flatMap((c) => (c.until || !match(c) ? [c] : c.since >= today ? [] : [{ ...c, until: today }]));
  };
  /** Puts a worker on a project (moving them off any other one), or frees them when projectId is null. */
  const assignWorker = (employeeId: string, projectId: string | null) => {
    const person = employees.find((e) => e.id === employeeId);
    const current = activeCrew.find((c) => c.employeeId === employeeId);
    if ((current?.projectId ?? null) === projectId) return;
    const rest = closeAssignments(crew, (c) => c.employeeId === employeeId);
    setCrew(projectId ? [...rest, { employeeId, projectId, since: localDateKey(new Date()) }] : rest);
    const to = projects.find((p) => p.id === projectId)?.name;
    const from = projects.find((p) => p.id === current?.projectId)?.name;
    notify(projectId ? `${person?.name} ${from ? `moved from ${from} to` : "assigned to"} ${to}` : `${person?.name} is now available`);
  };
  const saveDocument = (employeeId: string, doc: WorkerDocument) => {
    const person = employees.find((e) => e.id === employeeId);
    const renewing = person?.documents?.some((d) => d.id === doc.id);
    setEmployees(employees.map((e) => e.id !== employeeId ? e : { ...e, documents: renewing ? e.documents.map((d) => (d.id === doc.id ? doc : d)) : [...(e.documents ?? []), doc] }));
    setDocumentTarget(null);
    notify(`${person?.name}'s ${doc.type} ${renewing ? "updated" : "added"}`);
  };
  /** A person uploads a copy of their own document from My profile; Admin is told so they can check it. */
  const addMyDocument = (doc: WorkerDocument) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me) return;
    const again = me.documents?.some((d) => d.type.toLowerCase() === doc.type.toLowerCase());
    setEmployees(employees.map((e) => (e.id === me.id ? { ...e, documents: [...(e.documents ?? []), doc] } : e)));
    if (authUser?.role !== "admin" && authUser?.role !== "hr") setNotices([{ id: Date.now(), title: "New document uploaded", body: `${me.name} uploaded a new ${doc.type}.${again ? " Check it and remove the old one." : " Please check it."}`, time: "Just now", createdAt: new Date().toISOString(), page: "Employee documents", read: false, audience: "admin" }, ...notices]);
    notify("Document uploaded");
  };
  const removeDocument = (employeeId: string, docId: number) => {
    const person = employees.find((e) => e.id === employeeId);
    const doc = person?.documents?.find((d) => d.id === docId);
    if (!person || !doc || !window.confirm(`Remove ${person.name}'s ${doc.type} (${doc.number})?`)) return;
    setEmployees(employees.map((e) => (e.id === employeeId ? { ...e, documents: e.documents.filter((d) => d.id !== docId) } : e)));
    notify(`${doc.type} removed`);
  };
  const publishAnnouncement = (draft: AnnouncementDraft) => {
    const now = new Date().toISOString();
    const id = Date.now();
    setAnnouncements([{ ...draft, id, publishedAt: now, author: authUser?.name ?? "Admin" }, ...announcements]);
    setNotices([{ id, title: draft.title, body: draft.body.length > 110 ? `${draft.body.slice(0, 107)}…` : draft.body, time: "Just now", createdAt: now, page: "Announcements", read: false, audience: draft.audience, fromAnnouncement: true }, ...notices]);
    setComposing(false);
    notify(`Announcement sent to ${audienceLabel(draft.audience)}`);
  };
  const submitWfh = (draft: WfhDraft) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me) return;
    const now = new Date().toISOString(); const id = Date.now();
    setWfhRequests([{ ...draft, id, employeeId: me.id, name: me.name, initials: me.initials, color: me.color, status: "Pending", requestedAt: now }, ...wfhRequests]);
    setNotices([{ id, title: "Work from home request", body: `${me.name} asked to work from home ${formatRange(draft.start, draft.end)}.`, time: "Just now", createdAt: now, page: "Work from home", read: false, audience: "admin" }, ...notices]);
    notify("Work from home request sent");
  };
  const decideWfh = (id: number, status: "Approved" | "Rejected") => {
    const request = wfhRequests.find((r) => r.id === id);
    if (!request) return;
    setWfhRequests(wfhRequests.map((r) => (r.id === id ? { ...r, status } : r)));
    const now = new Date().toISOString();
    setNotices([{ id: Date.now(), title: `Work from home ${status.toLowerCase()}`, body: `Your request for ${formatRange(request.start, request.end)} was ${status.toLowerCase()}.`, time: "Just now", createdAt: now, page: "Work from home", read: false, employeeId: request.employeeId }, ...notices]);
    notify(`${request.name}'s request ${status.toLowerCase()}`);
  };
  const submitLetter = (draft: LetterDraft) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me) return;
    const now = new Date().toISOString(); const id = Date.now();
    const managerReview = newReview(employees, me.id);
    setLetterRequests([{ ...draft, id, employeeId: me.id, name: me.name, initials: me.initials, color: me.color, status: "Pending", requestedAt: now, managerReview }, ...letterRequests]);
    setNotices([{ id, title: "New letter request", body: `${me.name} asked for a ${draft.type} (${draft.purpose}).`, time: "Just now", createdAt: now, page: "Service requests", read: false, ...firstApprover(managerReview) }, ...notices]);
    notify(managerReview ? "Request sent to your manager" : "Request sent to Admin");
  };
  const decideLetter = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const request = letterRequests.find((r) => r.id === id);
    if (!request) return;
    const today = localDateKey(new Date());
    const issued = status === "Approved" ? { refNo: nextRefNo(letterRequests), issuedOn: today } : { hrNote: note || undefined };
    setLetterRequests(letterRequests.map((r) => (r.id === id ? { ...r, status, decidedOn: today, ...issued } : r)));
    const now = new Date().toISOString();
    setNotices([{ id: Date.now(), title: `Letter request ${status.toLowerCase()}`, body: status === "Approved" ? `Your ${request.type} is ready. Download the PDF from Service requests.` : `Your ${request.type} request was rejected${note ? `: ${note}` : "."}`, time: "Just now", createdAt: now, page: "Service requests", read: false, employeeId: request.employeeId }, ...notices]);
    notify(status === "Approved" ? `${request.name}'s ${request.type} approved` : `${request.name}'s letter request rejected`);
  };
  const submitService = (draft: ServiceDraft) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me) return;
    const now = new Date().toISOString(); const id = Date.now();
    const managerReview = newReview(employees, me.id);
    setServiceRequests([{ ...draft, id, employeeId: me.id, name: me.name, initials: me.initials, color: me.color, status: "Pending", requestedAt: now, managerReview }, ...serviceRequests]);
    setNotices([{ id, title: "New service request", body: `${me.name} asked for: ${draft.type}.`, time: "Just now", createdAt: now, page: "Service requests", read: false, ...firstApprover(managerReview) }, ...notices]);
    notify(managerReview ? "Request sent to your manager" : "Request sent to Admin");
  };
  const decideService = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const request = serviceRequests.find((r) => r.id === id);
    if (!request) return;
    setServiceRequests(serviceRequests.map((r) => (r.id === id ? { ...r, status, decidedOn: localDateKey(new Date()), hrNote: note || undefined } : r)));
    setNotices([{ id: Date.now(), title: `Service request ${status.toLowerCase()}`, body: `Your request (${request.type}) was ${status.toLowerCase()}${note ? `: ${note}` : "."}`, time: "Just now", createdAt: new Date().toISOString(), page: "Service requests", read: false, employeeId: request.employeeId }, ...notices]);
    notify(`${request.name}'s request ${status.toLowerCase()}`);
  };
  const updateLeave = (index: number, status: string) => {
    const target = leaves[index];
    setLeaves(leaves.map((item, i) => i === index ? { ...item, status } : item));
    // Requests an employee sent from their portal carry an id: update their own copy too.
    if (target?.id) setEmployeeLeave(employeeLeave.map((item) => item.id === target.id ? { ...item, status } : item));
    notify(`Leave request ${status.toLowerCase()}`);
  };
  const submitLeave = (request: PersonalLeave) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    const id = Date.now();
    const managerReview = newReview(employees, me?.id);
    setEmployeeLeave([{ ...request, id, managerReview }, ...employeeLeave]);
    if (me) {
      setLeaves([{ id, employeeId: me.id, name: me.name, kind: request.kind, dates: request.dates, initials: me.initials, color: me.color, status: "Pending", late: request.late, reason: request.reason, attachment: request.attachment, start: request.start, end: request.end, managerReview }, ...leaves]);
      setNotices([{ id, title: request.late ? "Late sick leave submitted" : "New leave request", body: `${me.name} requested ${request.kind.toLowerCase()} for ${request.dates}.`, time: "Just now", createdAt: new Date().toISOString(), page: "Leave management", read: false, ...firstApprover(managerReview) }, ...notices]);
    }
    notify(request.late ? `Sick leave submitted (marked as late)${managerReview ? " to your manager" : ""}` : managerReview ? "Your leave request was sent to your manager" : "Your leave request was submitted");
  };

  /* ---------- site worker & supervisor portals ---------- */
  const saveFieldMarks = (changes: FieldMark[]) => setFieldMarksState((all) => upsertMarks(all, changes));
  const requestFieldLeave = (worker: Employee, draft: LeaveDraft, by?: string) => {
    const id = Date.now();
    const late = draft.kind === "Sick leave" && draft.start < localDateKey(new Date());
    const reason = by ? `Requested by ${by} (supervisor).${draft.reason ? ` ${draft.reason}` : ""}` : draft.reason || undefined;
    const dates = formatRange(draft.start, draft.end);
    const managerReview = newReview(employees, worker.id);
    setLeaves([{ id, employeeId: worker.id, name: worker.name, kind: draft.kind, dates, initials: worker.initials, color: worker.color, status: "Pending", late, reason, attachment: draft.attachment, start: draft.start, end: draft.end, managerReview }, ...leaves]);
    setNotices([{ id, title: "New leave request", body: `${by ? `${by} requested` : `${worker.name} requested`} ${draft.kind.toLowerCase()} ${by ? `for ${worker.name} ` : ""}on ${dates}.`, time: "Just now", createdAt: new Date().toISOString(), page: "Leave management", read: false, ...firstApprover(managerReview) }, ...notices]);
    notify(`${by ? `Leave request sent for ${worker.name}` : "Leave request sent"}${managerReview ? " to the manager" : ""}`);
  };
  const reportFieldIssue = (draft: ReportDraft) => {
    const now = new Date(); const id = Math.max(8000, ...incidents.map((i) => i.id)) + 1;
    const me = employees.find((e) => e.id === authUser?.employeeId);
    const severity = draft.type === "Accident" ? "High" : draft.type === "Near miss" ? "Medium" : "Low";
    setIncidents([{ id, date: localDateKey(now), time: now.toTimeString().slice(0, 5), projectId: draft.projectId, type: draft.type, severity, employeeIds: me ? [me.id] : [], description: draft.description, action: "", status: "Open", reportedBy: authUser?.name ?? "Site" }, ...incidents]);
    setNotices([{ id: Date.now(), title: `${draft.type} reported`, body: `${authUser?.name} at ${projects.find((p) => p.id === draft.projectId)?.name}: ${draft.description.slice(0, 90)}`, time: "Just now", createdAt: now.toISOString(), page: "Safety & incidents", read: false, audience: "admin" }, ...notices]);
    notify("Report sent to the office");
  };

  const submitClaim = (draft: ClaimDraft) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me) return;
    const now = new Date(); const id = Date.now();
    const managerReview = newReview(employees, me.id);
    setClaims([{ ...draft, id, employeeId: me.id, date: localDateKey(now), status: "Pending", submittedAt: now.toISOString(), managerReview }, ...claims]);
    setNotices([{ id, title: "New expense claim", body: `${me.name} sent a ${draft.category.toLowerCase()} bill for SAR ${draft.amount.toFixed(2)}.`, time: "Just now", createdAt: now.toISOString(), page: managerReview ? "Expense claims" : "Finance", read: false, ...firstApprover(managerReview) }, ...notices]);
    notify(managerReview ? "Claim sent to your manager" : "Claim sent to the office");
  };
  const decideClaim = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const claim = claims.find((c) => c.id === id);
    if (!claim) return;
    const payMonth = status === "Approved" ? payMonthFor() : undefined;
    setClaims(claims.map((c) => (c.id === id ? { ...c, status, decidedOn: localDateKey(new Date()), payMonth, note: note || undefined } : c)));
    const name = employees.find((e) => e.id === claim.employeeId)?.name ?? "The";
    notify(status === "Approved" ? `${name}'s claim approved: paid with ${monthLabel(payMonth!).split(" ")[0]} salary` : `${name}'s claim rejected`);
  };

  /* ---------- manager portal: first approval ---------- */
  const managerStep = (status: "Approved" | "Rejected", note?: string): ManagerReview => ({ managerId: authUser?.employeeId ?? "", status, by: authUser?.name, on: localDateKey(new Date()), note: note || undefined });
  /** Approved: the request goes on to Admin / HR. Rejected: it ends there and the employee is told. */
  const managerNotices = (status: "Approved" | "Rejected", employeeId: string | undefined, toAdmin: Omit<InboxNotice, "id" | "time" | "read">, toEmployee: Omit<InboxNotice, "id" | "time" | "read">) => {
    const now = new Date().toISOString(); const id = Date.now();
    const fresh: InboxNotice[] = status === "Approved"
      ? [{ ...toAdmin, id, time: "Just now", createdAt: now, read: false, audience: "admin" }, ...(employeeId ? [{ ...toEmployee, id: id + 1, time: "Just now", createdAt: now, read: false, employeeId }] : [])]
      : employeeId ? [{ ...toEmployee, id, time: "Just now", createdAt: now, read: false, employeeId }] : [];
    setNotices([...fresh, ...notices]);
  };
  /** Contract workers (R, 2026-12-08): a manager adds them; each payment needs the worker's manager, then Admin. */
  const addContractWorker = (draft: ContractWorkerDraft) => {
    const worker: ContractWorker = { ...draft, id: nextContractId(contractWorkers), addedBy: authUser?.name ?? "Manager", addedOn: localDateKey(new Date()), status: "Active" };
    setContractWorkers([worker, ...contractWorkers]);
    const now = new Date().toISOString();
    setNotices([{ id: Date.now(), title: "New contract worker", body: `${worker.addedBy} added ${worker.name} (${worker.wageBasis.toLowerCase()} pay, SAR ${worker.dayRate} a day)${worker.projectId ? ` on ${projects.find((p) => p.id === worker.projectId)?.name ?? "a project"}` : ""}.`, time: "Just now", createdAt: now, page: "Contract workers", read: false, audience: "admin" }, ...notices]);
    notify(`${worker.name} added as a contract worker`);
  };
  /** The manager's day sheet: one mark per worker per day; marking again replaces it. */
  const markContractAttendance = (marks: AttendanceMark[]) => {
    const key = (m: { date: string; workerId: string }) => `${m.date}|${m.workerId}`;
    const keys = new Set(marks.map(key));
    const fresh: ContractAttendance[] = marks.map((m) => ({ ...m, projectId: contractWorkers.find((w) => w.id === m.workerId)?.projectId, markedBy: authUser?.name ?? "Manager" }));
    setContractAttendance([...fresh, ...contractAttendance.filter((a) => !keys.has(key(a)))]);
    if (marks.length > 1) notify(`${marks.length} workers marked present`);
  };
  const endContract = (id: string) => {
    const worker = contractWorkers.find((w) => w.id === id);
    setContractWorkers(contractWorkers.map((w) => (w.id === id ? { ...w, status: "Ended" } : w)));
    if (worker) notify(`${worker.name}'s contract ended`);
  };
  const requestContractPayment = (draft: PaymentDraft) => {
    const worker = contractWorkers.find((w) => w.id === draft.workerId);
    if (!worker) return;
    const payment: ContractPayment = { ...draft, id: Date.now(), amount: draft.days * worker.dayRate, requestedBy: authUser?.name ?? "Manager", requestedOn: localDateKey(new Date()), status: "Pending", managerReview: { managerId: worker.managerId, status: "Pending" } };
    setContractPayments([payment, ...contractPayments]);
    const now = new Date().toISOString();
    if (worker.managerId !== authUser?.employeeId) setNotices([{ id: Date.now(), title: "Contract payment to approve", body: `${payment.requestedBy} asked to pay ${worker.name} SAR ${payment.amount.toFixed(2)} for ${payment.days} ${payment.days === 1 ? "day" : "days"}.`, time: "Just now", createdAt: now, page: "Contract workers", read: false, managerId: worker.managerId }, ...notices]);
    notify(worker.managerId === authUser?.employeeId ? `Payment for ${worker.name} added. Approve it to send it to Admin.` : `Payment for ${worker.name} sent to their manager`);
  };
  const decideContractPayment = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const payment = contractPayments.find((p) => p.id === id);
    const worker = contractWorkers.find((w) => w.id === payment?.workerId);
    if (!payment || !worker) return;
    const now = new Date().toISOString();
    if (managerMode) {
      const review = managerStep(status, note);
      setContractPayments(contractPayments.map((p) => (p.id !== id ? p : status === "Approved" ? { ...p, managerReview: review } : { ...p, managerReview: review, status, decidedBy: authUser?.name, decidedOn: review.on, note: note || undefined })));
      if (status === "Approved") setNotices([{ id: Date.now(), title: "Contract payment approved by manager", body: `${authUser?.name} approved paying ${worker.name} SAR ${payment.amount.toFixed(2)}. It needs your final approval.`, time: "Just now", createdAt: now, page: "Contract workers", read: false, audience: "admin" }, ...notices]);
      notify(status === "Approved" ? `Payment for ${worker.name} sent to Admin` : `Payment for ${worker.name} rejected`);
      return;
    }
    setContractPayments(contractPayments.map((p) => (p.id === id ? { ...p, status, decidedBy: authUser?.name, decidedOn: localDateKey(new Date()), note: note || p.note } : p)));
    setNotices([{ id: Date.now(), title: status === "Approved" ? "Contract payment approved" : "Contract payment rejected", body: `${authUser?.name} ${status === "Approved" ? "approved" : "rejected"} the payment of SAR ${payment.amount.toFixed(2)} to ${worker.name}${note ? `: ${note}` : "."}`, time: "Just now", createdAt: now, page: "Contract workers", read: false, managerId: worker.managerId }, ...notices]);
    notify(status === "Approved" ? `Payment to ${worker.name} approved` : `Payment to ${worker.name} rejected`);
  };
  const managerDecideLeave = (target: Leave, status: "Approved" | "Rejected") => {
    const review = managerStep(status);
    const patch = status === "Approved" ? { managerReview: review } : { managerReview: review, status: "Rejected" };
    setLeaves(leaves.map((l) => (l === target ? { ...l, ...patch } : l)));
    if (target.id) setEmployeeLeave(employeeLeave.map((l) => (l.id === target.id ? { ...l, ...patch } : l)));
    const owner = target.employeeId ?? employees.find((e) => e.name === target.name)?.id;
    managerNotices(status, owner,
      { title: "Leave approved by manager", body: `${authUser?.name} approved ${target.name}'s ${target.kind.toLowerCase()} for ${target.dates}. It needs your final approval.`, page: "Leave management" },
      { title: status === "Approved" ? "Leave approved by your manager" : "Leave request rejected", body: status === "Approved" ? `Your ${target.kind.toLowerCase()} for ${target.dates} was approved by ${authUser?.name} and sent to Admin for final approval.` : `Your ${target.kind.toLowerCase()} for ${target.dates} was rejected by ${authUser?.name}.`, page: "Leave management" });
    notify(status === "Approved" ? `${target.name}'s leave approved and sent to Admin` : `${target.name}'s leave rejected`);
  };
  const managerDecideLetter = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const request = letterRequests.find((r) => r.id === id);
    if (!request) return;
    const review = managerStep(status, note);
    setLetterRequests(letterRequests.map((r) => (r.id !== id ? r : status === "Approved" ? { ...r, managerReview: review } : { ...r, managerReview: review, status, decidedOn: review.on })));
    managerNotices(status, request.employeeId,
      { title: "Letter request approved by manager", body: `${authUser?.name} approved ${request.name}'s ${request.type}. It needs your final approval.`, page: "Service requests" },
      { title: status === "Approved" ? "Letter request approved by your manager" : "Letter request rejected", body: status === "Approved" ? `Your ${request.type} was approved by ${authUser?.name} and sent to Admin.` : `Your ${request.type} request was rejected by ${authUser?.name}${note ? `: ${note}` : "."}`, page: "Service requests" });
    notify(status === "Approved" ? `${request.name}'s ${request.type} sent to Admin` : `${request.name}'s letter request rejected`);
  };
  const managerDecideService = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const request = serviceRequests.find((r) => r.id === id);
    if (!request) return;
    const review = managerStep(status, note);
    setServiceRequests(serviceRequests.map((r) => (r.id !== id ? r : status === "Approved" ? { ...r, managerReview: review } : { ...r, managerReview: review, status, decidedOn: review.on })));
    managerNotices(status, request.employeeId,
      { title: "Service request approved by manager", body: `${authUser?.name} approved ${request.name}'s request (${request.type}). It needs your final approval.`, page: "Service requests" },
      { title: status === "Approved" ? "Service request approved by your manager" : "Service request rejected", body: status === "Approved" ? `Your request (${request.type}) was approved by ${authUser?.name} and sent to Admin.` : `Your request (${request.type}) was rejected by ${authUser?.name}${note ? `: ${note}` : "."}`, page: "Service requests" });
    notify(status === "Approved" ? `${request.name}'s request sent to Admin` : `${request.name}'s request rejected`);
  };
  /** Services and letters share one page; each kind keeps its own records. */
  const decideRequest = (r: AnyRequest, status: "Approved" | "Rejected", note?: string) => (managerMode
    ? (isLetter(r) ? managerDecideLetter : managerDecideService) : (isLetter(r) ? decideLetter : decideService))(r.id, status, note);
  const managerDecideClaim = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const claim = claims.find((c) => c.id === id);
    if (!claim) return;
    const review = managerStep(status, note);
    const name = employees.find((e) => e.id === claim.employeeId)?.name ?? "The employee";
    setClaims(claims.map((c) => (c.id !== id ? c : status === "Approved" ? { ...c, managerReview: review } : { ...c, managerReview: review, status, decidedOn: review.on, note: note || undefined })));
    managerNotices(status, claim.employeeId,
      { title: "Expense claim approved by manager", body: `${authUser?.name} approved ${name}'s ${claim.category.toLowerCase()} claim for SAR ${claim.amount.toFixed(2)}. It needs your final approval.`, page: "Finance" },
      { title: status === "Approved" ? "Claim approved by your manager" : "Expense claim rejected", body: status === "Approved" ? `Your ${claim.category.toLowerCase()} claim was approved by ${authUser?.name} and sent to the office.` : `Your ${claim.category.toLowerCase()} claim was rejected by ${authUser?.name}${note ? `: ${note}` : "."}`, page: "Expense claims" });
    notify(status === "Approved" ? `${name}'s claim approved and sent to Admin` : `${name}'s claim rejected`);
  };

  /* ---------- time corrections and timesheets (R, 2026-12-23): the manager first, then Admin ---------- */
  const markLocation = (employeeId: string, date: string) => fieldMarks.find((m) => m.employeeId === employeeId && m.date === date)?.location ?? null;
  const dayLabel = (date: string) => formatRange(date, date);
  const noticeNow = (title: string, body: string, to: Pick<InboxNotice, "audience" | "managerId" | "employeeId">) => {
    setNotices([{ id: Date.now(), title, body, time: "Just now", createdAt: new Date().toISOString(), page: "Attendance", read: false, ...to }, ...notices]);
  };
  const requestTimeFix = (draft: TimeFixDraft) => {
    const me = employees.find((e) => e.id === draft.employeeId);
    if (!me) return;
    const managerReview = newReview(employees, me.id);
    setTimeFixes([{ ...draft, id: Date.now(), location: markLocation(me.id, draft.date), status: "Pending", requestedAt: new Date().toISOString(), managerReview }, ...timeFixes]);
    noticeNow("Time correction request", `${me.name} asked to correct their time on ${dayLabel(draft.date)}.`, firstApprover(managerReview));
    notify(managerReview ? "Request sent to your manager" : "Request sent to Admin");
  };
  /** Admin corrects a day directly. A timesheet already sent for that month gets the new totals. */
  const correctTime = (draft: TimeFixDraft) => {
    const person = employees.find((e) => e.id === draft.employeeId);
    if (!person) return;
    const now = new Date();
    const fix: TimeFix = { ...draft, id: now.getTime(), location: markLocation(person.id, draft.date), status: "Approved", requestedAt: now.toISOString(), byAdmin: true, decidedBy: authUser?.name, decidedOn: localDateKey(now) };
    const nextFixes = [fix, ...timeFixes];
    setTimeFixes(nextFixes);
    const month = draft.date.slice(0, 7);
    const sheet = sheetFor(timesheets, person.id, month);
    if (sheet && isLocked(sheet)) {
      setFieldMarks(withFixes(fieldMarks, nextFixes));
      const totals = sheetTotals(monthDays(person, crew, month));
      setTimesheets(timesheets.map((s) => (s.id === sheet.id ? { ...s, ...totals } : s)));
    }
    noticeNow("Your time was corrected", `${authUser?.name} corrected your time on ${dayLabel(draft.date)}: ${draft.reason}`, { employeeId: person.id });
    notify(`${person.name}'s time corrected`);
  };
  const decideTimeFix = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const fix = timeFixes.find((f) => f.id === id);
    if (!fix) return;
    const name = employees.find((e) => e.id === fix.employeeId)?.name ?? "The worker";
    const day = dayLabel(fix.date);
    if (managerMode) {
      const review = managerStep(status, note);
      setTimeFixes(timeFixes.map((f) => (f.id !== id ? f : status === "Approved" ? { ...f, managerReview: review } : { ...f, managerReview: review, status, decidedOn: review.on })));
      managerNotices(status, fix.employeeId,
        { title: "Time correction approved by manager", body: `${authUser?.name} approved ${name}'s time correction for ${day}. It needs your final approval.`, page: "Attendance" },
        { title: status === "Approved" ? "Time correction approved by your manager" : "Time correction rejected", body: status === "Approved" ? `Your time correction for ${day} was approved by ${authUser?.name} and sent to Admin.` : `Your time correction for ${day} was rejected by ${authUser?.name}${note ? `: ${note}` : "."}`, page: "Attendance" });
      notify(status === "Approved" ? `${name}'s time correction sent to Admin` : `${name}'s time correction rejected`);
      return;
    }
    setTimeFixes(timeFixes.map((f) => (f.id === id ? { ...f, status, decidedBy: authUser?.name, decidedOn: localDateKey(new Date()), note: note || undefined } : f)));
    noticeNow(`Time correction ${status.toLowerCase()}`, `Your time correction for ${day} was ${status.toLowerCase()}${note ? `: ${note}` : "."}`, { employeeId: fix.employeeId });
    notify(`${name}'s time correction ${status.toLowerCase()}`);
  };
  const submitTimesheet = (month: string) => {
    const me = employees.find((e) => e.id === authUser?.employeeId);
    if (!me || isLocked(sheetFor(timesheets, me.id, month))) return;
    const managerReview = newReview(employees, me.id);
    setTimesheets([{ ...sheetTotals(monthDays(me, crew, month)), id: Date.now(), employeeId: me.id, month, status: "Pending", submittedAt: new Date().toISOString(), managerReview }, ...timesheets]);
    noticeNow("Timesheet to approve", `${me.name} sent their timesheet for ${monthLabel(month)}.`, firstApprover(managerReview));
    notify(managerReview ? "Timesheet sent to your manager" : "Timesheet sent to Admin");
  };
  const decideTimesheet = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const sheet = timesheets.find((s) => s.id === id);
    if (!sheet) return;
    const name = employees.find((e) => e.id === sheet.employeeId)?.name ?? "The worker";
    const month = monthLabel(sheet.month);
    if (managerMode) {
      const review = managerStep(status, note);
      setTimesheets(timesheets.map((s) => (s.id !== id ? s : status === "Approved" ? { ...s, managerReview: review } : { ...s, managerReview: review, status, decidedOn: review.on })));
      managerNotices(status, sheet.employeeId,
        { title: "Timesheet approved by manager", body: `${authUser?.name} approved ${name}'s timesheet for ${month}. It needs your final approval.`, page: "Attendance" },
        { title: status === "Approved" ? "Timesheet approved by your manager" : "Timesheet rejected", body: status === "Approved" ? `Your timesheet for ${month} was approved by ${authUser?.name} and sent to Admin.` : `Your timesheet for ${month} was rejected by ${authUser?.name}${note ? `: ${note}` : "."}`, page: "Attendance" });
      notify(status === "Approved" ? `${name}'s timesheet sent to Admin` : `${name}'s timesheet rejected`);
      return;
    }
    setTimesheets(timesheets.map((s) => (s.id === id ? { ...s, status, decidedBy: authUser?.name, decidedOn: localDateKey(new Date()), note: note || undefined } : s)));
    noticeNow(`Timesheet ${status.toLowerCase()}`, `Your timesheet for ${month} was ${status.toLowerCase()}${note ? `: ${note}` : "."}`, { employeeId: sheet.employeeId });
    notify(`${name}'s timesheet ${status.toLowerCase()}`);
  };

  const toggleEmployeeAttendance = () => {
    const now = new Date();
    const today = localDateKey(now);
    const session = employeeAttendance?.date === today ? employeeAttendance : null;
    if (employeeCheckedIn && session) {
      const completed = { ...session, checkOutAt: now.toISOString() };
      setEmployeeAttendance(completed); setEmployeeCheckedIn(false);
      notify(`Checked out at ${formatAttendanceTime(completed.checkOutAt)}`);
      return;
    }
    if (session?.checkOutAt) { notify("Your workday is already complete"); return; }
    setEmployeeAttendance({ date: today, checkInAt: now.toISOString(), checkOutAt: null });
    setEmployeeCheckedIn(true);
    notify(`Checked in at ${formatAttendanceTime(now.toISOString())}`);
  };

  /* ---------- signed-out / loading ---------- */
  setHolidayCalendar(holidayCal);
  setWorkHours(workHours);
  if (!hydrated) return <div className="auth-loading" aria-label="Loading workspace"><span className="spinner" aria-hidden="true" />Loading workspace…</div>;
  // Approved time corrections are laid over the check-ins, so every attendance page shows the corrected times.
  setFieldMarks(withFixes(fieldMarks, timeFixes));
  if (!authUser) { return <LoginScreen dark={dark} email={loginEmail} password={loginPassword} error={loginError} onEmailChange={setLoginEmail} onPasswordChange={setLoginPassword} onSubmit={signIn} onDemoFill={(user) => { setLoginEmail(user.email); setLoginPassword(user.password); setLoginError(""); }}
    twoFactor={codeFor ? { busy: codeBusy, onSubmit: (code) => void submitCode(code), onCancel: () => { setLoginError(""); signOut(); } } : undefined} />; }

  // Supervisors and site workers get their own simple phone-first portal.
  if (authUser.role === "supervisor" || authUser.role === "worker") {
    const me = employees.find((person) => person.id === authUser.employeeId) ?? withEmployeeDefaults({ id: authUser.employeeId, name: authUser.name });
    return <>
      <FieldPortal user={authUser} me={me} employees={employees} projects={projects} crew={activeCrew} marks={fieldMarks} onSaveMarks={saveFieldMarks}
        crewHistory={crew} timeFixes={timeFixes} timesheets={timesheets} onFixTime={requestTimeFix} onSendTimesheet={submitTimesheet}
        leaves={leaves} onRequestLeave={requestFieldLeave} announcements={announcements} tools={tools} incidents={incidents} onReport={reportFieldIssue}
        claims={claims} payroll={payroll} onClaim={submitClaim} serviceOptions={serviceOptions} serviceRequests={[...serviceRequests, ...letterRequests]} onRequestService={submitService} onRequestLetter={submitLetter} reportsTo={managerOf(employees, me.id)}
        onAddDocument={addMyDocument} notify={notify} dark={dark} onToggleTheme={() => saveTheme(!dark)} onSignOut={signOut} />
      <Toast message={toast} />
    </>;
  }

  /* ---------- derived ---------- */
  const title = page === "Leave management" ? "Leave Management" : page === "My salary" ? "My Salary" : page === "My skills" ? "My Skills" : page;
  const myRecord = employees.find((person) => person.id === authUser.employeeId) ?? withEmployeeDefaults({ id: authUser.employeeId, name: authUser.name });
  // Work from home is only for office staff.
  const allowed = (item: { label: string; employeeOnly?: boolean }) => employeeMode ? canOpenPage(item.label) && (item.label !== "Work from home" || myRecord.workMode === "Office") : canOpenPage(item.label);
  const officeWfh = wfhRequests.filter((r) => employees.find((e) => e.id === r.employeeId)?.workMode !== "Site");
  const navItems = nav.filter(allowed);
  const visibleGroups = navGroups.map((group) => ({ ...group, items: group.items.filter(allowed) })).filter((group) => group.items.length);
  // Admin / HR only count requests with no manager step left.
  const pendingCount = leaves.filter(awaitingAdmin).length;
  // Manager portal: the team (employees whose approving manager is this account) and their requests.
  const myTeam = managerMode ? employees.filter((e) => e.managerId === authUser.employeeId) : [];
  // Every manager works with all site workers (R, 2026-12-08), not only the ones who report to them. Office staff stay with Admin.
  const siteWorkforce = managerMode ? employees.filter((e) => accountTypeOf(e) === "Site worker") : [];
  const contractWaiting = contractPayments.filter((p) => (managerMode ? awaitingManager(p) && p.managerReview?.managerId === authUser.employeeId : awaitingAdmin(p))).length;
  const forMe = (item: { status: string; managerReview?: ManagerReview }) => awaitingManager(item) && item.managerReview?.managerId === authUser.employeeId;
  const ofTeam = (employeeId: string | undefined, review?: ManagerReview) => review?.managerId === authUser.employeeId || myTeam.some((e) => e.id === employeeId);
  const teamLeaves = leaves.filter((l) => ofTeam(l.employeeId ?? employees.find((e) => e.name === l.name)?.id, l.managerReview));
  const allServices: AnyRequest[] = [...serviceRequests, ...letterRequests];
  const myServices = allServices.filter((r) => r.employeeId === myRecord.id);
  const teamServices = allServices.filter((r) => r.employeeId !== myRecord.id && ofTeam(r.employeeId, r.managerReview));
  const teamClaims = claims.filter((c) => ofTeam(c.employeeId, c.managerReview));
  // Time corrections and timesheets this person sees: a manager their team's, Admin and HR everyone's.
  const canDecideTime = managerMode ? forMe : awaitingAdmin;
  const shownFixes = managerMode ? timeFixes.filter((f) => ofTeam(f.employeeId, f.managerReview)) : timeFixes;
  const shownSheets = managerMode ? timesheets.filter((s) => ofTeam(s.employeeId, s.managerReview)) : timesheets;
  const sheetWorkers = employees.filter((e) => e.workMode === "Site" && e.status !== "Inactive" && !isManager(e) && (!managerMode || myTeam.some((t) => t.id === e.id) || shownSheets.some((s) => s.employeeId === e.id)));
  const fixesWaiting = shownFixes.filter(canDecideTime).length;
  const sheetsWaiting = shownSheets.filter(canDecideTime).length;
  const timeWaitingFor = managerMode ? "you" : "Admin";
  const timeTabs = {
    fixes: { waiting: fixesWaiting, panel: <TimeFixesPanel fixes={shownFixes} employees={employees} crew={crew} waitingFor={timeWaitingFor} canDecide={canDecideTime} onDecide={decideTimeFix} onCorrect={authUser.role === "admin" ? correctTime : undefined} /> },
    sheets: { waiting: sheetsWaiting, panel: <TimesheetsPanel sheets={shownSheets} fixes={timeFixes} workers={sheetWorkers} crew={crew} waitingFor={timeWaitingFor} canDecide={canDecideTime} onDecide={decideTimesheet} /> },
  };
  const managerBadges = { attendance: fixesWaiting + sheetsWaiting, leave: teamLeaves.filter(forMe).length, services: teamServices.filter(forMe).length, claims: teamClaims.filter(forMe).length, contract: contractWaiting };
  // Approving managers to pick from: everyone added with the Manager user type.
  const managerAccounts = employees.filter((e) => isManager(e) && e.status !== "Inactive");
  const badges = employeeMode ? {} : managerMode ? managerBadges : { attendance: fixesWaiting + sheetsWaiting, leave: pendingCount, wfh: officeWfh.filter((r) => r.status === "Pending").length, services: allServices.filter(awaitingAdmin).length, docs: documentAlertCount(employees), contract: contractWaiting, ...(hrMode ? {} : { claims: claims.filter(awaitingAdmin).length, incidents: incidents.filter((i) => i.status === "Open").length }) };
  const visibleNotices = notices.filter((notice) => !disabledPages.includes(notice.page) && noticeVisibleTo(notice, authUser.role, myRecord.department, myRecord.id));
  setRemoteDays(remoteOverrides(wfhRequests));
  const myAnnouncements = employeeMode || managerMode ? announcements.filter((item) => reaches(item.audience, myRecord.department)) : announcements;
  const departmentNames = departments.map((dept) => dept.name);
  const departmentDataset = {
    columns: ["Department", "Department head", "Team size", "Annual budget", "Status"],
    rows: departments.map((dept) => [dept.name, dept.head, String(dept.headcount + employees.filter((e) => e.department === dept.name && !seedEmployees.some((s) => s.id === e.id)).length), `SAR ${dept.budget.toLocaleString("en-US")}`, dept.status]),
  };
  const todayAttendance = employeeAttendance?.date === localDateKey(new Date()) ? employeeAttendance : null;
  const myProfile: ProfileTarget = employeeMode || managerMode ? myRecord : "admin";
  const goToSettings = authUser.role === "admin" ? () => switchPage("Settings") : undefined;

  /** Manager portal pages: the same panels, limited to the manager's team, with the manager's first approval. */
  const renderManagerPage = () => {
    switch (page) {
      case "Attendance": return <TeamAttendancePanel {...timeTabs} team employees={siteWorkforce.filter((e) => e.status !== "Inactive")} projects={projects} crew={crew} notify={notify} />;
      case "My team": return <EmployeeDirectory employees={siteWorkforce} showPay={false} editDependents={false} onSelect={setProfileView} onExported={(n) => notify(`${n} team member${n === 1 ? "" : "s"} exported`)} notify={notify} onDependentsChange={() => undefined} />;
      case "Leave management": return <LeaveRequestsPanel leaves={teamLeaves} subtitle="Your team's leave requests. Ones you approve go to Admin for the final approval." canDecide={forMe} onUpdate={(index, status) => managerDecideLeave(teamLeaves[index], status as "Approved" | "Rejected")} />;
      case "Service requests": return <ManagerServicesPanel me={myRecord} team={teamServices} mine={myServices} employees={employees} options={serviceOptions} canDecide={forMe} onDecide={decideRequest} onSubmit={submitService} onSubmitLetter={submitLetter} />;
      case "Expense claims": return <ManagerClaimsPanel claims={teamClaims} employees={employees} projects={projects} records={payroll} managerId={authUser.employeeId} onDecide={managerDecideClaim} />;
      case "Projects": return <ProjectsPanel projects={projects} crew={activeCrew} employees={employees} crewPool={siteWorkforce} onUpdate={updateProject} onAssign={assignWorker} notify={notify} />;
      case "Crew assignment": return <CrewPanel employees={siteWorkforce} projects={projects} crew={activeCrew} onAssign={assignWorker} onOpenProject={() => switchPage("Projects")} notify={notify} />;
      case "Skills": return <SkillsTradesPanel employees={siteWorkforce} projects={projects} crew={activeCrew} catalog={skillCatalog} notify={notify}
        onAddSkill={(category, name) => { setSkillCatalog(skillCatalog.map((c) => (c.name === category ? { ...c, skills: [...c.skills, name] } : c))); notify(`${name} added to ${category}`); }}
        onChangeSkills={(id, skills) => setEmployees(employees.map((e) => (e.id === id ? { ...e, skills } : e)))} />;
      default: return null;
    }
  };
  const contractPage = () => <ContractWorkersPanel role={managerMode ? "manager" : "admin"} workers={contractWorkers} payments={contractPayments} attendance={contractAttendance} employees={employees} projects={projects} meId={authUser.employeeId}
    adding={addingContract} onCloseAdd={() => setAddingContract(false)} onAdd={addContractWorker} onEnd={endContract} onRequestPayment={requestContractPayment} onDecide={decideContractPayment} onMark={markContractAttendance} />;

  const renderPageBody = () => {
    const managerPage = managerMode ? renderManagerPage() : null;
    if (managerPage) return managerPage;
    switch (page) {
      case "Employees": return <EmployeeDirectory employees={employees} showPay={canSeePay} onSelect={setProfileView} onExported={(n) => notify(`${n} employee${n === 1 ? "" : "s"} exported`)} notify={notify}
        onDependentsChange={(id, dependents) => setEmployees((list) => list.map((e) => (e.id === id ? { ...e, dependents } : e)))} />;
      case "Leave management": return employeeMode
        ? <EmployeeLeavePanel leaves={employeeLeave} onSubmit={submitLeave} />
        : <LeaveRequestsPanel leaves={leaves} onUpdate={updateLeave} />;
      case "Attendance": return <TeamAttendancePanel {...timeTabs} employees={employees.filter((e) => e.status !== "Inactive")} projects={projects} crew={crew} notify={notify} />;
      case "My salary": return <SalaryPanel employee={myRecord} notify={notify} />;
      case "My skills": return <MySkillsPanel employee={myRecord} notify={notify}
        onChange={(skills, certificates) => setEmployees(employees.map((e) => (e.id === myRecord.id ? { ...e, skills, certificates } : e)))} />;
      case "Departments": return <ModulePanel key={page} page={page} notify={notify} dataset={departmentDataset} />;
      case "Projects": return employeeMode
        ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <ProjectsPanel projects={projects} crew={activeCrew} employees={employees} onUpdate={updateProject} onAssign={assignWorker} notify={notify} />;
      case "Crew assignment": return <CrewPanel employees={employees} projects={projects} crew={activeCrew} onAssign={assignWorker} onOpenProject={() => switchPage("Projects")} notify={notify} />;
      case "Assets": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <InventoryPanel materials={materials} vehicles={vehicles} employees={employees} onVehiclesChange={setVehicles} projects={projects} by={authUser.name} adding={addingMaterial} onCloseAdd={() => setAddingMaterial(false)} onChange={setMaterials} notify={notify} />;
      case "Clients": return <ClientsPanel book={clientBook} projects={projects} adding={addingClient} onCloseAdd={() => setAddingClient(false)} onChange={setClientBook} notify={notify} />;
      case "Finance": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <FinancePanel employees={employees} projects={projects} crew={crew} claims={claims} materials={materials} records={payroll} onDecide={decideClaim} onOpenPayroll={() => switchPage("Payroll")} notify={notify} />;
      case "Payroll": return <PayrollPanel employees={employees} claims={claims} records={payroll} notify={notify}
        onSet={(month, ids, entry) => setPayroll((all) => ({ ...all, [month]: { ...all[month], ...Object.fromEntries(ids.map((id) => [id, entry])) } }))} />;
      case "Skills": return <SkillsTradesPanel employees={employees} projects={projects} crew={activeCrew} catalog={skillCatalog} notify={notify}
        onAddSkill={(category, name) => { setSkillCatalog(skillCatalog.map((c) => (c.name === category ? { ...c, skills: [...c.skills, name] } : c))); notify(`${name} added to ${category}`); }}
        onChangeSkills={(id, skills) => setEmployees(employees.map((e) => (e.id === id ? { ...e, skills } : e)))} />;
      case "Contract workers": return contractPage();
      case "Tools & equipment": return <ToolsPanel tools={tools} projects={projects} employees={employees} adding={addingTool} onCloseAdd={() => setAddingTool(false)} onChange={setTools} notify={notify} canIssue={managerMode} />;
      case "Safety & incidents": return <SafetyPanel incidents={incidents} projects={projects} employees={employees} reporter={authUser.name} adding={loggingIncident} onCloseAdd={() => setLoggingIncident(false)} onChange={setIncidents} notify={notify} />;
      case "Reports": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <SiteReportsPanel employees={employees} projects={projects} crew={crew} activeCrew={activeCrew} notify={notify} />;
      case "Employee documents": return <WorkerDocumentsPanel employees={employees} onRenew={(employeeId, doc) => setDocumentTarget({ employeeId, doc })} onRemove={removeDocument}
        onEditEmployee={setEditingEmployee} onOpenDependents={() => switchPage("Employees")} notify={notify} />;
      case "Work from home": return employeeMode
        ? <MyWfhPanel requests={wfhRequests.filter((r) => r.employeeId === myRecord.id)} onSubmit={submitWfh} />
        : <WfhRequestsPanel requests={officeWfh} onDecide={decideWfh} />;
      case "Service requests": return employeeMode
        ? <MyServicesPanel me={myRecord} options={serviceOptions} requests={myServices} onSubmit={submitService} onSubmitLetter={submitLetter} />
        : <ServiceRequestsPanel requests={allServices} employees={employees} onDecide={decideRequest} options={serviceOptions} onOptionsChange={authUser.role === "admin" ? setServiceOptions : undefined} />;
      case "Announcements": return <AnnouncementFeed announcements={myAnnouncements} showAudience={!employeeMode} emptyText={employeeMode ? "No announcements for your department yet." : "No announcements yet. Publish one with New announcement."} />;
      case "My profile": return <MyProfilePage me={myRecord} account={authUser} notify={notify} onAddDocument={addMyDocument} leaves={leaves} tools={tools} vehicles={vehicles} adminAccount={myProfile === "admin"} people={employees} reportsTo={managerOf(employees, myRecord.id)}
        team={myProfile === "admin" ? employees.filter((e) => e.status !== "Inactive" && (isManager(e) || !managerOf(employees, e.id))) : employees.filter((e) => e.managerId === myRecord.id)} />;
      case "Settings": return <SettingsPanel holidaysOnly={hrMode} dark={dark} notify={notify} calendar={holidayCal} onCalendarChange={setHolidayCal} workHours={workHours} onWorkHoursChange={setWorkHoursState} onThemeChange={(mode) => saveTheme(mode === "Dark" || (mode === "System default" && window.matchMedia("(prefers-color-scheme: dark)").matches))} />;
      default: return <ModulePanel key={page} page={page} notify={notify} employeeMode={employeeMode} />;
    }
  };

  const renderPage = () => {
    if (page === "Dashboard" && managerMode) return <ManagerDashboard user={authUser} employees={employees} team={siteWorkforce} projects={projects} crew={activeCrew}
      waitingLeave={teamLeaves.filter(forMe)} waitingServices={teamServices.filter(forMe)} waitingClaims={teamClaims.filter(forMe)} onNavigate={switchPage} onSelectEmployee={setProfileView} />;
    if (page === "Dashboard") return employeeMode
      ? <EmployeeDashboard user={authUser} me={myRecord} docAlerts={documentAlertsFor(myRecord)} checkedIn={employeeCheckedIn} attendance={todayAttendance} onToggleAttendance={toggleEmployeeAttendance} leaves={employeeLeave} announcements={myAnnouncements} onNavigate={switchPage} />
      : <AdminDashboard user={authUser} employees={employees} leaves={leaves} pendingCount={pendingCount} requests={allServices} projects={projects} crew={activeCrew} onUpdateLeave={updateLeave} onNavigate={switchPage} onSelectEmployee={setProfileView} canOpen={canOpenPage} />;
    if (page === "Attendance" && employeeMode) return <EmployeeAttendancePanel user={authUser} employee={myRecord} checkedIn={employeeCheckedIn} attendance={todayAttendance} onToggle={toggleEmployeeAttendance} />;
    // My profile has its own banner with the person's name, so it needs no page header.
    if (page === "My profile") return renderPageBody();
    // Only pages with a real "create" action get a header button (no placeholder buttons).
    const headerActions: Record<string, { label: string; open: (el: HTMLElement) => void }> = {
      Employees: { label: "Add employee", open: (el) => { returnFocusRef.current = el; setAddingEmployee(true); } },
      Departments: { label: "New department", open: (el) => { returnFocusRef.current = el; setAddingDepartment(true); } },
      Announcements: { label: "New announcement", open: (el) => { returnFocusRef.current = el; setComposing(true); } },
      Projects: { label: "New project", open: (el) => { returnFocusRef.current = el; setAddingProject(true); } },
      "Employee documents": { label: "Add document", open: (el) => { returnFocusRef.current = el; setDocumentTarget({}); } },
      Clients: { label: "Add client", open: (el) => { returnFocusRef.current = el; setAddingClient(true); } },
      Assets: { label: "Add material", open: (el) => { returnFocusRef.current = el; setAddingMaterial(true); } },
      "Contract workers": { label: "Add contract worker", open: (el) => { returnFocusRef.current = el; setAddingContract(true); } },
      "Tools & equipment": { label: "Add tool", open: (el) => { returnFocusRef.current = el; setAddingTool(true); } },
      "Safety & incidents": { label: "Log incident", open: (el) => { returnFocusRef.current = el; setLoggingIncident(true); } },
    };
    // Managers can create projects and add tools; the other create buttons stay with Admin / HR.
    const action = employeeMode || (managerMode && !["Projects", "Tools & equipment", "Contract workers"].includes(page)) || (!managerMode && page === "Contract workers") ? undefined : headerActions[page];
    return <>
      <PageHeader title={title} description={pageDescription(page)} actions={action && <button className="primary" onClick={(event) => action.open(event.currentTarget)}>{page === "Announcements" ? <Megaphone size={15} /> : <Plus size={15} />} {action.label}</button>} />
      {renderPageBody()}
    </>;
  };

  /* ---------- layout ---------- */
  return <div className={`app ${dark ? "dark" : ""} ${employeeMode ? "employee-mode" : "admin-mode"}`}>
    <Sidebar groups={visibleGroups} page={page} onNavigate={switchPage} badges={badges} user={authUser} onSignOut={signOut} />
    <main className="main">
      <Topbar title={title} menuOpen={menu} onToggleMenu={() => setMenu(!menu)} onCloseMenu={() => setMenu(false)} navItems={navItems} onNavigate={switchPage}
        notices={visibleNotices}
        onMarkAllRead={() => setNotices(notices.map((item) => visibleNotices.some((visible) => visible.id === item.id) ? { ...item, read: true } : item))}
        onOpenNotice={(notice) => { setNotices(notices.map((item) => item.id === notice.id ? { ...item, read: true } : item)); switchPage(notice.page); }}
        dark={dark} onToggleTheme={() => saveTheme(!dark)}
        user={authUser} onViewProfile={() => switchPage("My profile")} onOpenSettings={goToSettings} onResetData={() => setConfirmingReset(true)} onSignOut={signOut} />
      {menu && <MobileDrawer groups={visibleGroups} page={page} onNavigate={switchPage} badges={badges} onClose={() => setMenu(false)} />}
      <MobileTabBar labels={employeeMode ? ["Dashboard", "Attendance", "Leave management", "My salary"] : managerMode ? ["Dashboard", "My team", "Leave management", "Projects"] : ["Dashboard", "Employees", "Attendance", "Leave management"]} items={navItems} page={page} onNavigate={switchPage} menuOpen={menu} onToggleMenu={() => setMenu(!menu)} />
      <div className="content">
        {page !== "Dashboard" && <SectionTabs groups={visibleGroups} page={page} onNavigate={switchPage} />}
        {renderPage()}
        <footer className="design-credit">Designed by <strong><a className="credit-link" href="https://clever-works.netlify.app/" target="_blank" rel="noopener noreferrer">Clever Works</a></strong></footer>
      </div>
    </main>
    <Toast message={toast} />
    {addingEmployee && <AddEmployeeModal managers={managerAccounts} people={employees} showPay={canSeePay} departments={departmentNames} skillCatalog={skillCatalog} onCreate={createEmployee} onClose={() => setAddingEmployee(false)} />}
    {addingDepartment && <AddDepartmentModal existing={departments} people={[authUser.name, ...employees.map((e) => e.name)]} onCreate={createDepartment} onClose={() => setAddingDepartment(false)} />}
    {addingProject && <AddProjectModal employees={employees} onCreate={createProject} onClose={() => setAddingProject(false)} />}
    {documentTarget && <DocumentModal target={documentTarget} employees={employees} onSave={saveDocument} onClose={() => setDocumentTarget(null)} />}
    {confirmingReset &&<ResetDataModal onClose={() => setConfirmingReset(false)} />}
    {composing && <AnnouncementComposer departments={departmentNames} onPublish={publishAnnouncement} onClose={() => setComposing(false)} />}
    {editingEmployee && <AddEmployeeModal managers={managerAccounts} people={employees} showPay={canSeePay} departments={departmentNames} employee={editingEmployee} onClose={() => setEditingEmployee(null)}
      onSave={(id, patch) => {
        setEmployees((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
        if (profileView && profileView !== "admin" && profileView.id === id) setProfileView({ ...profileView, ...patch });
        setEditingEmployee(null);
        notify("Employee details saved");
      }} />}
    {profileView && !editingEmployee && <ProfileModal profile={profileView} account={authUser} showSalary={canSeePay} onClose={() => setProfileView(null)} onOpenSettings={goToSettings && (() => { setProfileView(null); goToSettings(); })}
      onEdit={employeeMode || managerMode || profileView === "admin" ? undefined : () => setEditingEmployee(profileView)}
      onSetStatus={employeeMode || managerMode ? undefined : (id, status) => {
        setEmployees(employees.map((e) => (e.id === id ? { ...e, status } : e)));
        setProfileView(profileView === "admin" ? profileView : { ...profileView, status });
        notify(status === "Inactive" ? "Employee marked as inactive" : "Employee reactivated");
      }} />}
  </div>;
}
