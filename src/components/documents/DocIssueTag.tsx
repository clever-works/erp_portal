import type { Employee } from "@/lib/types";
import { daysLeftLabel, documentIssue } from "@/lib/documents";

/** Small red / amber tag when a worker's Iqama, passport, licence… has expired or expires soon. Renders nothing otherwise. */
export default function DocIssueTag({ employee }: { employee: Employee }) {
  const issue = documentIssue(employee);
  if (!issue) return null;
  const expired = issue.status === "Expired";
  return <span className={`doc-tag ${expired ? "danger" : "warning"}`} title={`${issue.doc.type} ${issue.doc.number}: ${daysLeftLabel(issue.daysLeft).toLowerCase()}`}>
    {issue.doc.type} {expired ? "expired" : "expiring"}
  </span>;
}
