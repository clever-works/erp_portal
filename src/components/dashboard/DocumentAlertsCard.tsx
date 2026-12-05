import type { DocumentRow } from "@/lib/documents";
import { daysLeftLabel, expiryTone, formatDate, rowLabel } from "@/lib/documents";
import { EXPIRY_NOTICE_DAYS, EXPIRY_WARNING_DAYS } from "@/lib/data";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import ListRow from "@/components/ui/ListRow";

/** Dashboard card: the most urgent expired / expiring employee documents (Iqama, passport, Qiwa, insurance, dependents). */
export default function DocumentAlertsCard({ rows, onViewAll, limit = 4, className = "" }: { rows: DocumentRow[]; onViewAll: () => void; limit?: number; className?: string }) {
  const urgent = rows.filter((r) => r.status !== "Valid");
  const expired = urgent.filter((r) => r.status === "Expired").length;
  const soon = urgent.filter((r) => r.status === "Expiring soon").length;
  const later = urgent.length - expired - soon;
  return <Card className={className}>
    <PanelHeader title="Expiring documents" subtitle={urgent.length ? `${expired} expired · ${soon} within ${EXPIRY_WARNING_DAYS} days · ${later} within ${EXPIRY_NOTICE_DAYS} days` : `Nothing expires in the next ${EXPIRY_NOTICE_DAYS} days`}
      action={<button className="linkbtn" onClick={onViewAll}>View all</button>} />
    {urgent.length === 0 && <p className="form-hint">All Iqamas, passports, contracts and insurance are valid.</p>}
    <div className="list">{urgent.slice(0, limit).map((row) => <ListRow key={`${row.employee.id}-${row.doc.id}`}
      leading={<MiniAvatar initials={row.employee.initials} color={row.employee.color} />} title={`${row.employee.name} · ${rowLabel(row)}`} subtitle={`${row.doc.number} · ${row.status === "Expired" ? "expired" : "expires"} ${formatDate(row.doc.expires)}`}>
      <span className={`doc-tag ${expiryTone(row.status)}`}>{daysLeftLabel(row.daysLeft)}</span>
    </ListRow>)}</div>
  </Card>;
}
