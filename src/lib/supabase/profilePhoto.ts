import { useSyncExternalStore } from "react";
import { squarePhoto } from "@/lib/photo";
import { supabase } from "./client";

/**
 * The signed-in person's profile picture (R, 2026-12-17). It is kept in the private "profile-photos" storage bucket,
 * in a folder named after their login, so each person can only open and change their own.
 */
const BUCKET = "profile-photos";
let current: string | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
function show(photo: Blob | null) {
  if (current) URL.revokeObjectURL(current);
  current = photo ? URL.createObjectURL(photo) : undefined;
  listeners.forEach((listener) => listener());
}

/** The picture's address for an <img>, or undefined when there is none. */
export const useProfilePhoto = () => useSyncExternalStore(subscribe, () => current, () => undefined);
export const clearProfilePhoto = () => show(null);

async function myFile() {
  const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
  return data.session ? `${data.session.user.id}/photo.jpg` : null;
}

export async function loadProfilePhoto() {
  const path = await myFile();
  if (!supabase || !path) return;
  const { data } = await supabase.storage.from(BUCKET).download(path);
  // Someone else may have signed in while the picture was loading.
  if (path === await myFile()) show(data);
}

/** Saves a new picture. Returns what went wrong, or null. */
export async function saveProfilePhoto(file: File): Promise<string | null> {
  const path = await myFile();
  if (!supabase || !path) return "Sign in again to change your photo.";
  let photo: Blob;
  try { photo = await squarePhoto(file); } catch { return "Choose a photo (JPG or PNG)."; }
  const { error } = await supabase.storage.from(BUCKET).upload(path, photo, { upsert: true, contentType: "image/jpeg", cacheControl: "0" });
  if (error) return "Your photo could not be saved. Try again later.";
  show(photo);
  return null;
}

export async function removeProfilePhoto(): Promise<string | null> {
  const path = await myFile();
  if (!supabase || !path) return "Sign in again to change your photo.";
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) return "Your photo could not be removed. Try again later.";
  show(null);
  return null;
}
