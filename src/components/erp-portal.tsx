"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Megaphone, Plus } from "lucide-react";
import { adminHiddenPages, avatarTints, blankEmployee, disabledPages, employeeNavLabels, hrNavLabels, managerNavLabels, nav, navGroups, setCompany } from "@/lib/data";
import type { Announcement, AttendanceDay, CompanySettings, ContractAttendance, ContractPayment, ContractWorker, CrewAssignment, Department, DemoUser, Employee, EmployeeAttendance, ExpenseClaim, FieldMark, Material, PayrollRecords, Vehicle, HolidayCalendar, Incident, InboxNotice, Leave, NewEmployee, PersonalLeave, ProfileTarget, Project, SkillCategory, Tool, WfhRequest, WorkerDocument, LetterRequest, ManagerReview, ServiceOption, ServiceRequest, TimeFix, OvertimeApproval } from "@/lib/types";
import { accountTypeOf, awaitingAdmin, awaitingManager, isManager, managerOf, newReview } from "@/lib/approvals";
import MyProfilePage from "@/components/employees/MyProfilePage";
import ManagerDashboard from "@/components/manager/ManagerDashboard";
import ManagerClaimsPanel from "@/components/manager/ManagerClaimsPanel";
import SkillsTradesPanel from "@/components/site/SkillsTradesPanel";
import ToolsPanel from "@/components/site/ToolsPanel";
import ContractWorkersPanel, { type AttendanceMark, type ContractWorkerDraft, type PaymentDraft } from "@/components/contracts/ContractWorkersPanel";
import { nextContractId } from "@/lib/contracts";
import SafetyPanel from "@/components/site/SafetyPanel";
import SiteReportsPanel from "@/components/site/SiteReportsPanel";
import InventoryPanel from "@/components/inventory/InventoryPanel";
import FinancePanel from "@/components/finance/FinancePanel";
import PayrollPanel from "@/components/finance/PayrollPanel";
import { monthLabel, payMonthFor, payrollEntry } from "@/lib/finance";
import { documentAlertCount, documentAlertsFor, documentRows, formatDate, reminderStage, rowLabel, type DocumentRow } from "@/lib/documents";
import ProjectsPanel from "@/components/projects/ProjectsPanel";
import ClientsPanel from "@/components/clients/ClientsPanel";
import type { ClientBook } from "@/lib/clients";
import AddProjectModal, { type NewProject } from "@/components/projects/AddProjectModal";
import CrewPanel from "@/components/crew/CrewPanel";
import WorkerDocumentsPanel from "@/components/documents/WorkerDocumentsPanel";
import CompanyDocumentsPanel from "@/components/documents/CompanyDocumentsPanel";
import DocumentModal, { type DocumentTarget } from "@/components/documents/DocumentModal";
import { formatRange, remoteOverrides } from "@/lib/wfh";
import { setApprovedLeave, setAttendanceDays, setFieldMarks, setHolidayCalendar, setRemoteDays, setWorkHours } from "@/lib/attendance";
import FieldPortal from "@/components/field/FieldPortal";
import { pushPage, replacePage, setPageHandler, useBackLayer } from "@/lib/backStack";
import type { ClaimDraft, LeaveDraft, ReportDraft } from "@/components/field/WorkerViews";
import { upsertMarks } from "@/components/field/fieldLib";
import WfhRequestsPanel from "@/components/wfh/WfhRequestsPanel";
import MyWfhPanel, { type WfhDraft } from "@/components/wfh/MyWfhPanel";
import { nextRefNo, type LetterDraft } from "@/lib/letters";
import ServiceRequestsPanel from "@/components/services/ServiceRequestsPanel";
import ManagerServicesPanel from "@/components/services/ManagerServicesPanel";
import MyServicesPanel from "@/components/services/MyServicesPanel";
import { isLetter, type AnyRequest, type ServiceDraft } from "@/lib/services";
import { audienceLabel, noticeVisibleTo, reaches } from "@/lib/audience";
import AddDepartmentModal from "@/components/departments/AddDepartmentModal";
import AnnouncementComposer, { type AnnouncementDraft } from "@/components/announcements/AnnouncementComposer";
import AnnouncementFeed from "@/components/announcements/AnnouncementFeed";
import { formatAttendanceTime, initialsOf, localDateKey, pageDescription } from "@/lib/utils";
import SalaryPanel from "@/components/payroll/SalaryPanel";
import MySkillsPanel from "@/components/skills/MySkillsPanel";

import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { MobileDrawer, MobileTabBar } from "@/components/layout/MobileNav";
import SectionTabs from "@/components/layout/SectionTabs";
import PageHeader from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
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
import OvertimePanel from "@/components/attendance/OvertimePanel";
import { withFixes, type TimeFixDraft } from "@/lib/timesheets";
import { overtimeAmount, overtimeIsOpen, overtimeLines, overtimePayMonth, overtimeReminder, overtimeReminderMonth, type OvertimeLine } from "@/lib/overtime";
import { hoursLabel } from "@/lib/site";
import EmployeeAttendancePanel from "@/components/attendance/EmployeeAttendancePanel";
import SettingsPanel from "@/components/settings/SettingsPanel";
import ModulePanel from "@/components/modules/ModulePanel";
import { clearSavedBrowserData, supabase } from "@/lib/supabase/client";
import { notePage, startKeeping, stopKeeping, takeKeptSignIn, watchActivity } from "@/lib/keepSignedIn";
import { confirmAction } from "@/lib/i18n/lang";
import { nextEmployeeId } from "@/lib/employeeId";
import { changeLogin, loadStaffLogins, signInWith, type LoginAction, type StaffLogins } from "@/lib/logins";
import StaffLoginSection, { LoginLinkModal } from "@/components/employees/StaffLoginSection";
import { emptyPortalData, loadPortalData, renumber, savePortalData, type PortalData, type SyncUser } from "@/lib/supabase/sync";
import { clearProfilePhoto, loadProfilePhoto } from "@/lib/supabase/profilePhoto";

/** Old page names (saved notices, browser history) mapped to their current name. */
const renamedPages: Record<string, string> = { "Worker documents": "Employee documents", "Letter requests": "Service requests" };
/** A page that is switched off (disabledPages) opens the Dashboard, e.g. on a back swipe to it. */
const currentPageName = (name: string) => { const current = renamedPages[name] ?? name; return disabledPages.includes(current) ? "Dashboard" : current; };

/** The name shown for a login that has no employee record: the part of its email before the @. */
const nameFromEmail = (email: string) => { const name = email.split("@")[0].replace(/[._-]+/g, " ").trim(); return name.charAt(0).toUpperCase() + name.slice(1); };
/** True when nothing changed between two states (every list is still the same one). */
const sameData = (a: PortalData, b: PortalData) => (Object.keys(a) as (keyof PortalData)[]).every((k) => a[k] === b[k]);
/** How often a portal that stays open looks for other people's changes, and how soon it does so when someone returns to its tab. */
const REFRESH_EVERY = 5 * 60_000;
const REFRESH_ON_RETURN = 30_000;
const IDLE_MESSAGE = "You were signed out because there was no activity for 30 minutes.";
const NO_CONNECTION = "Could not connect. Check your internet connection and refresh the page.";
/** Nothing is shown before sign-in: every list starts empty and is filled from the database. */
const empty = emptyPortalData();

