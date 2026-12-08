import type { ReactNode } from "react";
import { Lock, Mail, Phone } from "lucide-react";
import type { DemoUser, Employee } from "@/lib/types";
import { documentRows, formatDate } from "@/lib/documents";
import { accountTypeOf, adminFor } from "@/lib/approvals";
import Badge from "@/components/ui/Badge";
import { Avatar, MiniAvatar } from "@/components/ui/Avatar";
import { Card, PanelHeader } from "@/components/ui/Card";
import { CertificateList, SkillChips } from "@/components/skills/SkillsView";
import { DetailGroup, sheetGroups, sheetValue } from "./ProfileModal";

type Props = {
  me: Employee; account: DemoUser;
  /** The approving manager (from the employee's record); undefined for managers and Admin. */
  reportsTo?: Employee;
  /** People who report to this person (managers). */
  team?: Employee[];
  /** Everyone on the team, to find Admins added from Employees. */
  people?: Employee[];
  /** Admin has no employee record of their own: show the account card only. */
  adminAccount?: boolean;
  /** Phone layout for the site worker portal. */
  compact?: boolean;
};

/** "My profile" as its own page (R, 2026-12-08): every detail on the person's record, and who they report to first. */
export default function MyProfilePage({ me, account, reportsTo, team = [], adminAccount = false, compact = false, people = [] }: Props) {
  const lineManager = me.details?.manager;
  const admin = adminAccount ? undefined : adminFor(me, people);
  const reports: ReactNode = admin
    ? <div className="reports-to-person">
        <MiniAvatar initials={admin.initials} color="#bbefff" />
        <div><strong>{admin.name}</strong><small>{admin.jobTitle} · {admin.department}</small>
          <span className="reports-to-contact"><span><Mail size={13} aria-hidden="true" /> {admin.email}</span></span></div>
      </div>
    : reportsTo
    ? <div className="reports-to-person">
        <MiniAvatar initials={reportsTo.initials} color={reportsTo.color} />
        <div><strong>{reportsTo.name}</strong><small>{reportsTo.role} · {reportsTo.department}</small>
          <span className="reports-to-contact"><span><Mail size={13} aria-hidden="true" /> {reportsTo.email}</span>{reportsTo.phone !== "—" && <span><Phone size={13} aria-hidden="true" /> {reportsTo.phone}</span>}</span></div>
      </div>
    : <p className="form-hint">{adminAccount ? "You are the administrator: no one approves your requests." : accountTypeOf(me) === "Manager" ? "You report to Admin. Your own leave, letters and claims go straight to Admin." : "No manager is set for you yet. Your requests go straight to Admin."}{lineManager && !adminAccount ? ` Line manager on your record: ${lineManager}.` : ""}</p>;

  const reportsCard = <Card className="reports-to-card">
    <PanelHeader title="Reports to" subtitle={admin ? "Your own leave, letter requests and claims go to Admin for approval." : reportsTo ? "Your leave, letter requests and claims go to them first, then to Admin." : undefined} />
    {reports}
  </Card>;

  // Admin is at the top (R, 2026-12-08): no "Reports to"; instead the managers, and anyone with no manager, who report to Admin.
  if (adminAccount) {
    const managers = team.filter((e) => accountTypeOf(e) === "Manager" && adminFor(e, people)?.employeeId === account.employeeId);
    const direct = team.filter((e) => accountTypeOf(e) !== "Manager" && accountTypeOf(e) !== "Admin");
    const row = (e: Employee) => <div className="leaveitem" key={e.id}><MiniAvatar initials={e.initials} color={e.color} /><div className="leave-identity"><strong>{e.name}</strong><small>{e.role} · {e.department}</small></div><Badge value={accountTypeOf(e)} /></div>;
    return <div className={`my-profile${compact ? " compact" : ""}`}>
      <Card><div className="profile-hero"><Avatar initials={account.initials} large /><div><h2>{account.name}</h2><p>{account.jobTitle} · {account.department}</p></div><Badge value="Active" /></div>
        <DetailGroup title="Account" items={[["Email", account.email], ["Employee ID", account.employeeId], ["Portal", "Admin"], ["Work location", "Riyadh, Saudi Arabia"]]} /></Card>
      <Card>
        <PanelHeader title={`Managers who report to you (${managers.length})`} subtitle="Their own leave, letters and claims come to you, and their team's requests reach you after they approve." />
        {managers.length ? <div className="list">{managers.map(row)}</div> : <p className="form-hint">No managers yet. Add one from Employees with the user type Manager.</p>}
      </Card>
      {direct.length > 0 && <Card>
        <PanelHeader title={`Reporting directly to you (${direct.length})`} subtitle="No approving manager is set for them, so their requests come straight to you." />
        <div className="list">{direct.map(row)}</div>
      </Card>}
    </div>;
  }

  const docs = documentRows([{ ...me, status: "Active" }]);
  const pick = (title: string): [string, ReactNode][] => (sheetGroups.find(([t]) => t === title)?.[1] ?? []).map((h): [string, ReactNode] => [h, sheetValue(me, h)]);
  const group = (title: string, items: [string, ReactNode][]) => <Card className="profile-card"><DetailGroup title={title} items={items} /></Card>;
  return <div className={`my-profile${compact ? " compact" : ""}`}>
    <p className="profile-readonly"><Lock size={13} aria-hidden="true" /> View only. To change any of your details, ask Admin.</p>
    <Card>
      <div className="profile-hero"><Avatar initials={me.initials} large /><div><h2>{me.name}</h2><p>{me.role} · {me.department}</p></div><Badge value={me.status} /></div>
      <DetailGroup title="Account" items={[["User type", <Badge key="type" value={accountTypeOf(me)} />], ["Sign-in email", account.email], ["Employee ID", me.id], ["Work mode", <Badge key="mode" value={me.workMode} />]]} />
    </Card>
    {reportsCard}
    {team.length > 0 && <Card>
      <PanelHeader title={`People who report to you (${team.length})`} />
      <div className="list">{team.map((e) => <div className="leaveitem" key={e.id}><MiniAvatar initials={e.initials} color={e.color} /><div className="leave-identity"><strong>{e.name}</strong><small>{e.role} · {e.department}</small></div><Badge value={e.status} /></div>)}</div>
    </Card>}
    {/* One small card per topic (R, 2026-12-08), not one big box. */}
    <div className="profile-cards">
      {group("Personal details", [...pick("Personal"), ["Home address", me.details?.homeAddress || "—"]])}
      {group("Contact", [["Email", me.email], ["Mobile no", me.phone], ["Extension", me.extension]])}
      {group("Job", pick("Job"))}
      {group("Salary and bank", pick("Salary and bank"))}
      {group("Medical insurance", pick("Medical insurance"))}
      {group("Iqama, passport and visa", pick("Iqama, passport and visa"))}
      {group("GOSI and Qiwa", pick("GOSI and Qiwa"))}
      {docs.length > 0 && group("ID and permits", docs.map((r): [string, ReactNode] => [r.holder ? `${r.doc.type} (${r.holder})` : r.doc.type, <span key={`${r.doc.id}-${r.holder ?? ""}`}>{r.doc.number} · expires {formatDate(r.doc.expires)} {r.status !== "Valid" && <Badge value={r.status} />}</span>]))}
      <Card className="profile-card"><section className="profile-group"><h3>Dependents ({(me.dependents ?? []).length})</h3>
        {(me.dependents ?? []).length ? <div className="profile-details">{(me.dependents ?? []).map((d) => <div key={d.id}><small>{d.relation}</small><strong>{d.name}{d.iqamaNo ? ` · ${d.iqamaNo}` : ""}</strong></div>)}</div> : <p className="form-hint">None on record.</p>}
      </section></Card>
      <Card className="profile-card"><section className="profile-group"><h3>Skills and certificates</h3>
        <SkillChips skills={me.skills ?? []} hideLevel />
        <div className="profile-certs"><CertificateList certificates={me.certificates ?? []} /></div>
      </section></Card>
    </div>
  </div>;
}
