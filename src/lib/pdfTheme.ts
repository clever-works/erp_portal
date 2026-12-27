import { company } from "./data";
import type { PdfJpeg, SimplePdf } from "./pdf";

/** Bcore colours for every PDF (same values as the light tokens in src/app/globals.css). */
export const BRAND = "#0033a0";
export const BRAND_DEEP = "#00236e";
export const BRAND_SOFT = "#e6ecf8";
export const GOLD = "#bc8a00";
export const INK = "#0b1630";
export const MUTED = "#5a6478";
export const LINE = "#e3e6ed";
export const SOFT = "#f4f5f7";

let logo: Promise<PdfJpeg> | undefined;

async function readLogo(): Promise<PdfJpeg> {
  const image = new Image();
  image.src = "/brand/bcore-logo.png";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read the logo");
  // JPEG has no transparency, so the logo sits on the white of the page.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  return { base64: canvas.toDataURL("image/jpeg", 0.95).split(",")[1], width: canvas.width, height: canvas.height };
}

/** The Bcore logo, read once. Undefined if it cannot be loaded, so a PDF can still be downloaded. */
async function loadLogo() {
  logo ??= readLogo();
  try { return await logo; } catch { logo = undefined; return undefined; }
}

/** Letterhead: logo on the left, title and a small line under it on the right. Content can start at y = 120. */
export async function drawHeader(pdf: SimplePdf, margin: number, title: string, subtitle: string) {
  const W = pdf.width;
  const image = await loadLogo();
  pdf.rect(0, 0, W, 7, BRAND).rect(0, 7, W, 2.5, GOLD);
  if (image) pdf.image(margin, 30, 38 * (image.width / image.height), 38, image);
  else pdf.text(margin, 58, "BCORE", { size: 24, bold: true, color: BRAND });
  // Long document names shrink rather than run into the logo.
  let size = 17;
  while (size > 9 && pdf.textWidth(title, size, true) > W - margin * 2 - 170) size -= 0.5;
  pdf.text(W - margin, 48, title, { size, bold: true, color: BRAND_DEEP, align: "right" });
  pdf.text(W - margin, 65, subtitle, { size: 9.5, color: MUTED, align: "right" });
  pdf.line(margin, 86, W - margin, 86, LINE, 0.8);
}

/** Footer: company details on the left, a short note on the right. */
export function drawFooter(pdf: SimplePdf, margin: number, note: string) {
  const W = pdf.width;
  pdf.line(margin, 780, W - margin, 780, GOLD, 0.8);
  const details = `${company.name}  |  CR ${company.crNumber}  |  ${company.city}`;
  // A long note goes on its own line under the company details instead of touching them.
  const fits = pdf.textWidth(details, 8.5) + pdf.textWidth(note, 8.5) + 16 <= W - margin * 2;
  pdf.text(margin, 798, details, { size: 8.5, color: MUTED });
  if (fits) pdf.text(W - margin, 798, note, { size: 8.5, color: MUTED, align: "right" });
  else pdf.text(margin, 811, note, { size: 8.5, color: MUTED });
}
