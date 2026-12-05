/** The browser's "install this app" offer (Chrome, Edge, Samsung Internet). Safari on iPhone has none. */
export type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function rememberInstallPrompt(e: InstallPromptEvent | null) { saved = e; listeners.forEach((fn) => fn()); }
export function installPrompt() { return saved; }
export function onInstallPromptChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** True when the portal is already running as an installed app. */
export function isInstalled() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone / iPad, where the app is added from Safari's Share menu instead. */
export function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
