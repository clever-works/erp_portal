"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Megaphone, Plus } from "lucide-react";
import { adminHiddenPages, avatarTints, cleverEmail, demoUsers, employeeNavLabels, hrNavLabels, legacyLogins, legacyPeople, nav, renamedDemoPeople, navGroups, retiredDepartments, seedAnnouncements, seedCrew, seedDepartments, seedEmployees, seedIncidents, seedLeaves, seedNotices, seedPersonalLeave, seedProjects, seedSkillCategories, seedTools, seedWfhRequests, withEmployeeDefaults } from "@/lib/data";
import type { Announcement, CrewAssignment, Department, DemoUser, Employee, EmployeeAttendance, ExpenseClaim, FieldMark, Material, PayrollRecords, HolidayCalendar, Incident, InboxNotice, Leave, NewEmployee, PersonalLeave, ProfileTarget, Project, SkillCategory, Tool, WfhRequest, WorkerDocument, LetterRequest } from "@/lib/types";
import SkillsTradesPanel from "@/components/site/SkillsTradesPanel";
import ToolsPanel from "@/components/site/ToolsPanel";
import SafetyPanel from "@/components/site/SafetyPanel";
import SiteReportsPanel from "@/components/site/SiteReportsPanel";
import InventoryPanel from "@/components/inventory/InventoryPanel";
import FinancePanel from "@/components/finance/FinancePanel";
import PayrollPanel from "@/components/finance/PayrollPanel";
import { monthLabel, payMonthFor, seedClaims, seedMaterials } from "@/lib/finance";
import { documentAlertCount, documentAlertsFor, documentRows, formatDate, reminderStage, rowLabel, type DocumentRow } from "@/lib/documents";
import ProjectsPanel from "@/components/projects/ProjectsPanel";
import AddProjectModal, { type NewProject } from "@/components/projects/AddProjectModal";
import CrewPanel from "@/components/crew/CrewPanel";
import WorkerDocumentsPanel from "@/components/documents/WorkerDocumentsPanel";
import DocumentModal, { type DocumentTarget } from "@/components/documents/DocumentModal";
import { formatRange, remoteOverrides } from "@/lib/wfh";
import { seedHolidayCalendar, setFieldMarks, setHolidayCalendar, setRemoteDays } from "@/lib/attendance";
import FieldPortal from "@/components/field/FieldPortal";
import { pushPage, replacePage, setPageHandler, useBackLayer } from "@/lib/backStack";
import type { ClaimDraft, LeaveDraft, ReportDraft } from "@/components/field/WorkerViews";
import { upsertMarks } from "@/components/field/fieldLib";
import WfhRequestsPanel from "@/components/wfh/WfhRequestsPanel";
import MyWfhPanel, { type WfhDraft } from "@/components/wfh/MyWfhPanel";
import LetterRequestsPanel from "@/components/letters/LetterRequestsPanel";
import MyLettersPanel, { type LetterDraft } from "@/components/letters/MyLettersPanel";
import { nextRefNo, seedLetterRequests } from "@/lib/letters";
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
import EmployeeAttendancePanel from "@/components/attendance/EmployeeAttendancePanel";
import SettingsPanel from "@/components/settings/SettingsPanel";
import ResetDataModal from "@/components/settings/ResetDataModal";
import ModulePanel from "@/components/modules/ModulePanel";

/** Old page names (saved notices, browser history) mapped to their current name. */
const renamedPages: Record<string, string> = { "Worker documents": "Employee documents" };
const currentPageName = (name: string) => renamedPages[name] ?? name;

