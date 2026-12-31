"use client";

import { useSyncExternalStore } from "react";
import { getLang, subscribeLang, type Lang } from "@/lib/i18n/lang";

/** The current language ("en" or "ar", plus "hi" and "ur" in the Worker portal); re-renders when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, () => "en");
}
