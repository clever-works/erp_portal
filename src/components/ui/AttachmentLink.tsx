"use client";

import type { MouseEvent, ReactNode } from "react";
import type { StoredFile } from "@/lib/types";

/**
 * Opens a stored file (kept as a data URL) in a new tab so PDFs and images can be viewed.
 * Browsers block opening data: URLs directly, so it is turned into a blob URL first;
 * if the new tab is blocked, the link downloads the file instead.
 */
export default function AttachmentLink({ file, children }: { file: StoredFile; children: ReactNode }) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    const [head, data] = file.dataUrl.split(",");
    if (!head?.includes(";base64") || !data) return; // let the link download it
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.type }));
    if (window.open(url, "_blank")) { event.preventDefault(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
  };
  return <a className="attachment-link" href={file.dataUrl} download={file.name} title={`Open ${file.name}`} onClick={open}>{children}</a>;
}
