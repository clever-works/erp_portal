"use client";

import { useEffect } from "react";
import { rememberInstallPrompt, type InstallPromptEvent } from "./install";

/**
 * Registers /sw.js so the portal can be installed as a phone app and its screens open without signal.
 * Also keeps the browser's "install" offer, which can arrive before anyone signs in.
 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); rememberInstallPrompt(e as InstallPromptEvent); };
    const done = () => rememberInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => { /* optional: the site still works */ });
    return () => { window.removeEventListener("beforeinstallprompt", keep); window.removeEventListener("appinstalled", done); };
  }, []);
  return null;
}
