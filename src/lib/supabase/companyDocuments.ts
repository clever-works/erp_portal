import { useCallback, useEffect, useState } from "react";
import type { CompanyDocument } from "@/lib/types";
import { supabase } from "./client";

/**
 * Company documents (R, 2026-12-27): shared files such as policies and forms. The details are in the `company_documents`
 * table and the files in the private "company-documents" storage bucket. The database decides who gets what: Admin
 * everything, everyone else only what is shared with everyone or with their department.
 * They are read when a page shows them, so they are not part of `PortalData`.
 */
const TABLE = "company_documents";
const BUCKET = "company-documents";
/** How long a link to a file works. It is used straight away. */
const LINK_SECONDS = 60;
export const MAX_COMPANY_FILE_BYTES = 20 * 1024 * 1024;

/** Accepted files. The type is taken from the name, because browsers on computers without Office leave it empty. */
const fileTypes: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const companyFileAccept = Object.keys(fileTypes).map((ext) => `.${ext}`).join(",");
const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/** What is wrong with a chosen file, or null. */
export function companyFileProblem(file: File): string | null {
  if (!fileTypes[extensionOf(file.name)]) return "Use a PDF, Word, Excel, PowerPoint, JPG or PNG file.";
  if (file.size > MAX_COMPANY_FILE_BYTES) return "That file is too big. It can be up to 20 MB.";
  return file.size ? null : "That file is empty. Choose another one.";
}

export type CompanyDocumentDraft = Pick<CompanyDocument, "title" | "category" | "audience">;

type Row = { id: string; title: string; category: string; audience_type: string; departments: string[]; file_path: string; file_name: string; file_type: string; file_size: number; updated_at: string };
const fromRow = (r: Row): CompanyDocument => ({
  id: r.id, title: r.title, category: r.category, audience: r.audience_type === "everyone" ? "everyone" : r.departments,
  filePath: r.file_path, fileName: r.file_name, fileType: r.file_type, fileSize: Number(r.file_size), updatedAt: r.updated_at,
});
const draftRow = (d: CompanyDocumentDraft) => ({
  title: d.title, category: d.category, audience_type: d.audience === "everyone" ? "everyone" : "departments", departments: d.audience === "everyone" ? [] : d.audience,
});

/** The documents the signed-in person may see, newest first. `documents` is null while loading. */
export function useCompanyDocuments() {
  const [documents, setDocuments] = useState<CompanyDocument[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!supabase) { setFailed(true); return; }
    const { data, error } = await supabase.from(TABLE).select("*").order("updated_at", { ascending: false });
    setFailed(!!error);
    if (!error) setDocuments((data as Row[]).map(fromRow));
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { documents, failed, reload };
}

async function upload(file: File): Promise<{ file_path: string; file_name: string; file_type: string; file_size: number } | null> {
  const extension = extensionOf(file.name);
  // A random name: file names can hold Arabic or symbols that storage does not accept. The real name is in the table.
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase!.storage.from(BUCKET).upload(path, file, { contentType: fileTypes[extension] });
  return error ? null : { file_path: path, file_name: file.name, file_type: fileTypes[extension], file_size: file.size };
}

/** Adds a document, or changes `existing` (a new file replaces the old one). Returns what went wrong, or null. */
export async function saveCompanyDocument(draft: CompanyDocumentDraft, file: File | null, addedBy: string, existing?: CompanyDocument): Promise<string | null> {
  if (!supabase) return "The document could not be saved. Try again later.";
  const uploaded = file ? await upload(file) : null;
  if (file && !uploaded) return "The file could not be uploaded. Check your connection and try again.";
  const row = { ...draftRow(draft), ...uploaded };
  const { data, error } = existing
    ? await supabase.from(TABLE).update({ ...row, updated_at: new Date().toISOString() }).eq("id", existing.id).select("id")
    : await supabase.from(TABLE).insert({ ...row, added_by: addedBy }).select("id");
  if (error || !data.length) {
    if (uploaded) await supabase.storage.from(BUCKET).remove([uploaded.file_path]);
    return "The document could not be saved. Try again later.";
  }
  if (existing && uploaded) await supabase.storage.from(BUCKET).remove([existing.filePath]);
  return null;
}

/** Removes a document and its file for everyone. Returns what went wrong, or null. */
export async function removeCompanyDocument(doc: CompanyDocument): Promise<string | null> {
  if (!supabase) return "The document could not be removed. Try again later.";
  const { data, error } = await supabase.from(TABLE).delete().eq("id", doc.id).select("id");
  if (error || !data.length) return "The document could not be removed. Try again later.";
  await supabase.storage.from(BUCKET).remove([doc.filePath]);
  return null;
}

/** Files a browser can show itself; the others are only downloaded. */
export const canPreview = (doc: CompanyDocument) => doc.fileType === "application/pdf" || doc.fileType.startsWith("image/");

const OPEN_PROBLEM = "The file could not be opened. Try again later.";

/** Shows a PDF or picture in a new tab. Returns what went wrong, or null. */
export async function viewCompanyDocument(doc: CompanyDocument): Promise<string | null> {
  // Opened before asking for the link: browsers block tabs that open later than the click.
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  const link = supabase ? (await supabase.storage.from(BUCKET).createSignedUrl(doc.filePath, LINK_SECONDS)).data?.signedUrl : undefined;
  if (!link) { tab?.close(); return OPEN_PROBLEM; }
  if (tab) tab.location.replace(link); else window.location.assign(link);
  return null;
}

/** Downloads the file under its own name. Returns what went wrong, or null. */
export async function downloadCompanyDocument(doc: CompanyDocument): Promise<string | null> {
  const link = supabase ? (await supabase.storage.from(BUCKET).createSignedUrl(doc.filePath, LINK_SECONDS, { download: doc.fileName })).data?.signedUrl : undefined;
  if (!link) return OPEN_PROBLEM;
  const anchor = document.createElement("a");
  anchor.href = link; anchor.download = doc.fileName; anchor.click();
  return null;
}

export const fileSizeLabel = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
