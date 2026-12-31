"use client";

import { useLayoutEffect } from "react";
import { Languages } from "lucide-react";
import { openWorkerLanguages, setLang, type Lang } from "@/lib/i18n/lang";
import { useLang } from "./useLang";

const LANGUAGES: [Lang, string][] = [["en", "English"], ["ar", "العربية"], ["hi", "हिन्दी"], ["ur", "اردو"]];

/** Language list for site workers: Hindi and Urdu besides English and Arabic. They switch off again when this leaves the screen. */
export default function WorkerLanguageSelect() {
  const lang = useLang();
  useLayoutEffect(openWorkerLanguages, []);
  return <label className="lang-select" data-no-translate>
    <Languages size={16} aria-hidden="true" />
    <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
      {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
    </select>
  </label>;
}
