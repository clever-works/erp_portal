import type { DocumentRow } from "@/lib/documents";
import { daysLeftLabel, formatDate } from "@/lib/documents";
import { EXPIRY_WARNING_DAYS } from "@/lib/data";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import ListRow from "@/components/ui/ListRow";

/** Dashboard card: the most urgent expired / expiring worker documents. */
export default function DocumentAlertsCard({ rows, onViewAll, limit = 4, className = "" }: { rows: DocumentRow[]; onViewAll: () => void; limit?: number; className?: string }) {
  const urgent = rows.filter((r) => r.status !== "Valid");
  const expired = urgent.filter((r) => r.status === "Expired").length;
  return <Card className={className}>
    <PanelHeader title="Document alerts" subtitle={urgent.length ? `${expired} expired · ${urgent.length - expired} expiring within ${EXPIRY_WARNING_DAYS} days` : `Nothing expires in the next ${EXPIRY_WARNING_DAYS} days`}
      action={<button className="linkbtn" onClick={onViewAll}>View all</button>} />
    {urgent.length === 0 && <p className="form-hint">All Iqamas, passports and licences are valid.</p>}
    <div className="list">{urgent.slice(0, limit).map(({ employee, doc, daysLeft, status }) => <ListRow key={`${employee.id}-${doc.id}`}
      leading={<MiniAvatar initials={employee.initials} color={employee.color} />} title={`${employee.name} · ${doc.type}`} subtitle={`${doc.number} · ${status === "Expired" ? "expired" : "expires"} ${formatDate(doc.expires)}`}>
      <span className={`doc-tag ${status === "Expired" ? "danger" : "warning"}`}>{daysLeftLabel(daysLeft)}</span>
    </ListRow>)}</div>
  </Card>;
}
