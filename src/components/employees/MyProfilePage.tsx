import { useState, type CSSProperties, type ReactNode } from "react";
import { Award, BadgeCheck, Box, BriefcaseBusiness, Building2, CalendarDays, Camera, Car, Eye, EyeOff, FileText, FolderOpen, Hash, HeartPulse, IdCard, KeyRound, Landmark, Lock, Mail, Phone, ShieldCheck, Upload, UserCheck, UserRound, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
import type { DemoUser, Employee, Leave, Tool, Vehicle, WorkerDocument } from "@/lib/types";
import { removeProfilePhoto, saveProfilePhoto, useProfilePhoto } from "@/lib/supabase/profilePhoto";
import { ChangePasswordForm, TwoFactorSetup } from "./ProfileSecurity";
import UploadDocumentModal from "./UploadDocumentModal";
import { company } from "@/lib/data";
import { daysLeftLabel, documentRows, formatDate, rowLabel } from "@/lib/documents";
import { accountTypeOf, adminFor } from "@/lib/approvals";
import Badge from "@/components/ui/Badge";
import { Avatar, MiniAvatar } from "@/components/ui/Avatar";
import MiniDonut from "@/components/ui/MiniDonut";
import { CertificateList, SkillChips } from "@/components/skills/SkillsView";
import { ANNUAL_LEAVE_DAYS, leaveBalance } from "@/components/field/fieldLib";
import { sheetValue } from "./ProfileModal";

type Props = {
  me: Employee; account: DemoUser;
  /** The approving manager (from the employee's record); undefined for managers and Admin. */
  reportsTo?: Employee;
  /** People who report to this person (managers). */
  team?: Employee[];
  /** Everyone on the team, to find Admins added from Employees. */
  people?: Employee[];
  /** The Admin / HR account: no "Reports to", and only the account cards when it has no employee record. */
  adminAccount?: boolean;
  /** Phone layout for the site worker portal. */
  compact?: boolean;
  leaves?: Leave[]; tools?: Tool[]; vehicles?: Vehicle[];
  notify: (message: string) => void;
  /** Adds a document the person uploaded to their own record. */
  onAddDocument: (doc: WorkerDocument) => void;
};

/** One colour per topic; the colours are the --tone-* tokens in globals.css. */
type Tone = "blue" | "sky" | "indigo" | "teal" | "red" | "green" | "purple" | "slate" | "gold";
type Row = [label: string, value: ReactNode];
type Stat = { label: string; value: number; icon: LucideIcon };
type Tab = "profile" | "dependents" | "skills" | "team" | "password" | "twofactor";
type TabItem = { id: Tab; label: string; icon: LucideIcon; count?: number };
const securityTabs: TabItem[] = [{ id: "password", label: "Change password", icon: KeyRound }, { id: "twofactor", label: "Two-factor sign-in", icon: ShieldCheck }];

/** The person's photo (or initials) in the banner, with a camera button to change it. */
function ProfilePhoto({ initials, notify }: { initials: string; notify: (message: string) => void }) {
  const photo = useProfilePhoto();
  const [busy, setBusy] = useState(false);
  const run = async (job: Promise<string | null>, done: string) => { setBusy(true); const problem = await job.catch(() => "Your photo could not be saved. Try again later."); setBusy(false); notify(problem ?? done); };
  return <div className="pf-photo">
    <Avatar initials={initials} large photo={photo} />
    <label className={`pf-photo-btn${busy ? " busy" : ""}`} title={photo ? "Change photo" : "Add photo"}>
      <Camera size={16} aria-hidden="true" />
      <input type="file" accept="image/*" disabled={busy} aria-label={photo ? "Change photo" : "Add photo"}
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run(saveProfilePhoto(file), "Photo saved"); }} />
    </label>
    {photo && <button type="button" className="pf-photo-remove" disabled={busy} onClick={() => void run(removeProfilePhoto(), "Photo removed")}>Remove photo</button>}
  </div>;
}

function Section({ title, count, icon: Icon, tone, action, children }: { title: string; count?: number; icon: LucideIcon; tone: Tone; action?: ReactNode; children: ReactNode }) {
  return <section className={`card pf-card tone-${tone}`}>
    <header className="pf-card-head"><span className="pf-card-icon"><Icon size={17} aria-hidden="true" /></span><h2>{title}</h2>{count !== undefined && <span className="pf-count">{count}</span>}{action}</header>
    <div className="pf-card-body">{children}</div>
  </section>;
}