type SavedState = { employees?: Employee[]; leaves?: Leave[]; dark?: boolean; checkedIn?: boolean; employeeCheckedIn?: boolean; employeeAttendance?: EmployeeAttendance | null; employeeLeave?: PersonalLeave[]; notices?: InboxNotice[]; departments?: Department[]; announcements?: Announcement[]; wfhRequests?: WfhRequest[]; letterRequests?: LetterRequest[]; projects?: Project[]; crew?: CrewAssignment[]; tools?: Tool[]; incidents?: Incident[]; timesheetApprovals?: Record<string, string>; workModeV2?: boolean; sampleV5?: boolean; backupV1?: boolean; quoteV1?: boolean; typesV1?: boolean; namesV1?: boolean; fieldMarks?: FieldMark[]; skillCatalog?: SkillCategory[]; claims?: ExpenseClaim[]; materials?: Material[]; payroll?: PayrollRecords; holidayCalendar?: HolidayCalendar; expiryDemoV1?: boolean };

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
  const [letterRequests, setLetterRequests] = useState<LetterRequest[]>(seedLetterRequests);
  const [projects, setProjects] = useState<Project[]>(seedProjects);
  const [crew, setCrew] = useState<CrewAssignment[]>(seedCrew);
  const [addingProject, setAddingProject] = useState(false);
  const [documentTarget, setDocumentTarget] = useState<DocumentTarget | null>(null);
  const [tools, setTools] = useState<Tool[]>(seedTools);
  const [incidents, setIncidents] = useState<Incident[]>(seedIncidents);
  const [timesheetApprovals, setTimesheetApprovals] = useState<Record<string, string>>({});
  const [addingTool, setAddingTool] = useState(false);
  const [loggingIncident, setLoggingIncident] = useState(false);
  const [fieldMarks, setFieldMarksState] = useState<FieldMark[]>([]);
  const [skillCatalog, setSkillCatalog] = useState<SkillCategory[]>(seedSkillCategories);
  const [claims, setClaims] = useState<ExpenseClaim[]>(seedClaims);
  const [materials, setMaterials] = useState<Material[]>(seedMaterials);
  const [payroll, setPayroll] = useState<PayrollRecords>({});
  // Saudi public holidays and Ramadan dates; admins edit them in Settings.
  const [holidayCal, setHolidayCal] = useState<HolidayCalendar>(seedHolidayCalendar);
  const [addingMaterial, setAddingMaterial] = useState(false);

  const [employees, setEmployees] = useState(seedEmployees);
  const [leaves, setLeaves] = useState(seedLeaves);
  const [notices, setNotices] = useState(seedNotices);
  const [checkedIn, setCheckedIn] = useState(false);
  const [employeeLeave, setEmployeeLeave] = useState(seedPersonalLeave);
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
          setLeaves(tracked.length === state.leaves.length ? tracked : [...tracked, ...seedLeaves.filter((seed) => !tracked.some((leave) => leave.id === seed.id))]);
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
          setEmployeeLeave(dated.length === state.employeeLeave.length ? dated : [...dated, ...seedPersonalLeave.filter((seed) => !dated.some((leave) => leave.kind === seed.kind && leave.start === seed.start))]);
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
        if (state.incidents) setIncidents(state.incidents);
        // Timesheets used to be approved a whole month at a time; approvals are now per person ("yyyy-mm|EMP-…").
        if (state.timesheetApprovals) setTimesheetApprovals(Object.fromEntries(Object.entries(state.timesheetApprovals).filter(([key]) => key.includes("|"))));
        if (state.claims) setClaims(state.claims);
        if (state.materials) setMaterials(state.materials);
        if (state.payroll) setPayroll(state.payroll);
        if (state.holidayCalendar) setHolidayCal(state.holidayCalendar);
        if (state.announcements) setAnnouncements(state.sampleV5 ? state.announcements : state.announcements.map((a) => seedAnnouncements.find((seed) => seed.id === a.id && a.title === "Design team showcase") ?? a));
        if (state.wfhRequests) setWfhRequests(state.sampleV5 ? state.wfhRequests : state.wfhRequests.map((r) => (r.id === 9001 && r.employeeId === "EMP-1042" ? seedWfhRequests().find((seed) => seed.id === 9001) ?? r : r)));
        if (state.letterRequests) setLetterRequests(state.letterRequests);
        if (state.notices) setNotices(state.notices.map((notice) => ({ ...notice, body: Object.entries(legacyPeople).reduce((body, [oldName, person]) => body.replaceAll(oldName, person.name), notice.body) })));
      } else {
        setDark(localStorage.getItem("nexus-theme") === "dark");
      }
      const savedEmail = localStorage.getItem("nexus-auth");
      const signedInEmail = savedEmail ? legacyLogins[savedEmail] ?? savedEmail : null;
      if (signedInEmail) { setAuthUser(demoUsers.find((user) => user.email === signedInEmail) ?? null); localStorage.setItem("nexus-auth", signedInEmail); replacePage("Dashboard"); }
    } catch { /* use demo defaults */ } finally { setHydrated(true); }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    // Uploaded certificate files live here too; if the browser's storage is full, keep working and say so.
    try { localStorage.setItem("nexus-erp", JSON.stringify({ employees, leaves, dark, checkedIn, employeeCheckedIn, employeeAttendance, employeeLeave, notices, departments, announcements, wfhRequests, letterRequests, projects, crew, tools, incidents, timesheetApprovals, workModeV2: true, sampleV5: true, backupV1: true, quoteV1: true, typesV1: true, namesV1: true, expiryDemoV1: true, fieldMarks, skillCatalog, claims, materials, payroll, holidayCalendar: holidayCal })); }
    catch { setToast("Browser storage is full: remove a large certificate file so changes can be saved"); }
  }, [employees, leaves, dark, checkedIn, employeeCheckedIn, employeeAttendance, employeeLeave, notices, departments, announcements, wfhRequests, letterRequests, projects, crew, tools, incidents, timesheetApprovals, fieldMarks, skillCatalog, claims, materials, payroll, holidayCal, hydrated]);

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
  const canSeePay = !hrMode;
  const canOpenPage = (value: string) => employeeMode ? employeeNavLabels.includes(value)
    : hrMode ? hrNavLabels.includes(value)
    : !nav.find((item) => item.label === value)?.employeeOnly && !adminHiddenPages.includes(value);
  /** Who is on which site right now (the full `crew` list also keeps past assignments for timesheets). */
  const activeCrew = crew.filter((c) => !c.until);

  const signIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const account = demoUsers.find((user) => user.email.toLowerCase() === loginEmail.trim().toLowerCase() && user.password === loginPassword);
    if (!account) { setLoginError("Email or password is incorrect."); return; }
    setAuthUser(account); setPage("Dashboard"); setLoginError(""); setLoginPassword(""); replacePage("Dashboard");
    localStorage.setItem("nexus-auth", account.email);
  };
  const signOut = () => { localStorage.removeItem("nexus-auth"); setAuthUser(null); setProfileView(null); setPage("Dashboard"); setLoginPassword(""); };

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
    setAddingEmployee(false); notify("Employee added successfully");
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
    setLetterRequests([{ ...draft, id, employeeId: me.id, name: me.name, initials: me.initials, color: me.color, status: "Pending", requestedAt: now }, ...letterRequests]);
    setNotices([{ id, title: "New letter request", body: `${me.name} asked for a ${draft.type} (${draft.purpose}).`, time: "Just now", createdAt: now, page: "Letter requests", read: false, audience: "admin" }, ...notices]);
    notify("Letter request sent to HR");
  };
  const decideLetter = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const request = letterRequests.find((r) => r.id === id);
    if (!request) return;
    const today = localDateKey(new Date());
    const issued = status === "Approved" ? { refNo: nextRefNo(letterRequests), issuedOn: today } : { hrNote: note || undefined };
    setLetterRequests(letterRequests.map((r) => (r.id === id ? { ...r, status, decidedOn: today, ...issued } : r)));
    const now = new Date().toISOString();
    setNotices([{ id: Date.now(), title: `Letter request ${status.toLowerCase()}`, body: status === "Approved" ? `Your ${request.type} is ready. Download the PDF from Letter requests.` : `Your ${request.type} request was rejected${note ? `: ${note}` : "."}`, time: "Just now", createdAt: now, page: "Letter requests", read: false, employeeId: request.employeeId }, ...notices]);
    notify(status === "Approved" ? `${request.name}'s ${request.type} approved` : `${request.name}'s letter request rejected`);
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
    setEmployeeLeave([{ ...request, id }, ...employeeLeave]);
    if (me) {
      setLeaves([{ id, name: me.name, kind: request.kind, dates: request.dates, initials: me.initials, color: me.color, status: "Pending", late: request.late, reason: request.reason, attachment: request.attachment, start: request.start, end: request.end }, ...leaves]);
      setNotices([{ id, title: request.late ? "Late sick leave submitted" : "New leave request", body: `${me.name} requested ${request.kind.toLowerCase()} for ${request.dates}.`, time: "Just now", createdAt: new Date().toISOString(), page: "Leave management", read: false, audience: "admin" }, ...notices]);
    }
    notify(request.late ? "Sick leave submitted (marked as late)" : "Your leave request was submitted");
  };

  /* ---------- site worker & supervisor portals ---------- */
  const saveFieldMarks = (changes: FieldMark[]) => setFieldMarksState((all) => upsertMarks(all, changes));
  const requestFieldLeave = (worker: Employee, draft: LeaveDraft, by?: string) => {
    const id = Date.now();
    const late = draft.kind === "Sick leave" && draft.start < localDateKey(new Date());
    const reason = by ? `Requested by ${by} (supervisor).${draft.reason ? ` ${draft.reason}` : ""}` : draft.reason || undefined;
    const dates = formatRange(draft.start, draft.end);
    setLeaves([{ id, name: worker.name, kind: draft.kind, dates, initials: worker.initials, color: worker.color, status: "Pending", late, reason, attachment: draft.attachment, start: draft.start, end: draft.end }, ...leaves]);
    setNotices([{ id, title: "New leave request", body: `${by ? `${by} requested` : `${worker.name} requested`} ${draft.kind.toLowerCase()} ${by ? `for ${worker.name} ` : ""}on ${dates}.`, time: "Just now", createdAt: new Date().toISOString(), page: "Leave management", read: false, audience: "admin" }, ...notices]);
    notify(by ? `Leave request sent for ${worker.name}` : "Leave request sent");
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
    setClaims([{ ...draft, id, employeeId: me.id, date: localDateKey(now), status: "Pending", submittedAt: now.toISOString() }, ...claims]);
    setNotices([{ id, title: "New expense claim", body: `${me.name} sent a ${draft.category.toLowerCase()} bill for SAR ${draft.amount.toFixed(2)}.`, time: "Just now", createdAt: now.toISOString(), page: "Finance", read: false, audience: "admin" }, ...notices]);
    notify("Claim sent to the office");
  };
  const decideClaim = (id: number, status: "Approved" | "Rejected", note?: string) => {
    const claim = claims.find((c) => c.id === id);
    if (!claim) return;
    const payMonth = status === "Approved" ? payMonthFor() : undefined;
    setClaims(claims.map((c) => (c.id === id ? { ...c, status, decidedOn: localDateKey(new Date()), payMonth, note: note || undefined } : c)));
    const name = employees.find((e) => e.id === claim.employeeId)?.name ?? "The";
    notify(status === "Approved" ? `${name}'s claim approved: paid with ${monthLabel(payMonth!).split(" ")[0]} salary` : `${name}'s claim rejected`);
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
  if (!hydrated) return <div className="auth-loading" aria-label="Loading workspace"><span className="spinner" aria-hidden="true" />Loading workspace…</div>;
  if (!authUser) { setFieldMarks(fieldMarks); return <LoginScreen dark={dark} email={loginEmail} password={loginPassword} error={loginError} onEmailChange={setLoginEmail} onPasswordChange={setLoginPassword} onSubmit={signIn} onDemoFill={(user) => { setLoginEmail(user.email); setLoginPassword(user.password); setLoginError(""); }} />; }
  setFieldMarks(fieldMarks);

  // Supervisors and site workers get their own simple phone-first portal.
  if (authUser.role === "supervisor" || authUser.role === "worker") {
    const me = employees.find((person) => person.id === authUser.employeeId) ?? withEmployeeDefaults({ id: authUser.employeeId, name: authUser.name });
    return <>
      <FieldPortal user={authUser} me={me} employees={employees} projects={projects} crew={activeCrew} marks={fieldMarks} onSaveMarks={saveFieldMarks}
        leaves={leaves} onRequestLeave={requestFieldLeave} announcements={announcements} tools={tools} incidents={incidents} onReport={reportFieldIssue}
        claims={claims} payroll={payroll} onClaim={submitClaim}
        notify={notify} dark={dark} onToggleTheme={() => saveTheme(!dark)} onSignOut={signOut} />
      <Toast message={toast} />
    </>;
  }

  /* ---------- derived ---------- */
  const title = page === "Leave management" ? "Leave Management" : page === "My salary" ? "My Salary" : page === "My skills" ? "My Skills" : page;
  const myRecord = employees.find((person) => person.id === authUser.employeeId) ?? withEmployeeDefaults({ id: authUser.employeeId, name: authUser.name });
  // Work from home is only for office staff.
  const allowed = (item: { label: string; employeeOnly?: boolean }) => employeeMode ? employeeNavLabels.includes(item.label) && (item.label !== "Work from home" || myRecord.workMode === "Office") : canOpenPage(item.label);
  const officeWfh = wfhRequests.filter((r) => employees.find((e) => e.id === r.employeeId)?.workMode !== "Site");
  const navItems = nav.filter(allowed);
  const visibleGroups = navGroups.map((group) => ({ ...group, items: group.items.filter(allowed) })).filter((group) => group.items.length);
  const pendingCount = leaves.filter((leave) => leave.status === "Pending").length;
  const badges = employeeMode ? {} : { leave: pendingCount, wfh: officeWfh.filter((r) => r.status === "Pending").length, letters: letterRequests.filter((r) => r.status === "Pending").length, docs: documentAlertCount(employees), ...(hrMode ? {} : { claims: claims.filter((c) => c.status === "Pending").length, incidents: incidents.filter((i) => i.status === "Open").length }) };
  const visibleNotices = notices.filter((notice) => noticeVisibleTo(notice, authUser.role, myRecord.department, myRecord.id));
  setRemoteDays(remoteOverrides(wfhRequests));
  const myAnnouncements = employeeMode ? announcements.filter((item) => reaches(item.audience, myRecord.department)) : announcements;
  const departmentNames = departments.map((dept) => dept.name);
  const departmentDataset = {
    columns: ["Department", "Department head", "Team size", "Annual budget", "Status"],
    rows: departments.map((dept) => [dept.name, dept.head, String(dept.headcount + employees.filter((e) => e.department === dept.name && !seedEmployees.some((s) => s.id === e.id)).length), `SAR ${dept.budget.toLocaleString("en-US")}`, dept.status]),
  };
  const todayAttendance = employeeAttendance?.date === localDateKey(new Date()) ? employeeAttendance : null;
  const myProfile: ProfileTarget = employeeMode ? myRecord : "admin";
  const goToSettings = authUser.role === "admin" ? () => switchPage("Settings") : undefined;

  const renderPageBody = () => {
    switch (page) {
      case "Employees": return <EmployeeDirectory employees={employees} showPay={canSeePay} onSelect={setProfileView} onExported={(n) => notify(`${n} employee${n === 1 ? "" : "s"} exported`)} notify={notify}
        onDependentsChange={(id, dependents) => setEmployees((list) => list.map((e) => (e.id === id ? { ...e, dependents } : e)))} />;
      case "Leave management": return employeeMode
        ? <EmployeeLeavePanel leaves={employeeLeave} onSubmit={submitLeave} />
        : <LeaveRequestsPanel leaves={leaves} onUpdate={updateLeave} />;
      case "Attendance": return <TeamAttendancePanel employees={employees.filter((e) => e.status !== "Inactive")} projects={projects} crew={crew} notify={notify} />;
      case "My salary": return <SalaryPanel employee={myRecord} notify={notify} />;
      case "My skills": return <MySkillsPanel employee={myRecord} notify={notify}
        onChange={(skills, certificates) => setEmployees(employees.map((e) => (e.id === myRecord.id ? { ...e, skills, certificates } : e)))} />;
      case "Departments": return <ModulePanel key={page} page={page} notify={notify} dataset={departmentDataset} />;
      case "Projects": return employeeMode
        ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <ProjectsPanel projects={projects} crew={activeCrew} employees={employees} onUpdate={updateProject} onAssign={assignWorker} notify={notify} />;
      case "Crew assignment": return <CrewPanel employees={employees} projects={projects} crew={activeCrew} onAssign={assignWorker} onOpenProject={() => switchPage("Projects")} notify={notify} />;
      case "Inventory": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <InventoryPanel materials={materials} projects={projects} by={authUser.name} adding={addingMaterial} onCloseAdd={() => setAddingMaterial(false)} onChange={setMaterials} notify={notify} />;
      case "Finance": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <FinancePanel employees={employees} projects={projects} crew={crew} claims={claims} materials={materials} records={payroll} onDecide={decideClaim} onOpenPayroll={() => switchPage("Payroll")} notify={notify} />;
      case "Payroll": return <PayrollPanel employees={employees} claims={claims} records={payroll} notify={notify}
        onSet={(month, ids, entry) => setPayroll((all) => ({ ...all, [month]: { ...all[month], ...Object.fromEntries(ids.map((id) => [id, entry])) } }))} />;
      case "Skills": return <SkillsTradesPanel employees={employees} projects={projects} crew={activeCrew} catalog={skillCatalog} notify={notify}
        onAddSkill={(category, name) => { setSkillCatalog(skillCatalog.map((c) => (c.name === category ? { ...c, skills: [...c.skills, name] } : c))); notify(`${name} added to ${category}`); }}
        onChangeSkills={(id, skills) => setEmployees(employees.map((e) => (e.id === id ? { ...e, skills } : e)))} />;
      case "Tools & equipment": return <ToolsPanel tools={tools} projects={projects} employees={employees} adding={addingTool} onCloseAdd={() => setAddingTool(false)} onChange={setTools} notify={notify} />;
      case "Safety & incidents": return <SafetyPanel incidents={incidents} projects={projects} employees={employees} reporter={authUser.name} adding={loggingIncident} onCloseAdd={() => setLoggingIncident(false)} onChange={setIncidents} notify={notify} />;
      case "Reports": return employeeMode ? <ModulePanel key={page} page={page} notify={notify} employeeMode />
        : <SiteReportsPanel employees={employees} projects={projects} crew={crew} activeCrew={activeCrew} notify={notify} />;
      case "Employee documents": return <WorkerDocumentsPanel employees={employees} onRenew={(employeeId, doc) => setDocumentTarget({ employeeId, doc })} onRemove={removeDocument}
        onEditEmployee={setEditingEmployee} onOpenDependents={() => switchPage("Employees")} notify={notify} />;
      case "Work from home": return employeeMode
        ? <MyWfhPanel requests={wfhRequests.filter((r) => r.employeeId === myRecord.id)} onSubmit={submitWfh} />
        : <WfhRequestsPanel requests={officeWfh} onDecide={decideWfh} />;
      case "Letter requests": return employeeMode
        ? <MyLettersPanel me={myRecord} requests={letterRequests.filter((r) => r.employeeId === myRecord.id)} onSubmit={submitLetter} />
        : <LetterRequestsPanel requests={letterRequests} employees={employees} onDecide={decideLetter} />;
      case "Announcements": return <AnnouncementFeed announcements={myAnnouncements} showAudience={!employeeMode} emptyText={employeeMode ? "No announcements for your department yet." : "No announcements yet. Publish one with New announcement."} />;
      case "Settings": return <SettingsPanel holidaysOnly={hrMode} dark={dark} notify={notify} calendar={holidayCal} onCalendarChange={setHolidayCal} onThemeChange={(mode) => saveTheme(mode === "Dark" || (mode === "System default" && window.matchMedia("(prefers-color-scheme: dark)").matches))} />;
      default: return <ModulePanel key={page} page={page} notify={notify} employeeMode={employeeMode} />;
    }
  };

  const renderPage = () => {
    if (page === "Dashboard") return employeeMode
      ? <EmployeeDashboard user={authUser} me={myRecord} docAlerts={documentAlertsFor(myRecord)} checkedIn={employeeCheckedIn} attendance={todayAttendance} onToggleAttendance={toggleEmployeeAttendance} leaves={employeeLeave} announcements={myAnnouncements} onNavigate={switchPage} />
      : <AdminDashboard user={authUser} employees={employees} leaves={leaves} pendingCount={pendingCount} letterRequests={letterRequests} projects={projects} crew={activeCrew} onUpdateLeave={updateLeave} onNavigate={switchPage} onSelectEmployee={setProfileView} canOpen={canOpenPage} />;
    if (page === "Attendance" && employeeMode) return <EmployeeAttendancePanel user={authUser} employee={myRecord} checkedIn={employeeCheckedIn} attendance={todayAttendance} onToggle={toggleEmployeeAttendance} />;
    // Only pages with a real "create" action get a header button (no placeholder buttons).
    const headerActions: Record<string, { label: string; open: (el: HTMLElement) => void }> = {
      Employees: { label: "Add employee", open: (el) => { returnFocusRef.current = el; setAddingEmployee(true); } },
      Departments: { label: "New department", open: (el) => { returnFocusRef.current = el; setAddingDepartment(true); } },
      Announcements: { label: "New announcement", open: (el) => { returnFocusRef.current = el; setComposing(true); } },
      Projects: { label: "New project", open: (el) => { returnFocusRef.current = el; setAddingProject(true); } },
      "Employee documents": { label: "Add document", open: (el) => { returnFocusRef.current = el; setDocumentTarget({}); } },
      Inventory: { label: "Add item", open: (el) => { returnFocusRef.current = el; setAddingMaterial(true); } },
      "Tools & equipment": { label: "Add tool", open: (el) => { returnFocusRef.current = el; setAddingTool(true); } },
      "Safety & incidents": { label: "Log incident", open: (el) => { returnFocusRef.current = el; setLoggingIncident(true); } },
    };
    const action = employeeMode ? undefined : headerActions[page];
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
        user={authUser} onViewProfile={(trigger) => { returnFocusRef.current = trigger; setProfileView(myProfile); }} onOpenSettings={goToSettings} onResetData={() => setConfirmingReset(true)} onSignOut={signOut} />
      {menu && <MobileDrawer groups={visibleGroups} page={page} onNavigate={switchPage} badges={badges} onClose={() => setMenu(false)} />}
      <MobileTabBar labels={employeeMode ? ["Dashboard", "Attendance", "Leave management", "My salary"] : ["Dashboard", "Employees", "Attendance", "Leave management"]} items={navItems} page={page} onNavigate={switchPage} menuOpen={menu} onToggleMenu={() => setMenu(!menu)} />
      <div className="content">
        {page !== "Dashboard" && <SectionTabs groups={visibleGroups} page={page} onNavigate={switchPage} />}
        {renderPage()}
        <footer className="design-credit">Designed by <strong><a className="credit-link" href="https://clever-works.netlify.app/" target="_blank" rel="noopener noreferrer">Clevers Work</a></strong></footer>
      </div>
    </main>
    <Toast message={toast} />
    {addingEmployee && <AddEmployeeModal showPay={canSeePay} departments={departmentNames} skillCatalog={skillCatalog} onCreate={createEmployee} onClose={() => setAddingEmployee(false)} />}
    {addingDepartment && <AddDepartmentModal existing={departments} people={[authUser.name, ...employees.map((e) => e.name)]} onCreate={createDepartment} onClose={() => setAddingDepartment(false)} />}
    {addingProject && <AddProjectModal employees={employees} onCreate={createProject} onClose={() => setAddingProject(false)} />}
    {documentTarget && <DocumentModal target={documentTarget} employees={employees} onSave={saveDocument} onClose={() => setDocumentTarget(null)} />}
    {confirmingReset &&<ResetDataModal onClose={() => setConfirmingReset(false)} />}
    {composing && <AnnouncementComposer departments={departmentNames} onPublish={publishAnnouncement} onClose={() => setComposing(false)} />}
    {editingEmployee && <AddEmployeeModal showPay={canSeePay} departments={departmentNames} employee={editingEmployee} onClose={() => setEditingEmployee(null)}
      onSave={(id, patch) => {
        setEmployees((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
        if (profileView && profileView !== "admin" && profileView.id === id) setProfileView({ ...profileView, ...patch });
        setEditingEmployee(null);
        notify("Employee details saved");
      }} />}
    {profileView && !editingEmployee && <ProfileModal profile={profileView} account={authUser} showSalary={canSeePay} onClose={() => setProfileView(null)} onOpenSettings={goToSettings && (() => { setProfileView(null); goToSettings(); })}
      onEdit={employeeMode || profileView === "admin" ? undefined : () => setEditingEmployee(profileView)}
      onSetStatus={employeeMode ? undefined : (id, status) => {
        setEmployees(employees.map((e) => (e.id === id ? { ...e, status } : e)));
        setProfileView(profileView === "admin" ? profileView : { ...profileView, status });
        notify(status === "Inactive" ? "Employee marked as inactive" : "Employee reactivated");
      }} />}
  </div>;
}
