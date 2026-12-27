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
