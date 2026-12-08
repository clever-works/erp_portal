"use client";

import { useEffect } from "react";
import { applyDocumentLang, startDomTranslator } from "@/lib/i18n/lang";
import { useLang } from "./useLang";

/** Mounted once in the root layout: flips the page direction and translates it while Arabic is chosen. */
export default function LanguageRuntime() {
  const lang = useLang();
  useEffect(() => {
    applyDocumentLang(lang);
    if (lang !== "ar") return;
    return startDomTranslator(document.body);
  }, [lang]);
  return null;
}
