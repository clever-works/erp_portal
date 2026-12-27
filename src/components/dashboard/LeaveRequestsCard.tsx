import { Check, X } from "lucide-react";
import type { Leave } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import { approvalLabel, awaitingAdmin } from "@/lib/approvals";

/** Dashboard card with a few leave requests, the ones waiting for a decision first, and quick approve/reject icons. */
export default function LeaveRequestsCard({ leaves, pendingCount, onUpdate, onViewAll, limit = 3, className = "" }: { leaves: Leave[]; pendingCount: number; onUpdate: (index: number, status: string) => void; onViewAll: () => void; limit?: number; className?: string }) {
  // `index` is the request's place in the full list, which `onUpdate` needs.
  const rows = leaves.map((leave, index) => ({ leave, index }));
  const shown = [...rows.filter((r) => awaitingAdmin(r.leave)), ...rows.filter((r) => !awaitingAdmin(r.leave))].slice(0, limit);
  return <Card className={className}>
    <PanelHeader title="Leave requests" subtitle={`${pendingCount} awaiting your review`} action={<button className="linkbtn" onClick={onViewAll}>View all</button>} />
    <div className="list">{shown.map(({ leave, index }) => <div className="dash-leave" key={leave.id ?? index}>
      <MiniAvatar initials={leave.initials} color={leave.color} />
      <div>
        <div className="dash-leave-top"><strong>{leave.name}</strong>
          <div className="leave-controls">
            {awaitingAdmin(leave) ? <>
              <button className="iconbtn approve" aria-label={`Approve ${leave.name} leave request`} title="Approve" onClick={() => onUpdate(index, "Approved")}><Check size={15} /></button>
              <button className="iconbtn reject" aria-label={`Reject ${leave.name} leave request`} title="Reject" onClick={() => onUpdate(index, "Rejected")}><X size={15} /></button>
            </> : <Badge value={approvalLabel(leave)} />}
          </div>
        </div>
        <small>{`${leave.kind} · ${leave.dates}`}</small>
        {leave.reason && <small className="dash-leave-reason" dir="auto" title={leave.reason}>{leave.reason}</small>}
      </div>
    </div>)}</div>
  </Card>;
}
