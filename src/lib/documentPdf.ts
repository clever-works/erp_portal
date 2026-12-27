import { company } from "./data";
import { SimplePdf } from "./pdf";
import { BRAND, drawFooter, drawHeader, INK, LINE, MUTED } from "./pdfTheme";
import { fileSlug } from "./utils";

/** Demo body text per document; anything else gets a short generic page. */
const bodies: Record<string, [string, string[]][]> = {
  "Employee handbook": [
    ["Working hours", ["Saturday to Thursday, 8:00 AM to 5:00 PM, with a one-hour break.", "Check in and out every day from the Attendance page."]],
    ["Leave", ["Annual leave: 21 days a year (30 days after five years of service).", "Sick leave can be requested after the fact and is flagged as a late submission.", "Request all leave from the Leave management page."]],
    ["Work from home", ["Request remote days in advance from the Work from home page.", "Approved days show as Off site in your attendance."]],
    ["Pay", ["Salary is paid on the 27th of each month.", "Payslips can be downloaded from the My salary page."]],
    ["Conduct", ["Treat colleagues with respect and keep company information confidential.", "Report concerns to Human Resources."]],
  ],
  "Brand guidelines v3": [
    ["Colours", ["Primary: Bcore royal blue #0033A0. Accent: Bcore gold #BC8A00.", "Background: light grey #F4F5F7. Highlight: pale gold #F7ECD0.", "Alerts only: red #E5533D."]],
    ["Typography", ["Exo 2 for all text. Headings bold, body regular."]],
    ["Logo", ["Keep clear space around the logo equal to its height.", "Do not stretch, recolour or add effects."]],
  ],
};

/** Builds a simple one-page PDF for a document row and starts the download. */
export async function downloadDocumentPdf(columns: string[], row: string[]) {
  const pdf = new SimplePdf();
  const W = pdf.width; const M = 48;
  const get = (col: string) => row[columns.indexOf(col)] ?? "";
  const title = get("Document").replace(/\.[a-z0-9]+$/i, "");

  await drawHeader(pdf, M, title, `${company.name} document`);

  let y = 118;
  const meta: [string, string][] = [["Category", get("Category")], ["Owner", get("Owner")], ["Last updated", get("Last updated")], ["Access", get("Access")]];
  meta.forEach(([k, v], i) => { pdf.text(M + (i % 2) * 250, y + Math.floor(i / 2) * 18, `${k}:`, { size: 9.5, color: MUTED }); pdf.text(M + 80 + (i % 2) * 250, y + Math.floor(i / 2) * 18, v, { size: 9.5, bold: true, color: INK }); });
  y += 40;
  pdf.line(M, y, W - M, y, LINE);
  y += 28;

  for (const [heading, lines] of bodies[title] ?? [["About this document", [`This is the ${title} shared in the Bcore portal.`, "Contact the owner listed above for the latest version."]]]) {
    pdf.text(M, y, heading, { size: 13, bold: true, color: BRAND });
    y += 20;
    for (const line of lines) { pdf.text(M + 10, y, `- ${line}`, { size: 10.5, color: INK }); y += 16; }
    y += 12;
  }

  drawFooter(pdf, M, "Internal document. Demo copy.");

  const url = URL.createObjectURL(pdf.toBlob());
  const a = document.createElement("a"); a.href = url; a.download = `${fileSlug(title)}.pdf`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
