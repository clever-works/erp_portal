import { avatarTints, company } from "./data";
import { formatSAR, grossOf } from "./payroll";
import { SimplePdf } from "./pdf";
import type { Employee, LetterRequest } from "./types";

/** HR letters office staff can ask for. `salary` = the letter states the monthly pay. */
/** Purposes offered as suggestions in the form (people can still type their own). */
export const letterPurposes: Record<string, string[]> = {
  "Salary certificate": ["Apartment lease", "School admission", "Bank account opening", "Government application"],
  "Salary transfer letter": ["Personal finance", "Car loan", "Credit card", "Home finance"],
  "Employment certificate": ["Government application", "Apartment lease", "School admission"],
  "Experience letter": ["New job application", "Professional accreditation", "Further study"],
  "No objection certificate (NOC)": ["Travel abroad", "Family visit visa", "Bank loan", "Part-time work with another employer", "Transfer to another employer", "Driving licence", "Further study"],
  "Visa / embassy letter": ["Tourist visa", "Business visa", "Family visit abroad"],
};

export const letterTypes: { name: string; hint: string; salary: boolean; defaultTo: string }[] = [
  { name: "Salary certificate", hint: "States your job and monthly salary. Often asked for by banks, landlords and schools.", salary: true, defaultTo: "To whom it may concern" },
  { name: "Salary transfer letter", hint: "For a bank loan or credit card: confirms your salary is paid into that bank.", salary: true, defaultTo: "" },
  { name: "Employment certificate", hint: "Confirms you work here, your job title and joining date. No salary shown.", salary: false, defaultTo: "To whom it may concern" },
  { name: "Experience letter", hint: "Describes your role and how long you have worked with the company.", salary: false, defaultTo: "To whom it may concern" },
  { name: "No objection certificate (NOC)", hint: "The company has no objection, e.g. to a family visit visa, a driving licence or further study.", salary: false, defaultTo: "" },
  { name: "Visa / embassy letter", hint: "For a travel visa: confirms your job, salary and that you will return to work.", salary: true, defaultTo: "" },
];
export const letterType = (name: string) => letterTypes.find((t) => t.name === name) ?? letterTypes[0];

