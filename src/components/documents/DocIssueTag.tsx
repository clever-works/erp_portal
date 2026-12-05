import type { Employee } from "@/lib/types";
import { daysLeftLabel, documentIssue, expiryTone, rowLabel } from "@/lib/documents";

/** Small red / amber / yellow tag when a worker's Iqama, passport, licence… has expired or expires within 60 days. Renders nothing otherwise. */
export default function DocIssueTag({ employee }: { employee: Employee }) {
  const issue = documentIssue(employee);
  if (!issue) return null;
  const word = issue.status === "Expired" ? "expired" : issue.status === "Expiring soon" ? "expiring" : "renew soon";
  return <span className={`doc-tag ${expiryTone(issue.status)}`} title={`${rowLabel(issue)} ${issue.doc.number}: ${daysLeftLabel(issue.daysLeft).toLowerCase()}`}>
    {issue.doc.type} {word}
  </span>;
}
