"use client";

import { useState } from "react";
import { UserRound, Users } from "lucide-react";
import type { Employee, ServiceOption } from "@/lib/types";
import type { AnyRequest, ServiceDraft } from "@/lib/services";
import type { LetterDraft } from "@/lib/letters";
import MyServicesPanel from "./MyServicesPanel";
import { ServiceRequestList } from "./ServiceRequestsPanel";

/** Manager portal: the team's requests (first approval), and the manager's own, which go straight to Admin. */
export default function ManagerServicesPanel({ me, team, mine, employees, options, canDecide, onDecide, onSubmit, onSubmitLetter }: {
  me: Employee; team: AnyRequest[]; mine: AnyRequest[]; employees: Employee[]; options: ServiceOption[];
  canDecide: (request: AnyRequest) => boolean; onDecide: (request: AnyRequest, status: "Approved" | "Rejected", note?: string) => void;
  onSubmit: (draft: ServiceDraft) => void; onSubmitLetter: (draft: LetterDraft) => void;
}) {
  const [tab, setTab] = useState<"team" | "mine">("team");
  return <>
    <div className="section-tabs" role="group" aria-label="Service request sections">
      {([["team", "Team requests", Users], ["mine", "My requests", UserRound]] as const).map(([key, label, Icon]) =>
        <button key={key} className={tab === key ? "active" : ""} aria-pressed={tab === key} onClick={() => setTab(key)}><Icon size={15} aria-hidden="true" />{label}</button>)}
    </div>
    {tab === "team" ? <ServiceRequestList requests={team} employees={employees} canDecide={canDecide} waitingFor="you" onDecide={onDecide} />
      : <MyServicesPanel me={me} options={options} requests={mine} onSubmit={onSubmit} onSubmitLetter={onSubmitLetter} />}
  </>;
}