/** Next reference number for an approved letter, e.g. BC/HR/2026/0004. */
export function nextRefNo(requests: LetterRequest[], today = new Date()) {
  const year = today.getFullYear();
  const prefix = `BC/HR/${year}/`;
  const used = requests.map((r) => r.refNo).filter((ref): ref is string => !!ref?.startsWith(prefix)).map((ref) => Number(ref.slice(prefix.length)) || 0);
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(4, "0")}`;
}

/** Demo requests so both sides of the page have something to show. */
export function seedLetterRequests(): LetterRequest[] {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
  return [
    { id: 6001, employeeId: "EMP-1050", name: "Ahmed", initials: "AH", color: avatarTints[2], type: "Salary transfer letter", addressedTo: "Al Rajhi Bank", purpose: "Personal finance application", status: "Pending", requestedAt: daysAgo(1) },
    { id: 6002, employeeId: "EMP-1046", name: "CleversStaff", initials: "ST", color: avatarTints[1], type: "Salary certificate", addressedTo: "To whom it may concern", purpose: "Renewing the apartment lease", status: "Approved", requestedAt: daysAgo(9), decidedOn: daysAgo(8).slice(0, 10), issuedOn: daysAgo(8).slice(0, 10), refNo: `BC/HR/${new Date().getFullYear()}/0001` },
  ];
}

const BRAND = "#0081a7";
const BRAND_DEEP = "#003443";
const TEAL = "#00afb9";
const INK = "#001a22";
const MUTED = "#4a6a75";
const LINE = "#dbe5e3";
const SOFT = "#f3f8f8";

const longDate = (key?: string) => (key ? new Date(`${key.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
/** PDF text is plain ASCII: swap the typographic characters people type for safe ones. */
const plain = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...");

/** Splits text into lines that fit `width` points. */
function wrap(pdf: SimplePdf, text: string, width: number, size: number, bold = false) {
  const lines: string[] = [];
  let line = "";
  for (const word of plain(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && pdf.textWidth(next, size, bold) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The letter's paragraphs, worded for each type. */
/** Saudi nationals carry a National ID, expatriates an Iqama. */
function idOf(employee: Employee) {
  const saudi = employee.details?.nationality === "Saudi";
  const doc = employee.documents?.find((d) => (saudi ? /national id/i.test(d.type) : d.type === "Iqama")) ?? employee.documents?.find((d) => d.type === "Iqama");
  return { label: saudi ? "National ID No." : "Iqama No.", number: doc?.number };
}

function paragraphs(employee: Employee, request: LetterRequest) {
  const d = employee.details ?? {};
  const id = idOf(employee);
  const who = `${employee.name}${d.nationality ? `, ${d.nationality} national` : ""}${id.number ? `, holder of ${id.label} ${id.number}` : ""}`;
  const since = d.hireDate ? ` since ${longDate(d.hireDate)}` : "";
  const job = `as ${employee.role} in the ${employee.department} department`;
  const gross = formatSAR(grossOf(employee.salary));
  // "Renewing the lease" reads mid-sentence as "renewing the lease" (acronyms like "NOC" stay as typed).
  const typed = request.purpose.trim().replace(/\.$/, "");
  const purpose = /^[A-Z][a-z]/.test(typed) ? typed[0].toLowerCase() + typed.slice(1) : typed;
  const noLiability = `This letter is issued at the employee's request for ${purpose.toLowerCase().startsWith("the ") ? "" : "the purpose of "}${purpose}, without any financial or legal liability on ${company.name}.`;
  switch (request.type) {
    case "Salary certificate": return [
      `This is to certify that ${who}, has been working with ${company.name}${since} ${job}.`,
      `The employee's current monthly salary is ${gross}, made up as shown below.`,
      noLiability,
    ];
    case "Salary transfer letter": return [
      `This is to certify that ${who}, has been working with ${company.name}${since} ${job}, with a total monthly salary of ${gross}.`,
      `We confirm that the employee's salary is transferred monthly to their account${d.iban ? ` (IBAN ${d.iban})` : ""} with ${request.addressedTo || "your bank"}. We undertake not to transfer the salary to any other bank without a clearance letter from you, and to inform you of any end-of-service benefits payable to the employee.`,
      noLiability,
    ];
    case "Employment certificate": return [
      `This is to certify that ${who}, is employed by ${company.name}${since} ${job}, and is still in service as of the date of this letter.`,
      noLiability,
    ];
    case "Experience letter": {
      const left = d.lastWorkingDate;
      return [
        `This is to certify that ${who}, ${left ? "worked" : "has been working"} with ${company.name} ${job}${d.hireDate ? ` from ${longDate(d.hireDate)} ${left ? `to ${longDate(left)}` : "to date"}` : ""}.`,
        `During this period the employee carried out their duties with dedication and professionalism. We wish them every success.`,
        `This letter is issued at the employee's request for ${purpose}.`,
      ];
    }
    case "No objection certificate (NOC)": return [
      `This is to certify that ${who}, is employed by ${company.name}${since} ${job}.`,
      `${company.name} has no objection to the employee's request regarding: ${purpose}.`,
      `This certificate is issued at the employee's request without any financial or legal liability on the company.`,
    ];
    case "Visa / embassy letter": return [
      `This is to certify that ${who}, has been working with ${company.name}${since} ${job}, with a total monthly salary of ${gross}.`,
      `The employee has the company's approval to travel for the purpose of ${purpose}. The company will hold the employee's position, and the employee will resume duties on return.`,
      `We kindly ask you to grant the employee the necessary visa. ${company.name} bears no other financial liability.`,
    ];
    default: return [`This is to certify that ${who}, is employed by ${company.name}${since} ${job}.`, noLiability];
  }
}

/** Builds a one-page A4 letter PDF, laid out like the payslip. */
export function buildLetter(employee: Employee, request: LetterRequest) {
  const pdf = new SimplePdf();
  const W = pdf.width;
  const M = 56;
  const textW = W - M * 2;

  // Letterhead
  pdf.rect(0, 0, W, 96, BRAND_DEEP).rect(0, 92, W, 4, TEAL);
  pdf.text(40, 44, "Bcore", { size: 20, bold: true, color: "#ffffff" });
  pdf.text(40, 64, `${company.name}  |  CR ${company.crNumber}  |  ${company.city}`, { size: 9.5, color: "#bbefff" });
  pdf.text(W - 40, 44, "HUMAN RESOURCES", { size: 14, bold: true, color: "#ffffff", align: "right" });

  // Reference and date
  let y = 136;
  pdf.text(M, y, `Ref: ${request.refNo ?? "DRAFT"}`, { size: 9.5, color: MUTED });
  pdf.text(W - M, y, `Date: ${longDate(request.issuedOn ?? new Date().toISOString())}`, { size: 9.5, color: MUTED, align: "right" });

  y += 34;
  pdf.text(M, y, plain(request.addressedTo || "To whom it may concern"), { size: 11, bold: true, color: INK });
  y += 30;
  const subject = request.type.replace(" (NOC)", "").toUpperCase();
  pdf.text(W / 2, y, subject, { size: 14, bold: true, color: BRAND_DEEP, align: "center" });
  pdf.line(W / 2 - pdf.textWidth(subject, 14, true) / 2, y + 5, W / 2 + pdf.textWidth(subject, 14, true) / 2, y + 5, TEAL, 1.2);
  y += 34;
  pdf.text(M, y, "Dear Sir / Madam,", { size: 10.5, color: INK });
  y += 24;

  const writeParagraph = (text: string) => {
    for (const line of wrap(pdf, text, textW, 10.5)) { pdf.text(M, y, line, { size: 10.5, color: INK }); y += 16; }
    y += 10;
  };
  const paras = paragraphs(employee, request);
  const showSalary = letterType(request.type).salary && request.type === "Salary certificate";
  paras.forEach((para, i) => {
    writeParagraph(para);
    // Salary certificate: pay table goes after "made up as shown below".
    if (showSalary && i === 1) {
      const rows: [string, number][] = [["Basic salary", employee.salary.basic], ["Housing allowance", employee.salary.housing], ["Transport allowance", employee.salary.transport], ["Other allowances", employee.salary.other]];
      const tableW = 300; const x = M;
      pdf.rect(x, y - 6, tableW, 22, BRAND).text(x + 10, y + 9, "Component", { size: 9.5, bold: true, color: "#ffffff" }).text(x + tableW - 10, y + 9, "Monthly", { size: 9.5, bold: true, color: "#ffffff", align: "right" });
      y += 34;
      rows.forEach(([label, amount]) => {
        pdf.text(x + 10, y, label, { size: 9.5, color: INK }).text(x + tableW - 10, y, formatSAR(amount), { size: 9.5, color: INK, align: "right" });
        pdf.line(x, y + 7, x + tableW, y + 7, LINE);
        y += 20;
      });
      pdf.rect(x, y - 6, tableW, 22, SOFT).text(x + 10, y + 9, "Total", { size: 10, bold: true, color: INK }).text(x + tableW - 10, y + 9, formatSAR(grossOf(employee.salary)), { size: 10, bold: true, color: BRAND_DEEP, align: "right" });
      y += 40;
    }
  });

  // Employee summary box
  y += 4;
  const id = idOf(employee);
  const facts: [string, string][] = [["Employee name", employee.name], ["Employee ID", employee.id], ["Job title", employee.role], ["Department", employee.department], ["Nationality", employee.details?.nationality ?? "-"], [id.label, id.number ?? "-"], ["Joining date", longDate(employee.details?.hireDate) || "-"], ["Company CR", company.crNumber]];
  pdf.rect(M, y - 16, textW, 92, SOFT);
  facts.forEach(([label, value], i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const x = M + 12 + col * (textW / 2);
    pdf.text(x, y + row * 20, label, { size: 8.5, color: MUTED });
    pdf.text(x + 82, y + row * 20, plain(value), { size: 9.5, bold: true, color: INK });
  });
  y += 104;

  // Sign-off, with room for a wet signature and the company stamp
  pdf.text(M, y, "Yours faithfully,", { size: 10.5, color: INK });
  pdf.line(M, y + 44, M + 180, y + 44, MUTED);
  pdf.text(M, y + 56, "Authorised signature", { size: 8.5, color: MUTED });
  pdf.text(M, y + 74, "Human Resources Department", { size: 10.5, bold: true, color: INK });
  pdf.text(M, y + 90, `${company.name}  |  CR ${company.crNumber}`, { size: 10, color: MUTED });
  const stampX = W - M - 120;
  [[stampX, y - 8, stampX + 120, y - 8], [stampX, y + 82, stampX + 120, y + 82], [stampX, y - 8, stampX, y + 82], [stampX + 120, y - 8, stampX + 120, y + 82]]
    .forEach(([x1, y1, x2, y2]) => pdf.line(x1, y1, x2, y2, LINE, 0.8));
  pdf.text(stampX + 60, y + 41, "Company stamp", { size: 8.5, color: MUTED, align: "center" });

  // Footer
  pdf.line(40, 780, W - 40, 780, LINE);
  pdf.text(40, 798, `${company.name}  |  CR ${company.crNumber}  |  ${company.city}`, { size: 8.5, color: MUTED });
  pdf.text(W - 40, 798, request.refNo ? `Ref ${request.refNo}. Verify with HR before relying on this letter.` : "Draft preview. Not valid until approved.", { size: 8.5, color: MUTED, align: "right" });

  return pdf.toBlob();
}

/** Builds the letter and starts the browser download. */
export function downloadLetter(employee: Employee, request: LetterRequest) {
  const url = URL.createObjectURL(buildLetter(employee, request));
  const anchor = document.createElement("a");
  anchor.href = url;
  const slug = (text: string) => text.toLowerCase().replace(/\(.*?\)/g, "").trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  anchor.download = `${slug(request.type)}-${slug(employee.name)}${request.refNo ? `-${request.refNo.split("/").pop()}` : "-draft"}.pdf`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
