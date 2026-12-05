"use client";

import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { installPrompt, isInstalled, isIos, onInstallPromptChange, rememberInstallPrompt } from "./install";

const DISMISSED = "bcore-install-dismissed";

/** "Get the Bcore app" card for the worker and supervisor home screen. Hidden once installed or closed. */
export default function InstallAppCard() {
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");

  useEffect(() => {
    const update = () => {
      if (isInstalled() || localStorage.getItem(DISMISSED)) return setMode("hidden");
      if (installPrompt()) return setMode("prompt");
      setMode(isIos() ? "ios" : "hidden");
    };
    update();
    return onInstallPromptChange(update);
  }, []);

  if (mode === "hidden") return null;

  const close = () => { localStorage.setItem(DISMISSED, "1"); setMode("hidden"); };
  const install = async () => {
    const e = installPrompt();
    if (!e) return;
    await e.prompt();
    const { outcome } = await e.userChoice;
    rememberInstallPrompt(null);
    if (outcome === "accepted") setMode("hidden");
  };

  return <section className="fp-card fp-install" aria-label="Install the Bcore app">
    <button className="fp-install-close" onClick={close} aria-label="Not now"><X size={18} /></button>
    <img src="/icons/icon-192.png" alt="" width={48} height={48} />
    <div>
      <b>Get the Bcore app</b>
      {mode === "prompt" ? <>
        <p>Open Bcore from your home screen, like any other app.</p>
        <button className="fp-btn fp-install-btn" onClick={install}><Download size={17} /> Install app</button>
      </> : <ol>
        <li>Tap <Share size={15} aria-label="Share" /> <b>Share</b> at the bottom of Safari</li>
        <li>Tap <SquarePlus size={15} aria-hidden="true" /> <b>Add to Home Screen</b>, then <b>Add</b></li>
      </ol>}
    </div>
  </section>;
}
