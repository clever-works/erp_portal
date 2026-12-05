import type { StoredFile } from "./types";
import { workdaysIn } from "./wfh";

/**
 * Leave request rules shared by the office staff form (EmployeeLeavePanel) and the phone portal
 * (site worker "My leave" and supervisor "Worker leave"), so every employee gets the same checks.
 */

export const SICK_LEAVE = "Sick leave";
/** Files are kept in this browser, so keep them small. */
export const MAX_LEAVE_FILE_BYTES = 1024 * 1024;

/** Anything with dates and a status: office (PersonalLeave) and admin (Leave) records both fit. */
type DatedRequest = { status: string; start?: string; end?: string };
const open = (requests: DatedRequest[]) => requests.filter((r) => r.status !== "Rejected" && r.start && r.end);

/** Business days already covered by an open (not rejected) request: blocked on the calendar. */
export const blockedLeaveDays = (requests: DatedRequest[]) => open(requests).flatMap((r) => workdaysIn(r.start!, r.end!));

/** Sick leave for a day before today is allowed but flagged "Late submission". */
export const isLateSubmission = (kind: string, start: string, today: string) => kind === SICK_LEAVE && !!start && start < today;

/**
 * Why this request can't be sent yet, or "" when it's fine.
 * `who` names the worker when a supervisor requests for someone else ("Ahmed already has…").
 */
export function leaveRequestError({ kind, start, end, reason, today, existing, who }: {
  kind: string; start: string; end?: string; reason: string; today: string; existing: DatedRequest[]; who?: string;
}): string {
  if (!start) return who ? "Pick the first day off on the calendar." : "Pick your first day off on the calendar.";
  const until = end || start;
  if (kind !== SICK_LEAVE && start < today) return "Only sick leave can be for past dates. Other leave must start today or later.";
  if (workdaysIn(start, until).length === 0) return "Those dates fall on a weekend or public holiday, so there are no leave days to take.";
  if (open(existing).some((r) => r.start! <= until && r.end! >= start)) return `${who ? `${who} already has` : "You already have"} a leave request covering some of these days.`;
  if (reason.trim().length < 3) return who ? "Add a short reason so the office knows why." : "Add a short reason so your manager knows why.";
  return "";
}

/** Read an optional attachment (PDF or photo under 1 MB, e.g. a medical certificate). */
export function readLeaveAttachment(file: File): Promise<{ file?: StoredFile; error?: string }> {
  if (file.size > MAX_LEAVE_FILE_BYTES) return Promise.resolve({ error: "Please attach a file under 1 MB (PDF or image)." });
  if (!/^(application\/pdf|image\/)/.test(file.type)) return Promise.resolve({ error: "Attach a PDF or an image file." });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file: { name: file.name, type: file.type, dataUrl: String(reader.result) } });
    reader.onerror = () => resolve({ error: "Could not read that file. Try again." });
    reader.readAsDataURL(file);
  });
}
