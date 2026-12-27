/**
 * Tiny dependency-free PDF writer (one A4 page, Helvetica, text + rectangles + lines + JPEG pictures).
 * Enough for payslips without adding an npm package. Coordinates are in points
 * from the TOP-left corner; text must be plain ASCII.
 */
type RGB = [number, number, number];
const PAGE_W = 595.28;
const PAGE_H = 841.89;

/* Standard Helvetica advance widths (per 1000 units) for the ASCII characters, space to "~". */
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
  722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
  556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
/** Anything outside ASCII is printed as "-" (see `escape`), so it is measured as one too. */
const charWidth = (ch: string, bold: boolean) => (bold ? BOLD : REGULAR)[ch.charCodeAt(0) - 32] ?? 333;

const hex = (color: string): RGB => { const v = color.replace("#", ""); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as RGB; };
const rgb = (c: RGB) => c.map((n) => n.toFixed(3)).join(" ");
const escape = (text: string) => text.replace(/[^\x20-\x7e]/g, "-").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** A JPEG picture to place on the page (`base64` without the data-URL prefix, size in pixels). */
export type PdfJpeg = { base64: string; width: number; height: number };

export class SimplePdf {
  private ops: string[] = [];
  private images: PdfJpeg[] = [];
  readonly width = PAGE_W;
  readonly height = PAGE_H;

  textWidth(text: string, size: number, bold = false) { return [...text].reduce((w, ch) => w + charWidth(ch, bold), 0) * size / 1000; }

  text(x: number, y: number, text: string, opts: { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center" } = {}) {
    const { size = 10, bold = false, color = "#000000", align = "left" } = opts;
    const w = this.textWidth(text, size, bold);
    const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(hex(color))} rg ${left.toFixed(2)} ${(PAGE_H - y).toFixed(2)} Td (${escape(text)}) Tj ET`);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, fill: string) {
    this.ops.push(`${rgb(hex(fill))} rg ${x.toFixed(2)} ${(PAGE_H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    return this;
  }

  line(x1: number, y1: number, x2: number, y2: number, color = "#cccccc", width = 0.6) {
    this.ops.push(`${rgb(hex(color))} RG ${width} w ${x1.toFixed(2)} ${(PAGE_H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - y2).toFixed(2)} l S`);
    return this;
  }

  image(x: number, y: number, w: number, h: number, jpeg: PdfJpeg) {
    if (!this.images.includes(jpeg)) this.images.push(jpeg);
    this.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(PAGE_H - y - h).toFixed(2)} cm /Im${this.images.indexOf(jpeg) + 1} Do Q`);
    return this;
  }

  toBlob() {
    const content = this.ops.join("\n");
    // Pictures are written as hex text, so the whole file stays ASCII and the byte offsets below stay right.
    const pictures = this.images.map((image) => {
      const data = `${[...atob(image.base64)].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join("")}>`;
      return `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${data.length} >>\nstream\n${data}\nendstream`;
    });
    const xobjects = pictures.length ? ` /XObject << ${pictures.map((_, i) => `/Im${i + 1} ${7 + i} 0 R`).join(" ")} >>` : "";
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${xobjects} >> /Contents 6 0 R >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ...pictures,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [];
    objects.forEach((body, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([pdf], { type: "application/pdf" });
  }
}
