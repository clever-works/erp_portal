import type { LetterRequest, ServiceOption, ServiceRequest, StoredFile } from "./types";
import { letterTypes } from "./letters";
import { formatRange } from "./wfh";

/**
 * Service requests (R, 2026-12-21): things employees ask the company to get done, from visas and Iqama to pay and benefits.
 * HR letters are options in the same list (R, 2026-12-21). They keep their own records (LetterRequest), because an
 * approved letter gets a reference number and a PDF; the pages show both kinds together.
 */
export type AnyRequest = ServiceRequest | LetterRequest;
export const isLetter = (r: AnyRequest): r is LetterRequest => "addressedTo" in r;
/** An option that is one of the letters: its PDF wording depends on the name, so Admin can hide it but not edit it. */
export const isLetterOption = (name: string) => letterTypes.some((t) => t.name === name);
/** Unique across both kinds (each has its own ids). */
export const requestKey = (r: AnyRequest) => `${isLetter(r) ? "l" : "s"}${r.id}`;
/** What the employee wrote. */
export const requestText = (r: AnyRequest) => (isLetter(r) ? `Purpose: ${r.purpose}${r.note ? ` · Note: ${r.note}` : ""}` : r.details);
/** The dates of a service, or who a letter is for and its reference number. */
export const requestInfo = (r: AnyRequest) => (isLetter(r) ? `${r.addressedTo}${r.refNo ? ` · Ref ${r.refNo}` : ""}` : r.start && r.end ? formatRange(r.start, r.end) : "");
export const newestFirst = <T extends AnyRequest>(requests: T[]) => [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

const letterOptions: ServiceOption[] = letterTypes.map((t, i) => ({ id: 21 + i, name: t.name, hint: t.hint, dates: false, details: true, hidden: false }));

/** The starting request options; Admin adds, edits or hides them on Service requests → Request options. */
export const seedServiceOptions: ServiceOption[] = [
  { id: 1, name: "Exit Re-Entry Visa - Single", hint: "To leave Saudi Arabia and come back once. Say where you are going.", dates: true, details: true, hidden: false },
  { id: 2, name: "Exit Re-Entry Visa - Multiple", hint: "To leave and come back more than once. Say where you are going.", dates: true, details: true, hidden: false },
  { id: 3, name: "Iqama Renewal", hint: "To renew your Iqama before it expires.", dates: false, details: false, hidden: false },
  { id: 4, name: "Chamber of Commerce Attestation", hint: "To have a company letter stamped by the Chamber. Say which letter and who it is for.", dates: false, details: true, hidden: false },
  { id: 5, name: "Passport Update", hint: "You have a new passport. Add the new number and attach a photo or PDF.", dates: false, details: true, hidden: false },
  { id: 6, name: "Iqama Print", hint: "To get a printed Iqama card.", dates: false, details: false, hidden: false },
  { id: 7, name: "ERP Details Update", hint: "To correct your details in this portal. Say what should change.", dates: false, details: true, hidden: false },
  { id: 8, name: "Gosi Details Update", hint: "To correct your GOSI details. Say what should change.", dates: false, details: true, hidden: false },
  { id: 10, name: "End of Service Benefits", hint: "To ask about or claim your end of service benefits.", dates: false, details: true, hidden: false },
  { id: 11, name: "Hike Request", hint: "To ask for a salary increase. Say why.", dates: false, details: true, hidden: false },
  { id: 12, name: "Business Mission", hint: "To travel for work. Say where and what for.", dates: true, details: true, hidden: false },
  ...letterOptions,
];

/** Options saved before the letters joined the list: add the letters and drop "Employment Letter" (now "Employment certificate"). */
export function withLetterOptions(options: ServiceOption[]): ServiceOption[] {
  const missing = letterOptions.filter((l) => !options.some((o) => o.name === l.name));
  return missing.length ? [...options.filter((o) => o.id !== 9), ...missing] : options;
}

export type ServiceDraft = { type: string; start?: string; end?: string; details: string; attachment?: StoredFile };

/** Why this request can't be sent yet, or "" when it's fine. */
export function serviceRequestError(option: ServiceOption | undefined, draft: ServiceDraft, today: string, mine: AnyRequest[]): string {
  if (!option) return "Choose the service you need.";
  if (option.dates) {
    if (!draft.start || !draft.end) return "Choose the first and last day.";
    if (draft.start < today) return "The first day can't be in the past.";
    if (draft.end < draft.start) return "The last day can't be before the first day.";
  }
  if (option.details && draft.details.length < 3) return "Add a few words in Details.";
  if (mine.some((r) => !isLetter(r) && r.status === "Pending" && r.type === draft.type && r.start === draft.start && r.end === draft.end)) return "You already have this request waiting for an answer.";
  return "";
}