const blank = (value: ReactNode) => value === "" || value === "—" || value == null;
/** Only the details that are filled in; the empty ones are named once in a single quiet line instead of a column of dashes. */
function Rows({ items }: { items: Row[] }) {
  const filled = items.filter(([, value]) => !blank(value));
  const missing = items.filter(([, value]) => blank(value));
  return <>
    {filled.length > 0 && <dl className="pf-rows">{filled.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{typeof value === "string" ? <bdi>{value}</bdi> : value}</dd></div>)}</dl>}
    {missing.length > 0 && <p className="pf-missing"><b>Not added yet</b>{missing.map(([label]) => <span key={label}>{label}</span>)}</p>}
  </>;
}

/** People rows: name, job and department only, no user-type or status tags (R, 2026-12-17). */
const People = ({ list }: { list: Employee[] }) => <ul className="pf-people">{list.map((e) => <li key={e.id}>
  <MiniAvatar initials={e.initials} color={e.color} /><div className="pf-person"><strong>{e.name}</strong><small>{e.department}</small></div><span className="pf-job">{e.role}</span>
</li>)}</ul>;

/** Share of a year that is left on a document, for the thin bar on its tile. */
const yearLeft = (days: number) => `${Math.max(4, Math.min(100, Math.round((days / 365) * 100)))}%`;
const docTone = (status: string) => (status === "Valid" ? "green" : status === "Expired" ? "red" : "gold");

/** Whole years between a yyyy-mm-dd date and today. */
function yearsSince(date?: string) {
  if (!date) return undefined;
  const from = new Date(`${date}T00:00:00`); const now = new Date();
  const years = now.getFullYear() - from.getFullYear();
  return Math.max(0, now < new Date(now.getFullYear(), from.getMonth(), from.getDate()) ? years - 1 : years);
}

/**
 * "My profile" page. Layout from R's reference (2026-12-17): tabs, a dark banner with the person and key facts,
 * then one colour-coded card per topic with a label and value on each line. Pay is hidden until the eye button is pressed.
 */
