"use client";

import { Languages } from "lucide-react";
import { setLang } from "@/lib/i18n/lang";
import { useLang } from "./useLang";

/** EN / عربي switch. The choice is remembered in this browser. */
export default function LanguageToggle({ className = "" }: { className?: string }) {
  const lang = useLang();
  const next = lang === "ar" ? "en" : "ar";
  return <button type="button" data-no-translate className={`lang-toggle${className ? ` ${className}` : ""}`}
    onClick={() => setLang(next)} aria-label={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"} title={lang === "ar" ? "English" : "العربية"}>
    <Languages size={16} aria-hidden="true" />
    <span lang={next}>{lang === "ar" ? "EN" : "عربي"}</span>
  </button>;
}