/**
 * App shell: holds the portal state (loaded from and saved to the database), handles sign-in,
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
  // A second press on Sign in while the first is still being checked does nothing.
  const signingIn = useRef(false);
  const openedOnce = useRef(false);
  // The Worker or Supervisor screen to open after a refresh.
  const startView = useRef("home");

  const [page, setPage] = useState("Dashboard");
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [addingDepartment, setAddingDepartment] = useState(false);
  const [composing, setComposing] = useState(false);
  const [profileView, setProfileView] = useState<ProfileTarget | null>(null);
  const [departments, setDepartments] = useState<Department[]>(empty.departments);
  const [announcements, setAnnouncements] = useState<Announcement[]>(empty.announcements);
  const [wfhRequests, setWfhRequests] = useState<WfhRequest[]>(empty.wfhRequests);
  const [letterRequests, setLetterRequests] = useState<LetterRequest[]>(empty.letterRequests);
  // Service requests (visa, Iqama, GOSI…) and the options employees choose from, which Admin manages.
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [serviceOptions, setServiceOptions] = useState<ServiceOption[]>(empty.serviceOptions);
  // Corrections to check-in times.
  const [timeFixes, setTimeFixes] = useState<TimeFix[]>([]);
  // Monthly overtime decisions: the manager first, then Admin.
  const [overtimeApprovals, setOvertimeApprovals] = useState<OvertimeApproval[]>([]);
  // Set when Attendance should open on its Overtime tab (from the dashboard or a reminder), on that month when one is given.
  const [openOvertime, setOpenOvertime] = useState<{ month?: string; at: number; /** Open the Time corrections tab instead. */ fixes?: boolean } | null>(null);
  // Changes at midnight, so a portal left open still gets the month-end overtime reminder.
  const [today, setToday] = useState(() => new Date().toDateString());
  const [projects, setProjects] = useState<Project[]>(empty.projects);
  const [crew, setCrew] = useState<CrewAssignment[]>(empty.crew);
  const [addingProject, setAddingProject] = useState(false);
  const [documentTarget, setDocumentTarget] = useState<DocumentTarget | null>(null);
  const [addingCompanyDoc, setAddingCompanyDoc] = useState(false);
  const [tools, setTools] = useState<Tool[]>(empty.tools);
  const [contractWorkers, setContractWorkers] = useState<ContractWorker[]>(empty.contractWorkers);
  const [contractPayments, setContractPayments] = useState<ContractPayment[]>(empty.contractPayments);
  const [contractAttendance, setContractAttendance] = useState<ContractAttendance[]>(empty.contractAttendance);
  const [addingContract, setAddingContract] = useState(false);
  const [incidents, setIncidents] = useState<Incident[]>(empty.incidents);
  const [timesheetApprovals, setTimesheetApprovals] = useState<Record<string, string>>({});
  const [addingTool, setAddingTool] = useState(false);
  const [loggingIncident, setLoggingIncident] = useState(false);
  const [fieldMarks, setFieldMarksState] = useState<FieldMark[]>([]);
  const [skillCatalog, setSkillCatalog] = useState<SkillCategory[]>(empty.skillCatalog);
  const [claims, setClaims] = useState<ExpenseClaim[]>(empty.claims);
  const [materials, setMaterials] = useState<Material[]>(empty.materials);
  const [payroll, setPayroll] = useState<PayrollRecords>({});
  // Saudi public holidays and Ramadan dates; admins edit them in Settings.
  const [holidayCal, setHolidayCal] = useState<HolidayCalendar>(empty.holidayCal);
  // Standard working hours a day for everyone (Admin → Settings). Time worked beyond it is overtime.
  // Company name, CR number, city and payday, shown on payslips, letters, profiles and Settings.
  const [companyInfo, setCompanyInfo] = useState<CompanySettings>(empty.company);
  const [workHours, setWorkHoursState] = useState(empty.workHours);
  const [addingMaterial, setAddingMaterial] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>(empty.vehicles);
  // Client management (Admin): clients, their purchase orders and the invoices on each PO.
  const [clientBook, setClientBook] = useState<ClientBook>(empty.clientBook);
  const [addingClient, setAddingClient] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>(empty.employees);
  // Who has a portal sign-in (Admin only), and a new "set your password" link to pass on.
  const [staffLogins, setStaffLogins] = useState<StaffLogins>(null);
  const [loginLink, setLoginLink] = useState<{ person: Employee; link: string; notSentTo?: string } | null>(null);
  // The signed-in person's manager (name and work contact), for people who can't read the manager's record.
  const [myManager, setMyManager] = useState<Employee | undefined>(undefined);
  const [leaves, setLeaves] = useState<Leave[]>(empty.leaves);
  const [notices, setNotices] = useState<InboxNotice[]>(empty.notices);
  const [employeeLeave, setEmployeeLeave] = useState<PersonalLeave[]>(empty.employeeLeave);
  const [employeeCheckedIn, setEmployeeCheckedIn] = useState(false);
  const [employeeAttendance, setEmployeeAttendance] = useState<EmployeeAttendance | null>(null);
  // Everyone's office check-ins this person may see (site check-ins are in fieldMarks).
  const [attendanceDays, setAttendanceDaysState] = useState<AttendanceDay[]>(empty.attendanceDays);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  /* ---------- opening the portal ---------- */
  useEffect(() => {
    // Only the theme and language are remembered in the browser; everything else is in the database (R, 2026-12-27).
    try { setDark(localStorage.getItem("nexus-theme") === "dark"); } catch { /* storage is blocked: light theme */ }
    // Data that earlier versions saved here is deleted.
    clearSavedBrowserData();
    // Opening the portal starts at the sign-in page (R, 2026-12-26); only a refresh keeps the person signed in (R, 2026-12-31).
    if (openedOnce.current) return;
    openedOnce.current = true;
    void resumeAfterRefresh().catch(() => setLoginError(NO_CONNECTION)).finally(() => setHydrated(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Supabase database (R, 2026-12-13) ---------- */
  // The last state written to (or read from) the database; changes are compared against it so only edits are saved.
  const dbSnapshot = useRef<PortalData | null>(null);
  const dbUser = useRef<SyncUser | null>(null);
  const portalData: PortalData = { employees, departments, leaves, employeeLeave, wfhRequests, letterRequests, announcements, notices, projects, crew, tools, incidents, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, timesheetApprovals, employeeAttendance, serviceRequests, serviceOptions, timeFixes, overtimeApprovals, company: companyInfo, attendanceDays, myManager };
  // What is on screen now, for saves and refreshes that run a moment later.
  const latestData = useRef<PortalData>(empty);
  useEffect(() => { latestData.current = portalData; });
  // Saves and refreshes run one after another, never at the same time.
  const dbQueue = useRef<Promise<void>>(Promise.resolve());
  const lastLoad = useRef(0);
  const applyPortalData = (d: PortalData) => {
    setEmployees(d.employees); setDepartments(d.departments); setLeaves(d.leaves); setEmployeeLeave(d.employeeLeave); setWfhRequests(d.wfhRequests);
    setLetterRequests(d.letterRequests); setAnnouncements(d.announcements); setNotices(d.notices); setProjects(d.projects); setCrew(d.crew); setTools(d.tools);
    setIncidents(d.incidents); setFieldMarksState(d.fieldMarks); setSkillCatalog(d.skillCatalog); setClaims(d.claims); setMaterials(d.materials); setPayroll(d.payroll);
    setHolidayCal(d.holidayCal); setWorkHoursState(d.workHours); setClientBook(d.clientBook); setContractWorkers(d.contractWorkers); setContractPayments(d.contractPayments);
    setContractAttendance(d.contractAttendance); setVehicles(d.vehicles); setTimesheetApprovals(d.timesheetApprovals);
    setServiceRequests(d.serviceRequests); setServiceOptions(d.serviceOptions); setTimeFixes(d.timeFixes); setOvertimeApprovals(d.overtimeApprovals); setCompanyInfo(d.company); setAttendanceDaysState(d.attendanceDays); setMyManager(d.myManager);
    setEmployeeAttendance(d.employeeAttendance); setEmployeeCheckedIn(!!d.employeeAttendance && !d.employeeAttendance.checkOutAt);
  };
  /** After a refresh: opens the portal again for the same person, on the same page. The database checks the sign-in again. */
  async function resumeAfterRefresh() {
    const kept = takeKeptSignIn();
    if (kept === "idle") { setLoginError(IDLE_MESSAGE); return; }
    if (!kept || !supabase) return;
    const { data, error } = await supabase.auth.setSession({ access_token: kept.accessToken, refresh_token: kept.refreshToken });
    if (error || !data.user) {
      // No internet: the sign-in is kept for the next refresh. Anything else means it is no longer valid.
      if (error && (!error.status || error.status >= 500 || error.status === 429)) { setLoginError(NO_CONNECTION); return; }
      stopKeeping();
      if (error?.code === "user_banned") setLoginError("This sign-in is switched off. Please contact your Admin.");
      return;
    }
    const problem = await connectSupabase(data.user.id, data.user.email ?? "", kept);
    if (problem) setLoginError(problem);
  }
  /** Signs in with the Supabase login: reads the person's role, then loads everything they are allowed to see. */
  async function connectSupabase(userId: string, email: string, reopen?: { page: string; view: string }): Promise<string | null> {
    if (!supabase) return "Supabase is not set up.";
    const { data: level, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError) return "The database is not responding yet. Wait a minute and try again.";
    if (level.nextLevel === "aal2" && level.currentLevel !== "aal2") { stopKeeping(); setCodeFor({ userId, email }); return null; }
    const { data: profile, error } = await supabase.from("profiles").select("role, employee_id").eq("user_id", userId).maybeSingle();
    if (error) return "The database is not responding yet. Wait a minute and try again.";
    if (!profile) { stopKeeping(); await supabase.auth.signOut(); return "This login has no portal access yet. Ask Admin to set it up."; }
    const user: SyncUser = { userId, employeeId: profile.employee_id ?? undefined };
    let data: PortalData;
    try { data = await loadPortalData(supabase, user); } catch { return "Could not load data from the database. Check your connection and try again."; }
    const me = data.employees.find((e) => e.id === profile.employee_id);
    // A login without an employee record (Admin, for now) is known only by its email.
    const name = me?.name ?? nameFromEmail(email);
    const account: DemoUser = {
      email, role: profile.role as DemoUser["role"], employeeId: me?.id ?? profile.employee_id ?? "",
      name, department: me?.department ?? "", jobTitle: me?.role ?? (profile.role === "admin" ? "Admin" : ""), initials: me?.initials || initialsOf(name),
    };
    dbUser.current = user; dbSnapshot.current = data; latestData.current = data; lastLoad.current = Date.now();
    applyPortalData(data);
    const first = reopen && roleCanOpen(account.role, currentPageName(reopen.page)) ? currentPageName(reopen.page) : "Dashboard";
    startView.current = reopen?.view ?? "home";
    startKeeping();
    setAuthUser(account); setPage(first); replacePage(first);
    void loadProfilePhoto();
    if (account.role === "admin") void loadStaffLogins().then(setStaffLogins);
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
  /** Writes what changed since the last save. Resolves when it is done, also when it failed (a message says so). */
  const saveChanges = () => {
    dbQueue.current = dbQueue.current.then(async () => {
      const before = dbSnapshot.current; const user = dbUser.current; const next = latestData.current;
      if (!supabase || !before || !user || sameData(before, next)) return;
      const { failed, renumbered } = await savePortalData(supabase, before, next, user);
      if (dbUser.current !== user) return;
      const withNewNumbers = (data: PortalData) => { let result = data; for (const change of renumbered) result = renumber(result, change); return result; };
      dbSnapshot.current = withNewNumbers(next);
      if (renumbered.length) {
        // Someone else had taken the number: show the one it really got. Lists that did not change since keep matching the snapshot.
        const shown = latestData.current; const updated = withNewNumbers(shown);
        const saved = dbSnapshot.current;
        latestData.current = Object.fromEntries((Object.keys(updated) as (keyof PortalData)[]).map((k) => [k, shown[k] === next[k] ? saved[k] : updated[k]])) as unknown as PortalData;
        applyPortalData(latestData.current);
        setToast(renumbered.map(([from, to]) => `${from} was just taken by someone else. Yours is saved as ${to}`).join(". "));
      }
      if (failed.length) setToast("Some changes could not be saved to the database");
    }).catch(() => setToast("Some changes could not be saved to the database"));
    return dbQueue.current;
  };
  /** Shows what other people changed. Skipped while a window is open or something is still being typed or saved. */
  const refreshData = () => {
    dbQueue.current = dbQueue.current.then(async () => {
      const user = dbUser.current; const before = dbSnapshot.current; const shown = latestData.current;
      const busy = () => !!document.querySelector('[role="dialog"]') || !!document.activeElement?.matches("input, textarea, select");
      if (!supabase || !user || !before || !sameData(before, shown) || busy()) return;
      const data = await loadPortalData(supabase, user);
      lastLoad.current = Date.now();
      if (dbUser.current !== user || !sameData(latestData.current, shown) || busy()) return;
      dbSnapshot.current = data; latestData.current = data;
      applyPortalData(data);
    }).catch(() => { /* no connection right now: the next round tries again */ });
  };
  // Every change is written to the database shortly after it happens (only the rows that changed).
  useEffect(() => {
    if (!supabase || !dbSnapshot.current || !dbUser.current) return;
    const timer = setTimeout(() => void saveChanges(), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, departments, leaves, employeeLeave, wfhRequests, letterRequests, announcements, notices, projects, crew, tools, incidents, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, workHours, clientBook, contractWorkers, contractPayments, contractAttendance, vehicles, timesheetApprovals, employeeAttendance, serviceRequests, serviceOptions, timeFixes, overtimeApprovals, companyInfo]);
  // Other people's changes: looked up when someone comes back to this tab, and every few minutes while it stays open.
  useEffect(() => {
    if (!authUser) return;
    const check = (age: number) => { if (document.visibilityState === "visible" && Date.now() - lastLoad.current >= age) refreshData(); };
    const back = () => check(REFRESH_ON_RETURN);
    const timer = setInterval(() => check(REFRESH_EVERY), 60_000);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);

  // 30 minutes without activity signs the person out (R, 2026-12-31).
  useEffect(() => {
    if (!authUser) return;
    return watchActivity(() => { setLoginError(IDLE_MESSAGE); void signOut(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser]);
  useEffect(() => { notePage(page); }, [page]);

  /*
   * Iqama / passport / Qiwa / insurance reminders: when a document reaches 60 days, 30 days or its expiry date,
   * the employee gets a bell notice and HR gets one summary notice. Each stage is sent once (the notice `key`),
   * and renewing the document (a new expiry date) starts a fresh cycle.
   */
  useEffect(() => {
    if (!authUser) return;
    const keyOf = (r: DocumentRow, stage: string) => `doc:${r.employee.id}:${r.doc.type}:${r.holder ?? ""}:${r.doc.expires}:${stage}`;
    // Admin and HR remind everyone; anyone else only sees their own notices, so they only handle their own documents.
    const covered = authUser.role === "admin" || authUser.role === "hr" ? employees : employees.filter((e) => e.id === authUser.employeeId);
    const due = documentRows(covered).flatMap((r) => { const stage = reminderStage(r.status); return stage ? [{ r, key: keyOf(r, stage) }] : []; });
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
  }, [employees, authUser]);

  useEffect(() => {
    const check = () => setToday(new Date().toDateString());
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, []);
  // Overtime reminder (R, 2026-12-27): two days before payday (Admin → Settings), when that month's approval opens, each manager with a team gets one bell notice.
  useEffect(() => {
    if (authUser?.role !== "manager" || !authUser.employeeId) return;
    const me = authUser.employeeId;
    const hasTeam = employees.some((e) => e.managerId === me && e.id !== me && e.status !== "Inactive");
    const reminder = overtimeReminder(overtimeLines({ employees, crew, fieldMarks, timeFixes, attendanceDays, leaves, holidayCal, workHours }, overtimeApprovals), me, hasTeam, new Date(today));
    if (!reminder) return;
    setNotices((current) => (current.some((n) => n.key === reminder.key) ? current : [{ ...reminder, id: Date.now(), time: "Just now", createdAt: new Date().toISOString(), read: false }, ...current]));
  }, [authUser, today, employees, crew, fieldMarks, timeFixes, attendanceDays, leaves, holidayCal, workHours, overtimeApprovals, companyInfo]);

  // Phone back swipe: go to the previous page instead of leaving the site; the open mobile menu closes first.
  useEffect(() => { setPageHandler((previous) => { setPage(currentPageName(previous)); setMenu(false); }); return () => setPageHandler(null); }, []);
  useBackLayer(menu, () => setMenu(false));

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 2600); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!addingEmployee && !addingDepartment && !addingProject && !documentTarget && !addingCompanyDoc && !addingTool && !addingMaterial && !loggingIncident && !composing && !profileView && returnFocusRef.current) { returnFocusRef.current.focus(); returnFocusRef.current = null; } }, [addingEmployee, addingDepartment, addingProject, documentTarget, addingCompanyDoc, addingTool, addingMaterial, loggingIncident, composing, profileView]);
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
  const roleCanOpen = (role: DemoUser["role"] | undefined, value: string) => !disabledPages.includes(value) && (value === "My profile" || (role === "employee" ? employeeNavLabels.includes(value)
    : role === "hr" ? hrNavLabels.includes(value)
    : role === "manager" ? managerNavLabels.includes(value)
    : !nav.find((item) => item.label === value)?.employeeOnly && !nav.find((item) => item.label === value)?.managerOnly && !adminHiddenPages.includes(value)));
  const canOpenPage = (value: string) => roleCanOpen(authUser?.role, value);
  /** A new request goes to the person's manager first (a notice only they see), or straight to Admin when they have none. */
  const firstApprover = (review?: ManagerReview): Pick<InboxNotice, "audience" | "managerId"> => (review ? { managerId: review.managerId } : { audience: "admin" });
  /** Who is on which site right now (the full `crew` list also keeps past assignments for timesheets). */
  const activeCrew = crew.filter((c) => !c.until);

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) { setLoginError("The portal is not connected to its database. Add the Supabase details to .env.local and restart the server."); return; }
    if (signingIn.current) return;
    signingIn.current = true;
    stopKeeping();
    setLoginError("");
    void signInWith(supabase, loginEmail, loginPassword).then(async ({ user, error }) => {
      if (error || !user) { setLoginError(error ?? "Email or password is incorrect."); return; }
      const problem = await connectSupabase(user.id, user.email ?? loginEmail.trim());
      if (problem) setLoginError(problem); else setLoginPassword("");
    }).catch(() => setLoginError("The database is not responding yet. Wait a minute and try again.")).finally(() => { signingIn.current = false; });
  };
  const signOut = async () => {
    // First of all, so refreshing the page while the last change is still being saved doesn't bring the person back.
    stopKeeping();
    // A change made just before signing out is saved first (at most 8 seconds, so signing out also works without internet).
    await Promise.race([saveChanges(), new Promise((done) => setTimeout(done, 8000))]);
    dbSnapshot.current = null; dbUser.current = null;
    // Only this browser: the same person can stay signed in on their phone.
    if (supabase) void supabase.auth.signOut({ scope: "local" });
    // Nothing of this person's data stays behind for the next one.
    applyPortalData(emptyPortalData());
    clearProfilePhoto(); setStaffLogins(null); setLoginLink(null); setCodeFor(null); setAuthUser(null); setProfileView(null); setPage("Dashboard"); setLoginPassword("");
    // Signing out after 30 minutes can happen with a window open: it must not open again for the next person.
    setEditingEmployee(null); setDocumentTarget(null); setOpenOvertime(null); setMenu(false); returnFocusRef.current = null;
    [setAddingEmployee, setAddingDepartment, setComposing, setAddingProject, setAddingCompanyDoc, setAddingContract, setAddingTool, setLoggingIncident, setAddingMaterial, setAddingClient].forEach((set) => set(false));
  };

  const saveTheme = (nextDark: boolean) => { try { localStorage.setItem("nexus-theme", nextDark ? "dark" : "light"); } catch { /* theme still changes for this session */ } setDark(nextDark); };

  const switchPage = (name: string) => {
    const value = currentPageName(name);
    if (!canOpenPage(value)) return;
    if (value !== page) pushPage(value);
    setPage(value); setMenu(false); setOpenOvertime(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".content h1")?.focus());
  };

  /** Creates, sends again, switches off or on one person's sign-in. Returns what went wrong, or "". */
  const updateLogin = async (person: Employee, change: LoginAction) => {
    const result = await changeLogin(person.id, change);
    setStaffLogins(await loadStaffLogins());
    if (result.error) return result.error;
    const email = "email" in change ? change.email : undefined;
    // The database already has this email; without this the portal would save the old one over it.
    if (email) {
      const withEmail = (list: Employee[]) => list.map((e) => (e.id === person.id ? { ...e, email } : e));
      if (dbSnapshot.current) dbSnapshot.current = { ...dbSnapshot.current, employees: withEmail(dbSnapshot.current.employees) };
      setEmployees(withEmail);
      setProfileView((view) => (view && view !== "admin" && view.id === person.id ? { ...view, email } : view));
    }
    if (result.link) setLoginLink({ person, link: result.link });
    if (result.emailed === false) {
      // The sign-in is there, only the email failed: Admin gets a link to send instead.
      const instead = await changeLogin(person.id, { action: "link" });
      if (instead.link) { setLoginLink({ person, link: instead.link, notSentTo: email ?? staffLogins?.find((l) => l.employeeId === person.id)?.email ?? person.email }); return ""; }
      return "The sign-in is ready, but the email could not be sent. Wait a few minutes and send it again.";
    }
    if (result.emailed) notify(change.action === "create" ? "Invitation sent by email" : "Email sent");
    if (change.action === "off") notify("Sign-in switched off");
    if (change.action === "on") notify("Sign-in switched on");
    return "";
  };
  const createEmployee = ({ login, email: ownEmail, ...draft }: NewEmployee) => {
    // Two people can have the same name, but not the same email: the second one gets a 2, and so on.
    const mailName = `clever${draft.name.trim().toLowerCase().replace(/\s+/g, ".")}`;
    const taken = new Set(employees.map((e) => e.email.toLowerCase()));
    let email = ownEmail ?? `${mailName}@acme.co`;
    for (let n = 2; !ownEmail && taken.has(email); n++) email = `${mailName}${n}@acme.co`;
    const added: Employee = { ...draft, id: nextEmployeeId(employees.map((e) => e.id)), email, status: "Active", initials: initialsOf(draft.name), color: avatarTints[employees.length % avatarTints.length], skills: draft.skills ?? [], certificates: [], documents: draft.documents ?? [], details: draft.details ?? {}, dependents: draft.dependents ?? [] };
    setEmployees([added, ...employees]);
    setAddingEmployee(false); notify(login ? "Employee added. Creating their sign-in…" : "Employee added successfully");
    if (!login) return;
    // The record must be in the database first. It can get another number there, so it is found again by its email.
    latestData.current = { ...latestData.current, employees: [added, ...employees] };
    void saveChanges().then(async () => {
      const saved = dbSnapshot.current?.employees.find((e) => e.email === email);
      if (!saved) return;
      const problem = await updateLogin(saved, { action: "create", accountType: saved.accountType ?? "", ...(login === "email" ? { email } : {}) });
      // Show the person, so Admin sees what is missing and can try again there.
      if (problem) { setProfileView(saved); notify(problem); }
    });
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
    // Not "highest number + 1": a worker only sees their own reports, so that number could already be taken.
    const now = new Date(); const id = now.getTime();
    const me = employees.find((e) => e.id === authUser?.employeeId);
    const severity = draft.type === "Accident" ? "High" : draft.type === "Near miss" ? "Medium" : "Low";
    setIncidents([{ id, date: localDateKey(now), time: now.toTimeString().slice(0, 5), projectId: draft.projectId, type: draft.type, severity, employeeIds: me ? [me.id] : [], description: draft.description, action: "", status: "Open", reportedBy: me?.name ?? authUser?.name ?? "Site" }, ...incidents]);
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

  const addSkill = (category: string, name: string) => {
    setSkillCatalog(skillCatalog.map((c) => (c.name === category ? { ...c, skills: [...c.skills, name], skillIds: { ...c.skillIds, [name]: Date.now() } } : c)));
    notify(`${name} added to ${category}`);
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
    if (!worker || !confirmAction(`End ${worker.name}'s contract? They can't be marked present or paid after this.`)) return;
    setContractWorkers(contractWorkers.map((w) => (w.id === id ? { ...w, status: "Ended" } : w)));
    notify(`${worker.name}'s contract ended`);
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

  /* ---------- time corrections (R, 2026-12-23): the manager first, then Admin ---------- */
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
  /** Admin corrects a day directly. */
  const correctTime = (draft: TimeFixDraft) => {
    const person = employees.find((e) => e.id === draft.employeeId);
    if (!person) return;
    const now = new Date();
    const fix: TimeFix = { ...draft, id: now.getTime(), location: markLocation(person.id, draft.date), status: "Approved", requestedAt: now.toISOString(), byAdmin: true, decidedBy: authUser?.name, decidedOn: localDateKey(now) };
    setTimeFixes([fix, ...timeFixes]);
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

  /* ---------- monthly overtime (R, 2026-12-27): the manager once a month, then Admin ---------- */
  const decideOvertime = (lines: OvertimeLine[], status: "Approved" | "Rejected", note?: string) => {
    if (!lines.length) return;
    const now = new Date(); const today = localDateKey(now); const id = now.getTime();
    const month = monthLabel(lines[0].month);
    const total = hoursLabel(lines.reduce((sum, l) => sum + l.request.minutes, 0));
    const who = lines.length === 1 ? `${lines[0].employee.name}'s overtime` : `Overtime for ${lines.length} people`;
    const stamp = { time: "Just now", createdAt: now.toISOString(), page: "Attendance", read: false };
    const review = managerStep(status, note);
    const decided = lines.map(({ employee, request }): OvertimeApproval => managerMode
      ? { ...request, managerReview: review, ...(status === "Rejected" ? { status, decidedOn: today } : {}) }
      : { ...request, status, decidedBy: authUser?.name, decidedOn: today, note: note || undefined,
        ...(status === "Approved" ? { amount: overtimeAmount(employee, request.minutes), payMonth: overtimePayMonth(payroll, employee.id, request.month) } : {}) });
    const keyOf = (a: OvertimeApproval) => `${a.month}|${a.employeeId}`;
    const keys = new Set(decided.map(keyOf));
    setOvertimeApprovals([...decided, ...overtimeApprovals.filter((a) => !keys.has(keyOf(a)))]);
    // The manager's approval tells Admin once for the whole list; people hear about the final answer.
    const fresh: InboxNotice[] = managerMode && status === "Approved"
      ? [{ ...stamp, id, title: "Overtime approved by manager", body: `${authUser?.name} approved ${lines.length === 1 ? `${lines[0].employee.name}'s overtime` : `overtime for ${lines.length} people`} for ${month} (${total}). It needs your final approval.`, audience: "admin" }]
      : decided.map((a, i) => ({ ...stamp, id: id + i, employeeId: a.employeeId, title: `Overtime ${status.toLowerCase()}`,
        body: status === "Approved" ? `Your overtime for ${month} (${hoursLabel(a.minutes)}) was approved. It is paid with your ${monthLabel(a.payMonth!)} salary.` : `Your overtime for ${month} was rejected by ${authUser?.name}${note ? `: ${note}` : "."}` }));
    setNotices([...fresh, ...notices]);
    notify(status === "Rejected" ? `${who} rejected` : managerMode ? `${who} sent to Admin` : `${who} approved`);
  };
  /** Admin: clears a decision, so the month goes back to its first approval step. Not once it has been paid. */
  const canReopenOvertime = (l: OvertimeLine) => authUser?.role === "admin" && l.saved && !(l.request.payMonth && payrollEntry(payroll, l.request.payMonth, l.employee.id).status === "Paid");
  const reopenOvertime = (l: OvertimeLine) => {
    setOvertimeApprovals(overtimeApprovals.filter((a) => a.month !== l.month || a.employeeId !== l.employee.id));
    notify(`${l.employee.name}'s overtime sent back`);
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
  setCompany(companyInfo);
  setAttendanceDays(attendanceDays);
  setApprovedLeave(leaves);
  if (!hydrated) return <div className="auth-loading" aria-label="Loading workspace"><span className="spinner" aria-hidden="true" />Loading workspace…</div>;
  // Approved time corrections are laid over the check-ins, so every attendance page shows the corrected times.
  setFieldMarks(withFixes(fieldMarks, timeFixes));
  if (!authUser) { return <LoginScreen dark={dark} email={loginEmail} password={loginPassword} error={loginError} onEmailChange={setLoginEmail} onPasswordChange={setLoginPassword} onSubmit={signIn}
    twoFactor={codeFor ? { busy: codeBusy, onSubmit: (code) => void submitCode(code), onCancel: () => { setLoginError(""); signOut(); } } : undefined} />; }

  // Supervisors and site workers get their own simple phone-first portal.
  if (authUser.role === "supervisor" || authUser.role === "worker") {
    const me = employees.find((person) => person.id === authUser.employeeId) ?? blankEmployee({ id: authUser.employeeId, name: authUser.name, email: authUser.email, initials: authUser.initials });
    return <>
      <FieldPortal startView={startView.current} user={authUser} me={me} employees={employees} projects={projects} crew={activeCrew} marks={fieldMarks} onSaveMarks={saveFieldMarks}
        crewHistory={crew} timeFixes={timeFixes} overtime={overtimeApprovals} onFixTime={requestTimeFix}
        leaves={leaves} onRequestLeave={requestFieldLeave} announcements={announcements} tools={tools} vehicles={vehicles} incidents={incidents} onReport={reportFieldIssue}
        claims={claims} payroll={payroll} onClaim={submitClaim} serviceOptions={serviceOptions} serviceRequests={[...serviceRequests, ...letterRequests]} onRequestService={submitService} onRequestLetter={submitLetter} reportsTo={managerOf(employees, me.id) ?? myManager}
        onAddDocument={addMyDocument} notify={notify} dark={dark} onToggleTheme={() => saveTheme(!dark)} onSignOut={signOut} />
      <Toast message={toast} />
    </>;
  }

  /* ---------- derived ---------- */
  const title = page === "Leave management" ? "Leave Management" : page === "My salary" ? "My Salary" : page === "My skills" ? "My Skills" : page;
  const myRecord = employees.find((person) => person.id === authUser.employeeId) ?? blankEmployee({ id: authUser.employeeId, name: authUser.name, email: authUser.email, initials: authUser.initials });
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
  // Time corrections this person sees: a manager their team's, Admin and HR everyone's.
  const canDecideTime = managerMode ? forMe : awaitingAdmin;
  const shownFixes = managerMode ? timeFixes.filter((f) => ofTeam(f.employeeId, f.managerReview)) : timeFixes;
  const fixesWaiting = shownFixes.filter(canDecideTime).length;
  const timeWaitingFor = managerMode ? "you" : "Admin";
  // Monthly overtime: a manager sees their team's, Admin everyone's. HR has no pay, so no overtime tab.
  const allOvertime = managerMode || authUser.role === "admin" ? overtimeLines({ employees, crew, fieldMarks, timeFixes, attendanceDays, leaves, holidayCal, workHours }, overtimeApprovals) : [];
  const shownOvertime = managerMode ? allOvertime.filter((l) => l.employee.id !== authUser.employeeId && ofTeam(l.employee.id, l.request.managerReview)) : allOvertime;
  const canDecideOvertime = (l: OvertimeLine) => overtimeIsOpen(l.month) && canDecideTime(l.request);
  const waitingOvertime = shownOvertime.filter(canDecideOvertime);
  const timeTabs = {
    startOnOvertime: !!openOvertime && !openOvertime.fixes, startOnFixes: !!openOvertime?.fixes,
    overtime: managerMode || authUser.role === "admin" ? { waiting: waitingOvertime.length, panel: <OvertimePanel startMonth={openOvertime?.month} lines={shownOvertime} fixes={shownFixes} manager={managerMode} canDecide={canDecideOvertime} onDecide={decideOvertime} canReopen={canReopenOvertime} onReopen={reopenOvertime} /> } : undefined,
    fixes: { waiting: fixesWaiting, panel: <TimeFixesPanel fixes={shownFixes} employees={employees} crew={crew} waitingFor={timeWaitingFor} canDecide={canDecideTime} onDecide={decideTimeFix} onCorrect={authUser.role === "admin" ? correctTime : undefined} /> },
  };
  const managerBadges = { attendance: fixesWaiting + waitingOvertime.length, leave: teamLeaves.filter(forMe).length, services: teamServices.filter(forMe).length, claims: teamClaims.filter(forMe).length, contract: contractWaiting };
  // Approving managers to pick from: everyone added with the Manager user type.
  const managerAccounts = employees.filter((e) => isManager(e) && e.status !== "Inactive");
  const badges = employeeMode ? {} : managerMode ? managerBadges : { attendance: fixesWaiting + waitingOvertime.length, leave: pendingCount, wfh: officeWfh.filter((r) => r.status === "Pending").length, services: allServices.filter(awaitingAdmin).length, docs: documentAlertCount(employees), contract: contractWaiting, ...(hrMode ? {} : { claims: claims.filter(awaitingAdmin).length, incidents: incidents.filter((i) => i.status === "Open").length }) };
  const visibleNotices = notices.filter((notice) => !disabledPages.includes(notice.page) && noticeVisibleTo(notice, authUser.role, myRecord.department, myRecord.id));
  setRemoteDays(remoteOverrides(wfhRequests));
  const myAnnouncements = employeeMode || managerMode ? announcements.filter((item) => reaches(item.audience, myRecord.department)) : announcements;
  const departmentNames = departments.map((dept) => dept.name);
  const departmentDataset = {
    columns: ["Department", "Department head", "Team size", "Status"],
    rows: departments.map((dept) => [dept.name, dept.head, String(employees.filter((e) => e.department === dept.name && e.status !== "Inactive").length), dept.status]),
  };
  const todayAttendance = employeeAttendance?.date === localDateKey(new Date()) ? employeeAttendance : null;
  const myProfile: ProfileTarget = employeeMode || managerMode ? myRecord : "admin";
  const goToSettings = authUser.role === "admin" ? () => switchPage("Settings") : undefined;

  /** Manager portal pages: the same panels, limited to the manager's team, with the manager's first approval. */
  const renderManagerPage = () => {
    switch (page) {
      case "Attendance": return <TeamAttendancePanel key={openOvertime?.at} {...timeTabs} team employees={siteWorkforce.filter((e) => e.status !== "Inactive")} projects={projects} crew={crew} notify={notify} />;
      case "My team": return <EmployeeDirectory employees={siteWorkforce} showPay={false} editDependents={false} onSelect={setProfileView} onExported={(n) => notify(`${n} team member${n === 1 ? "" : "s"} exported`)} notify={notify} onDependentsChange={() => undefined} />;
      case "Leave management": return <LeaveRequestsPanel leaves={teamLeaves} subtitle="Your team's leave requests. Ones you approve go to Admin for the final approval." canDecide={forMe} onUpdate={(index, status) => managerDecideLeave(teamLeaves[index], status as "Approved" | "Rejected")} />;
      case "Service requests": return <ManagerServicesPanel me={myRecord} team={teamServices} mine={myServices} employees={employees} options={serviceOptions} canDecide={forMe} onDecide={decideRequest} onSubmit={submitService} onSubmitLetter={submitLetter} />;
      case "Expense claims": return <ManagerClaimsPanel claims={teamClaims} employees={employees} projects={projects} records={payroll} managerId={authUser.employeeId} onDecide={managerDecideClaim} />;
      case "Projects": return <ProjectsPanel projects={projects} crew={activeCrew} employees={employees} crewPool={siteWorkforce} onUpdate={updateProject} onAssign={assignWorker} notify={notify} />;
      case "Crew assignment": return <CrewPanel employees={siteWorkforce} projects={projects} crew={activeCrew} showDocuments={false} onAssign={assignWorker} onOpenProject={() => switchPage("Projects")} notify={notify} />;
      case "Skills": return <SkillsTradesPanel employees={siteWorkforce} projects={projects} crew={activeCrew} catalog={skillCatalog} notify={notify}
        onAddSkill={addSkill}
        onChangeSkills={(id, skills) => setEmployees(employees.map((e) => (e.id === id ? { ...e, skills } : e)))} />;
      default: return null;
    }
  };
  const contractPage = () => <ContractWorkersPanel role={managerMode ? "manager" : "admin"} workers={contractWorkers} payments={contractPayments} attendance={contractAttendance} employees={employees} projects={projects} meId={authUser.employeeId}
    adding={addingContract} onCloseAdd={() => setAddingContract(false)} onAdd={addContractWorker} onEnd={endContract} onRequestPayment={requestContractPayment} onDecide={decideContractPayment} onMark={markContractAttendance} />;

  /** Pages with nothing behind them in the database yet (Tasks). */
  const nothingYet = <Card><div className="emptystate" role="status">{page === "Tasks" ? "No tasks yet." : "Nothing here yet."}</div></Card>;

  const renderPageBody = () => {
    const managerPage = managerMode ? renderManagerPage() : null;
    if (managerPage) return managerPage;
    switch (page) {
      case "Employees": return <EmployeeDirectory employees={employees} showPay={canSeePay} onSelect={setProfileView} onExported={(n) => notify(`${n} employee${n === 1 ? "" : "s"} exported`)} notify={notify}
        onDependentsChange={(id, dependents) => setEmployees((list) => list.map((e) => (e.id === id ? { ...e, dependents } : e)))} />;
      case "Leave management": return employeeMode
        ? <EmployeeLeavePanel leaves={employeeLeave} onSubmit={submitLeave} />
        : <LeaveRequestsPanel leaves={leaves} onUpdate={updateLeave} />;
      case "Attendance": return <TeamAttendancePanel key={openOvertime?.at} {...timeTabs} employees={employees.filter((e) => e.status !== "Inactive")} projects={projects} crew={crew} notify={notify} />;
      case "My salary": return <SalaryPanel employee={myRecord} records={payroll} overtime={overtimeApprovals} leaves={leaves} notify={notify} />;
      case "My skills": return <MySkillsPanel employee={myRecord} suggestions={skillCatalog.flatMap((c) => c.skills)} notify={notify}
        onChange={(skills, certificates) => setEmployees(employees.map((e) => (e.id === myRecord.id ? { ...e, skills, certificates } : e)))} />;
      case "Departments": return <ModulePanel key={page} page={page} notify={notify} dataset={departmentDataset} />;
      case "Projects": return employeeMode
        ? nothingYet
        : <ProjectsPanel projects={projects} crew={activeCrew} employees={employees} onUpdate={updateProject} onAssign={assignWorker} notify={notify} />;
      case "Crew assignment": return <CrewPanel employees={employees} projects={projects} crew={activeCrew} onAssign={assignWorker} onOpenProject={() => switchPage("Projects")} notify={notify} />;
      case "Assets": return employeeMode ? nothingYet
        : <InventoryPanel materials={materials} vehicles={vehicles} employees={employees} onVehiclesChange={setVehicles} projects={projects} by={authUser.name} adding={addingMaterial} onCloseAdd={() => setAddingMaterial(false)} onChange={setMaterials} notify={notify} />;
      case "Clients": return <ClientsPanel book={clientBook} projects={projects} adding={addingClient} onCloseAdd={() => setAddingClient(false)} onChange={setClientBook} notify={notify} />;
      case "Finance": return employeeMode ? nothingYet
        : <FinancePanel employees={employees} projects={projects} crew={crew} claims={claims} materials={materials} records={payroll} overtime={overtimeApprovals} onDecide={decideClaim} onOpenPayroll={() => switchPage("Payroll")} notify={notify} />;
      case "Payroll": return <PayrollPanel employees={employees} claims={claims} records={payroll} overtime={overtimeApprovals} notify={notify}
        onSet={(month, ids, entry) => setPayroll((all) => ({ ...all, [month]: { ...all[month], ...Object.fromEntries(ids.map((id) => [id, entry])) } }))} />;
      case "Skills": return <SkillsTradesPanel employees={employees} projects={projects} crew={activeCrew} catalog={skillCatalog} notify={notify}
        onAddSkill={addSkill}
        onChangeSkills={(id, skills) => setEmployees(employees.map((e) => (e.id === id ? { ...e, skills } : e)))} />;
      case "Contract workers": return contractPage();
      case "Tools & equipment": return <ToolsPanel tools={tools} projects={projects} employees={employees} adding={addingTool} onCloseAdd={() => setAddingTool(false)} onChange={setTools} notify={notify} canIssue={managerMode} />;
      case "Safety & incidents": return <SafetyPanel incidents={incidents} projects={projects} employees={employees} reporter={authUser.name} adding={loggingIncident} onCloseAdd={() => setLoggingIncident(false)} onChange={setIncidents} notify={notify} />;
      case "Reports": return employeeMode ? nothingYet
        : <SiteReportsPanel employees={employees} projects={projects} crew={crew} activeCrew={activeCrew} overtime={overtimeApprovals} notify={notify} />;
      case "Employee documents": return <WorkerDocumentsPanel employees={employees} onRenew={(employeeId, doc) => setDocumentTarget({ employeeId, doc })} onRemove={removeDocument}
        onEditEmployee={setEditingEmployee} onOpenDependents={() => switchPage("Employees")} notify={notify} />;
      case "Documents": return <CompanyDocumentsPanel notify={notify}
        admin={authUser.role === "admin" ? { departments: departmentNames, name: authUser.name, adding: addingCompanyDoc, onCloseAdd: () => setAddingCompanyDoc(false) } : undefined} />;
      case "Work from home": return employeeMode
        ? <MyWfhPanel requests={wfhRequests.filter((r) => r.employeeId === myRecord.id)} onSubmit={submitWfh} />
        : <WfhRequestsPanel requests={officeWfh} onDecide={decideWfh} />;
      case "Service requests": return employeeMode
        ? <MyServicesPanel me={myRecord} options={serviceOptions} requests={myServices} onSubmit={submitService} onSubmitLetter={submitLetter} />
        : <ServiceRequestsPanel requests={allServices} employees={employees} onDecide={decideRequest} options={serviceOptions} onOptionsChange={authUser.role === "admin" ? setServiceOptions : undefined} />;
      case "Announcements": return <AnnouncementFeed announcements={myAnnouncements} showAudience={!employeeMode} emptyText={employeeMode ? "No announcements for your department yet." : "No announcements yet. Publish one with New announcement."} />;
      case "My profile": return <MyProfilePage me={myRecord} account={authUser} notify={notify} onAddDocument={addMyDocument}
        onChangeCertificates={authUser.role === "admin" ? (certificates) => setEmployees(employees.map((e) => (e.id === myRecord.id ? { ...e, certificates } : e))) : undefined} leaves={leaves} tools={tools} vehicles={vehicles} adminAccount={myProfile === "admin"} people={employees} reportsTo={managerOf(employees, myRecord.id) ?? myManager}
        team={myProfile === "admin" ? employees.filter((e) => e.status !== "Inactive" && (isManager(e) || !managerOf(employees, e.id))) : employees.filter((e) => e.managerId === myRecord.id)} />;
      case "Settings": return <SettingsPanel holidaysOnly={hrMode} dark={dark} notify={notify} calendar={holidayCal} onCalendarChange={setHolidayCal} workHours={workHours} onWorkHoursChange={setWorkHoursState} company={companyInfo} onCompanyChange={setCompanyInfo} onThemeChange={(mode) => saveTheme(mode === "Dark" || (mode === "System default" && window.matchMedia("(prefers-color-scheme: dark)").matches))} />;
      default: return nothingYet;
    }
  };

  const renderPage = () => {
    if (page === "Dashboard" && managerMode) return <ManagerDashboard user={authUser} employees={employees} team={siteWorkforce} projects={projects} crew={activeCrew}
      waitingLeave={teamLeaves.filter(forMe)} waitingServices={teamServices.filter(forMe)} waitingClaims={teamClaims.filter(forMe)} waitingOvertime={waitingOvertime} onReviewOvertime={() => { switchPage("Attendance"); setOpenOvertime({ at: Date.now() }); }} onNavigate={switchPage} onSelectEmployee={setProfileView} />;
    if (page === "Dashboard") return employeeMode
      ? <EmployeeDashboard user={authUser} me={myRecord} docAlerts={documentAlertsFor(myRecord)} checkedIn={employeeCheckedIn} attendance={todayAttendance} onToggleAttendance={toggleEmployeeAttendance} leaves={leaves} announcements={myAnnouncements} onNavigate={switchPage} />
      : <AdminDashboard user={authUser} departments={departments} employees={employees} leaves={leaves} pendingCount={pendingCount} requests={allServices} projects={projects} crew={activeCrew} incidents={incidents} finance={{ claims, payroll, overtime: overtimeApprovals, clientBook, contractPayments }}
        timeWaiting={{ fixes: fixesWaiting, overtime: timeTabs.overtime?.waiting }} onReviewTime={(tab) => { switchPage("Attendance"); setOpenOvertime({ at: Date.now(), fixes: tab === "fixes" }); }} onUpdateLeave={updateLeave} onNavigate={switchPage} onSelectEmployee={setProfileView} canOpen={canOpenPage} />;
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
      // Only Admin adds company documents; the database refuses anyone else.
      ...(authUser.role === "admin" ? { Documents: { label: "Add document", open: (el: HTMLElement) => { returnFocusRef.current = el; setAddingCompanyDoc(true); } } } : {}),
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
        onOpenNotice={(notice) => { setNotices(notices.map((item) => item.id === notice.id ? { ...item, read: true } : item)); switchPage(notice.page); const month = overtimeReminderMonth(notice); if (month) setOpenOvertime({ month, at: Date.now() }); }}
        dark={dark} onToggleTheme={() => saveTheme(!dark)}
        user={authUser} onViewProfile={() => switchPage("My profile")} onOpenSettings={goToSettings} onSignOut={signOut} />
      {menu && <MobileDrawer groups={visibleGroups} page={page} onNavigate={switchPage} badges={badges} onClose={() => setMenu(false)} />}
      <MobileTabBar labels={employeeMode ? ["Dashboard", "Attendance", "Leave management", "My salary"] : managerMode ? ["Dashboard", "My team", "Leave management", "Projects"] : ["Dashboard", "Employees", "Attendance", "Leave management"]} items={navItems} page={page} onNavigate={switchPage} menuOpen={menu} onToggleMenu={() => setMenu(!menu)} />
      <div className="content">
        {page !== "Dashboard" && <SectionTabs groups={visibleGroups} page={page} onNavigate={switchPage} />}
        {renderPage()}
        <footer className="design-credit">Designed by <strong><a className="credit-link" href="https://clever-works.netlify.app/" target="_blank" rel="noopener noreferrer">Clever Works</a></strong></footer>
      </div>
    </main>
    <Toast message={toast} />
    {addingEmployee && <AddEmployeeModal managers={managerAccounts} people={employees} showPay={canSeePay} canCreateLogin={authUser.role === "admin" && staffLogins !== null} departments={departmentNames} skillCatalog={skillCatalog} onCreate={createEmployee} onClose={() => setAddingEmployee(false)} />}
    {addingDepartment && <AddDepartmentModal existing={departments} people={[authUser.name, ...employees.map((e) => e.name)]} onCreate={createDepartment} onClose={() => setAddingDepartment(false)} />}
    {addingProject && <AddProjectModal employees={employees} onCreate={createProject} onClose={() => setAddingProject(false)} />}
    {documentTarget && <DocumentModal target={documentTarget} employees={employees} onSave={saveDocument} onClose={() => setDocumentTarget(null)} />}
    {composing && <AnnouncementComposer departments={departmentNames} onPublish={publishAnnouncement} onClose={() => setComposing(false)} />}
    {editingEmployee && <AddEmployeeModal managers={managerAccounts} people={employees} showPay={canSeePay} departments={departmentNames} employee={editingEmployee} onClose={() => setEditingEmployee(null)}
      onSave={(id, patch) => {
        setEmployees((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
        if (profileView && profileView !== "admin" && profileView.id === id) setProfileView({ ...profileView, ...patch });
        setEditingEmployee(null);
        notify("Employee details saved");
      }} />}
    {profileView && !editingEmployee && <ProfileModal profile={profileView} account={authUser} showSalary={canSeePay} onClose={() => setProfileView(null)}
      login={authUser.role === "admin" && profileView !== "admin" ? <StaffLoginSection key={profileView.id} person={profileView} logins={staffLogins} isMe={profileView.id === authUser.employeeId} onChange={(change) => updateLogin(profileView, change)} /> : undefined}
      onOpenSettings={goToSettings && (() => { setProfileView(null); goToSettings(); })}
      onEdit={employeeMode || managerMode || profileView === "admin" ? undefined : () => setEditingEmployee(profileView)}
      onSetStatus={employeeMode || managerMode ? undefined : (id, status) => {
        setEmployees(employees.map((e) => (e.id === id ? { ...e, status } : e)));
        setProfileView(profileView === "admin" ? profileView : { ...profileView, status });
        const stillOpen = status === "Inactive" && staffLogins?.some((l) => l.employeeId === id && l.status !== "off");
        notify(stillOpen ? "Employee marked as inactive. Their sign-in still works: switch it off here too." : status === "Inactive" ? "Employee marked as inactive" : "Employee reactivated");
      }} />}
    {loginLink && <LoginLinkModal {...loginLink} onClose={() => setLoginLink(null)} />}
  </div>;
}