export default function MyProfilePage({ me, account, reportsTo, team = [], adminAccount = false, compact = false, people = [], leaves = [], tools = [], vehicles = [], notify, onAddDocument }: Props) {
  const [showPay, setShowPay] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [tab, setTab] = useState<Tab>("profile");
  // The built-in Admin account has no employee record, so only its account details are real.
  const hasRecord = !adminAccount || people.some((e) => e.id === me.id);
  const name = hasRecord ? me.name : account.name;
  const role = hasRecord ? me.role : account.jobTitle;
  const department = hasRecord ? me.department : account.department;
  const Heading = compact ? "h2" : "h1";
  const pick = (...headers: string[]): Row[] => headers.map((h) => [h, sheetValue(me, h)]);

  // Admin is at the top (R, 2026-12-08): the managers, and anyone with no manager, report to Admin.
  const managers = adminAccount ? team.filter((e) => accountTypeOf(e) === "Manager" && adminFor(e, people)?.employeeId === account.employeeId) : [];
  const direct = adminAccount ? team.filter((e) => accountTypeOf(e) !== "Manager" && accountTypeOf(e) !== "Admin") : [];

  const hero = (stats: Stat[]) => <section className="card pf-hero">
    <ProfilePhoto initials={hasRecord ? me.initials : account.initials} notify={notify} />
    <div className="pf-hero-copy">
      <div className="pf-hero-name"><Heading tabIndex={-1} data-no-translate>{name}</Heading><Badge value={hasRecord ? me.status : "Active"} /></div>
      <p><span>{role}</span>{hasRecord && <> <span aria-hidden="true">·</span> <span>{me.workMode}</span></>}</p>
      <ul className="pf-chips">
        <li><Hash size={13} aria-hidden="true" /><bdi>{account.employeeId || me.id}</bdi></li>
        <li><Mail size={13} aria-hidden="true" /><bdi>{account.email}</bdi></li>
        <li><Building2 size={13} aria-hidden="true" /><span>{department}</span></li>
      </ul>
    </div>
    <ul className="pf-stats">{stats.map(({ label, value, icon: Icon }) => <li key={label}><Icon size={17} aria-hidden="true" /><b>{value}</b><span>{label}</span></li>)}</ul>
  </section>;

  const managersCard = <Section tone="gold" icon={UserCheck} title="Managers who report to you" count={managers.length}>
    {managers.length ? <People list={managers} /> : <p className="form-hint">No managers yet. Add one from Employees with the user type Manager.</p>}
  </Section>;
  const directCard = direct.length > 0 && <Section tone="indigo" icon={Users} title="Reporting directly to you" count={direct.length}><People list={direct} /></Section>;

  const tabBar = (tabs: TabItem[], note?: ReactNode) => <div className="pf-bar">
    <div className="card pf-tabs" role="group" aria-label="My profile">{tabs.map(({ id, label, icon: Icon, count }) => <button key={id} type="button" className={tab === id ? "active" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>
      <Icon size={16} aria-hidden="true" /><span>{label}</span>{!!count && <b>{count}</b>}
    </button>)}</div>
    {note}
  </div>;
  const security = <>
    {tab === "password" && <Section tone="blue" icon={KeyRound} title="Change password"><ChangePasswordForm email={account.email} notify={notify} /></Section>}
    {tab === "twofactor" && <Section tone="teal" icon={ShieldCheck} title="Two-factor sign-in"><TwoFactorSetup notify={notify} /></Section>}
  </>;

  if (!hasRecord) return <div className={`my-profile${compact ? " compact" : ""}`}>
    {hero([{ label: "Managers", value: managers.length, icon: UserCheck }, { label: "Direct reports", value: direct.length, icon: Users }, { label: "Team members", value: people.filter((e) => e.status !== "Inactive").length, icon: BriefcaseBusiness }])}
    {/* Name, role, ID, email and department are in the banner, so the cards only add what is new. */}
    {tabBar([{ id: "profile", label: "My profile", icon: UserRound }, ...securityTabs])}
    {security}
    {tab === "profile" && <div className={`pf-split${direct.length ? "" : " single"}`}>
      <div className="pf-stack">
        {managersCard}
        <Section tone="teal" icon={Landmark} title="Company"><Rows items={[["Company name", company.name], ["CR number", <bdi key="cr">{company.crNumber}</bdi>], ["Work location", company.city], ["Portal", account.role === "hr" ? "HR" : "Admin"]]} /></Section>
      </div>
      {directCard}
    </div>}
  </div>;

  const docs = documentRows([{ ...me, status: "Active" }]);
  const admin = adminAccount ? undefined : adminFor(me, people);
  const boss = admin ? { initials: admin.initials, color: "#bbefff", name: admin.name, job: `${admin.jobTitle} · ${admin.department}`, email: admin.email, phone: "—" }
    : reportsTo ? { initials: reportsTo.initials, color: reportsTo.color, name: reportsTo.name, job: `${reportsTo.role} · ${reportsTo.department}`, email: reportsTo.email, phone: reportsTo.phone } : undefined;
  const pay = (header: string): Row => [header, showPay ? sheetValue(me, header) : <span key={header} className="pf-masked" aria-label="Hidden">••••••</span>];
  const myTools = tools.filter((t) => t.employeeId === me.id && t.status === "Issued");
  const myVehicles = vehicles.filter((v) => v.driverId === me.id);
  const assets = [...myVehicles.map((v) => ({ key: v.id, icon: Car, name: `${v.make} ${v.model}`, ref: v.plate })), ...myTools.map((t) => ({ key: t.id, icon: Wrench, name: t.name, ref: t.serial }))];
  const myPending = leaves.filter((l) => l.name === me.name && l.status === "Pending").length;
  const leaveLeft = leaveBalance(leaves, me.name);
  const dependents = me.dependents ?? [];
  const skills = me.skills ?? [];
  const certificates = me.certificates ?? [];
  const years = yearsSince(me.details?.hireDate);

  const tabs: TabItem[] = [
    { id: "profile", label: "My profile", icon: UserRound },
    // Dependents always shows (R, 2026-12-17); skills and team are left out when there is nothing inside.
    { id: "dependents", label: "Dependents", icon: Users, count: dependents.length },
    ...(skills.length + certificates.length ? [{ id: "skills" as const, label: "Skills and certificates", icon: Award, count: skills.length + certificates.length }] : []),
    ...(!adminAccount && team.length ? [{ id: "team" as const, label: "My team", icon: UserCheck, count: team.length }] : []),
    ...securityTabs,
  ];

  return <div className={`my-profile${compact ? " compact" : ""}`}>
    {hero([{ label: "Leave days left", value: leaveLeft, icon: CalendarDays }, { label: "Documents to renew", value: docs.filter((r) => r.status !== "Valid").length, icon: FileText },
      ...(years === undefined ? [] : [{ label: "Years of service", value: years, icon: Award }]), ...(!adminAccount && team.length ? [{ label: "Team members", value: team.length, icon: Users }] : [])])}
    {tabBar(tabs, (tab === "profile" || tab === "dependents") && <p className="pf-readonly"><Lock size={13} aria-hidden="true" /> View only. To change any of your details, ask Admin.</p>)}
    {security}

    {tab === "profile" && <>
      <div className="pf-grid">
        <Section tone="blue" icon={UserRound} title="Personal"><Rows items={[["Full name", me.name], ...pick("Father's Name", "Gender", "Date of Birth", "Nationality", "Marital Status", "Education")]} /></Section>
        <div className="pf-stack">
          <Section tone="sky" icon={Mail} title="Contact"><Rows items={[["Email", me.email], ...(account.email !== me.email ? [["Sign-in email", account.email] as Row] : []), ["Mobile no", <bdi key="phone">{me.phone}</bdi>], ...(me.extension !== "—" ? [["Extension", me.extension] as Row] : []), ["Home address", me.details?.homeAddress || "—"]]} /></Section>
          {!adminAccount && <Section tone="gold" icon={UserCheck} title="Reports to">
            {boss ? <>
              <div className="reports-to-person"><MiniAvatar initials={boss.initials} color={boss.color} />
                <div><strong>{boss.name}</strong><small>{boss.job}</small>
                  <span className="reports-to-contact"><span><Mail size={13} aria-hidden="true" /> {boss.email}</span>{boss.phone !== "—" && <span><Phone size={13} aria-hidden="true" /> <bdi>{boss.phone}</bdi></span>}</span></div></div>
              <p className="pf-note">{admin ? "Your own leave, letter requests and claims go to Admin for approval." : "Your leave, letter requests and claims go to them first, then to Admin."}</p>
            </> : <p className="form-hint">{accountTypeOf(me) === "Manager" ? "You report to Admin. Your own leave, letters and claims go straight to Admin." : "No manager is set for you yet. Your requests go straight to Admin."}</p>}
          </Section>}
        </div>
        <div className="pf-stack">
          <Section tone="indigo" icon={BriefcaseBusiness} title="Employment"><Rows items={[["User type", accountTypeOf(me)], ["Line manager", sheetValue(me, "Manager")], ...pick("Work Location", "Cost Center", "Hire Date"), ...(me.details?.lastWorkingDate ? pick("Last Working Date") : [])]} /></Section>
          <Section tone="slate" icon={Box} title="Assets assigned" count={assets.length}>
            {assets.length === 0 ? <p className="form-hint">No assets assigned.</p>
              : <ul className="pf-assets">{assets.map(({ key, icon: Icon, name: label, ref }) => <li key={key}><span className="pf-doc-icon"><Icon size={16} aria-hidden="true" /></span><strong>{label}</strong><small><bdi>{ref}</bdi></small></li>)}</ul>}
          </Section>
        </div>
      </div>

      <Section tone="teal" icon={FolderOpen} title="My documents" count={docs.length} action={<button type="button" className="pf-upload" onClick={() => setUploading(true)}><Upload size={15} aria-hidden="true" /><span>Upload</span></button>}>
        {docs.length === 0 ? <p className="form-hint">No documents yet. Upload your first one.</p>
          : <ul className="pf-docs">{docs.map((r) => <li key={`${r.doc.id}-${r.doc.type}-${r.holder ?? ""}`} className={`tone-${docTone(r.status)}`}>
            <span className="pf-doc-icon"><FileText size={18} aria-hidden="true" /></span>
            <div className="pf-person"><strong>{rowLabel(r)}</strong><small><bdi>{r.doc.number}</bdi></small>{r.doc.file && <a className="attachment-link" href={r.doc.file.dataUrl} download={r.doc.file.name}>{r.doc.file.name}</a>}</div>
            <span className="pf-doc-bar" aria-hidden="true"><i style={{ "--left": yearLeft(r.daysLeft) } as CSSProperties} /></span>
            <small className="pf-doc-left">{daysLeftLabel(r.daysLeft)}</small>
            <span className="pf-doc-date">{formatDate(r.doc.expires)}</span>
            <Badge value={r.status} />
          </li>)}</ul>}
      </Section>

      <div className="pf-grid four">
        {/* Iqama, passport and other expiry dates are on the document tiles above. */}
        <Section tone="red" icon={IdCard} title="Identity and permits"><Rows items={pick("Visa Type", "Sponsor", "Profession", "GOSI Start date", "Qiwa Start date", "Qiwa End date")} /></Section>
        {account.role !== "hr" && <Section tone="green" icon={Wallet} title="Banking and salary" action={<button type="button" className="pf-eye" onClick={() => setShowPay(!showPay)} aria-pressed={showPay} aria-label={showPay ? "Hide salary" : "Show salary"} title={showPay ? "Hide salary" : "Show salary"}>{showPay ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}</button>}>
          <Rows items={[["Bank", sheetValue(me, "Salary account Bank Name")], ["IBAN", blank(sheetValue(me, "BANK IBAN")) ? "" : <bdi key="iban" className="pf-iban">{sheetValue(me, "BANK IBAN")}</bdi>], ...(showPay ? ["Gross Salary (SAR)", "Basic (SAR)", "Housing (SAR)", "Transport (SAR)", "Deductions (SAR)"] : ["Gross Salary (SAR)"]).map(pay), ["End of service included", sheetValue(me, "End of services Included YES/NO")]]} />
        </Section>}
        <Section tone="sky" icon={HeartPulse} title="Medical insurance"><Rows items={pick("Insurance Company", "Insurance No", "Insurance Class", "Insurance Expiry Date")} /></Section>
        <Section tone="purple" icon={CalendarDays} title="Leave">
          <div className="pf-leave"><MiniDonut label="Annual leave" center={String(leaveLeft)} segments={[{ label: "Left", value: leaveLeft, color: "var(--tone-purple)" }, { label: "Used", value: ANNUAL_LEAVE_DAYS - leaveLeft, color: "var(--chart-warm)" }]} /></div>
          <Rows items={[["Yearly leave", `${ANNUAL_LEAVE_DAYS} days`], ["Waiting for approval", String(myPending)]]} />
        </Section>
      </div>
      {adminAccount && <>{managersCard}{directCard}</>}
    </>}

    {tab === "dependents" && dependents.length === 0 && <Section tone="gold" icon={Users} title="Dependents"><p className="form-hint">No dependents on your record. Ask Admin to add your family members.</p></Section>}
    {tab === "dependents" && dependents.length > 0 && (
      <div className="pf-grid">{dependents.map((d, i) => <Section key={d.id} tone={(["gold", "sky", "purple", "teal"] as const)[i % 4]} icon={UserRound} title={d.relation}>
        <Rows items={[["Full name", d.name], ["Gender", d.gender], ["Date of Birth", formatDate(d.dob)], ["Iqama No", d.iqamaNo], ["Iqama Expiry Date", formatDate(d.iqamaExpiry)], ["Insurance Company", d.insuranceCompany], ["Insurance No", d.insuranceNo], ["Insurance Expiry Date", formatDate(d.insuranceExpiry)]]} />
      </Section>)}</div>)}

    {tab === "skills" && <div className="pf-grid">
      <Section tone="blue" icon={BadgeCheck} title="Skills" count={skills.length}><SkillChips skills={skills} hideLevel /></Section>
      <Section tone="purple" icon={Award} title="Certificates" count={certificates.length}><CertificateList certificates={certificates} /></Section>
    </div>}

    {tab === "team" && <Section tone="indigo" icon={Users} title="People who report to you" count={team.length}><People list={team} /></Section>}
    {uploading && <UploadDocumentModal onClose={() => setUploading(false)} onSave={(doc) => { setUploading(false); onAddDocument(doc); }} />}
  </div>;
}
