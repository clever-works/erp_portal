import type { StoredFile } from "./types";

const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(reader.error);
  reader.onload = () => resolve(String(reader.result));
  reader.readAsDataURL(file);
});
const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  img.onerror = () => reject(new Error("Not an image"));
  img.onload = () => resolve(img);
  img.src = src;
});

/** Phone photos are large: shrink to at most 1200 px as a JPEG. Files that are not photos are returned as they are. */
export async function shrinkPhoto(file: File): Promise<StoredFile> {
  const dataUrl = await readDataUrl(file);
  const original = { name: file.name, type: file.type, dataUrl };
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return original;
  let img: HTMLImageElement;
  try { img = await loadImage(dataUrl); } catch { return original; }
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", dataUrl: canvas.toDataURL("image/jpeg", 0.7) };
}

/** The middle square of a photo as a small JPEG, for the profile picture. Fails when the file is not a photo. */
export async function squarePhoto(file: File, size = 400): Promise<Blob> {
  const img = await loadImage(await readDataUrl(file));
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not save the photo"))), "image/jpeg", 0.85));
}
