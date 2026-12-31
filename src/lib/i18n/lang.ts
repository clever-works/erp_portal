"use client";

import { AR, AR_BLOCKS, AR_PATTERNS } from "./ar";
import { HI, UR, type PhraseBook } from "./worker";

/** Hindi and Urdu are for the Worker portal only (R, 2026-12-31); every other page is English or Arabic. */
export type Lang = "en" | "ar" | "hi" | "ur";
type Translated = Exclude<Lang, "en">;
const BOOKS: Record<Translated, PhraseBook> = { ar: { words: AR, patterns: AR_PATTERNS, blocks: AR_BLOCKS, comma: "، " }, hi: HI, ur: UR };
const KEY = "bcore-lang";
/** A worker's Hindi or Urdu choice. Kept apart from KEY, so the sign-in page and the other portals never see it. */
const WORKER_KEY = "bcore-worker-lang";
let workerPortal = false;
const listeners = new Set<() => void>();

export function getLang(): Lang {
  if (typeof window === "undefined") return "en";
  try {
    const worker = workerPortal ? localStorage.getItem(WORKER_KEY) : null;
    if (worker === "hi" || worker === "ur") return worker;
    return localStorage.getItem(KEY) === "ar" ? "ar" : "en";
  } catch { return "en"; }
}

/** Call while the Worker portal is on screen: Hindi and Urdu work until the returned function is called. */
export function openWorkerLanguages() {
  workerPortal = true;
  listeners.forEach((listener) => listener());
  return () => { workerPortal = false; listeners.forEach((listener) => listener()); };
}

export function setLang(lang: Lang) {
  try {
    if (lang === "hi" || lang === "ur") localStorage.setItem(WORKER_KEY, lang);
    else { localStorage.setItem(KEY, lang); if (workerPortal) localStorage.removeItem(WORKER_KEY); }
  } catch { /* still switches for this visit */ }
  applyDocumentLang(lang);
  listeners.forEach((listener) => listener());
}

export function subscribeLang(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Sets <html lang> and dir so the whole layout flips to right-to-left for Arabic and Urdu. */
export function applyDocumentLang(lang: Lang) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === "ar" || lang === "ur" ? "rtl" : "ltr";
}

/** The chosen language for one piece of English text, or null when its phrase book has no entry. */
export function translate(text: string, lang: Translated): string | null {
  const { words, patterns, comma } = BOOKS[lang];
  const trimmed = text.trim();
  if (!trimmed || !/[A-Za-z]/.test(trimmed)) return null;
  const hit = words[trimmed];
  if (hit) return text.replace(trimmed, hit);
  // "Site:" style labels: look the word up without the colon.
  const colon = trimmed.match(/^(.*?)\s*:$/);
  if (colon && words[colon[1]]) return text.replace(trimmed, `${words[colon[1]]}:`);
  for (const [pattern, render] of patterns) {
    const match = trimmed.match(pattern);
    if (match) return text.replace(trimmed, render(...match.slice(1)));
  }
  // "Ahmed · Plumber · Riyadh": translate the parts we know and leave the rest (names) as they are.
  if (trimmed.includes(" · ")) {
    const parts = trimmed.split(" · ");
    const done = parts.map((part) => translate(part, lang) ?? part);
    if (done.some((part, i) => part !== parts[i])) return text.replace(trimmed, () => done.join(" · "));
  }
  // "Riyadh, Jeddah": a list is translated only when every part is a known value, so addresses stay whole.
  if (trimmed.includes(", ")) {
    const parts = trimmed.split(", ");
    if (parts.every((part) => words[part])) return text.replace(trimmed, () => parts.map((part) => words[part]).join(comma));
  }
  return null;
}

/** Asks "are you sure?" in the chosen language (the browser's own box is outside the page, so the page translator can't reach it). */
export function confirmAction(question: string): boolean {
  const lang = getLang();
  return window.confirm(lang === "en" ? question : translate(question, lang) ?? question);
}

/** Cheap pre-check so whole-sentence matching only runs near text that can start one. */
const BLOCK_HINT = /attention today|All caught up|sites are active|^Hello /;
const ATTRS = ["placeholder", "aria-label", "title", "label"] as const;
const SKIP = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "NOSCRIPT"]);

/**
 * Translates the page in place while Arabic (or a worker's Hindi or Urdu) is on, and keeps translating
 * whatever React renders next. Switching back to English restores every
 * original string. Mark an element with data-no-translate to leave it alone.
 * Names such as `ar` below hold the translated text, whichever language it is.
 */
export function startDomTranslator(root: HTMLElement, lang: Translated) {
  const textOriginals = new Map<Text, { en: string; ar: string }>();
  const attrOriginals = new Map<Element, Record<string, { en: string; ar: string }>>();

  // Sentences built from several text pieces: the first piece gets the Arabic sentence, the rest are emptied.
  const blocks = new Map<Element, { nodes: Text[]; en: string[]; ar: string[] }>();
  const blockOf = new WeakMap<Text, Element>();
  const restoreBlock = (el: Element) => {
    const block = blocks.get(el); if (!block) return;
    block.nodes.forEach((node, i) => { if (node.nodeValue === block.ar[i]) node.nodeValue = block.en[i]; blockOf.delete(node); });
    blocks.delete(el);
  };
  const tryBlock = (el: Element) => {
    if (el.childElementCount > 6 || !el.firstChild) return false;
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n && nodes.length < 40; n = walker.nextNode()) nodes.push(n as Text);
    // Read the English, even for pieces that were already translated one by one.
    const en = nodes.map((node) => { const seen = textOriginals.get(node); return seen && node.nodeValue === seen.ar ? seen.en : node.nodeValue ?? ""; });
    const full = en.join("").replace(/\s+/g, " ").trim();
    if (!full || full.length > 300) return false;
    for (const [pattern, render] of BOOKS[lang].blocks) {
      const match = full.match(pattern);
      if (!match) continue;
      const sentence = render(...match.slice(1));
      const ar = nodes.map((_, i) => (i === 0 ? sentence : ""));
      nodes.forEach((node, i) => { textOriginals.delete(node); blockOf.set(node, el); node.nodeValue = ar[i]; });
      blocks.set(el, { nodes, en, ar });
      return true;
    }
    return false;
  };

  const skipped = (el: Element | null) => !!el && (SKIP.has(el.tagName) || !!el.closest("[data-no-translate]"));

  // <option>Plumbing</option> has no value of its own, so the browser would use the Arabic label as its value,
  // and filters and forms would compare or save Arabic. Pin the English as the value first.
  const pinnedOptions = new Set<HTMLOptionElement>();
  const pinOption = (node: Text) => {
    const option = node.parentElement;
    if (!(option instanceof HTMLOptionElement) || (option.hasAttribute("value") && !pinnedOptions.has(option))) return;
    const english = [...option.childNodes].map((child) => {
      const seen = textOriginals.get(child as Text);
      return seen && child.nodeValue === seen.ar ? seen.en : child.nodeValue ?? "";
    }).join("").replace(/\s+/g, " ").trim();
    pinnedOptions.add(option);
    if (option.getAttribute("value") !== english) option.setAttribute("value", english);
  };

  const doText = (node: Text) => {
    if (skipped(node.parentElement)) return;
    if (node.parentElement?.matches(".avatar, .miniavatar, .fp-avatar")) return; // initials such as "NO" or "IT" are not words
    pinOption(node);
    const owner = blockOf.get(node);
    if (owner) {
      const block = blocks.get(owner);
      const i = block ? block.nodes.indexOf(node) : -1;
      if (block && i >= 0 && node.nodeValue === block.ar[i]) return; // our own write
      // React changed part of a translated sentence: put the English back, keep React's new piece, and redo it.
      if (block && i >= 0) { block.ar[i] = node.nodeValue ?? ""; block.en[i] = node.nodeValue ?? ""; }
      restoreBlock(owner);
      if (tryBlock(owner)) return;
    }
    if (BLOCK_HINT.test(node.nodeValue ?? "")) for (let up = node.parentElement, depth = 0; up && depth < 3; up = up.parentElement, depth++) {
      if (!blocks.has(up) && tryBlock(up)) return;
    }
    const value = node.nodeValue ?? "";
    const seen = textOriginals.get(node);
    if (seen && value === seen.ar) return; // our own write
    const ar = translate(value, lang);
    if (ar === null) { if (seen) textOriginals.delete(node); return; }
    textOriginals.set(node, { en: value, ar });
    node.nodeValue = ar;
  };

  const doAttrs = (el: Element) => {
    // What is typed in a <textarea> is never touched, but in Hindi and Urdu its placeholder is translated.
    if (skipped(el.tagName === "TEXTAREA" && lang !== "ar" ? el.parentElement : el)) return;
    for (const name of ATTRS) {
      const value = el.getAttribute(name);
      if (value === null) continue;
      const store = attrOriginals.get(el) ?? {};
      if (store[name] && store[name].ar === value) continue;
      const ar = translate(value, lang);
      if (ar === null) continue;
      store[name] = { en: value, ar };
      attrOriginals.set(el, store);
      el.setAttribute(name, ar);
    }
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) { doText(node as Text); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (skipped(el)) return;
    doAttrs(el);
    // Option labels inside <select> are text nodes too, so the walker covers them.
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let current = walker.nextNode();
    while (current) {
      if (current.nodeType === Node.TEXT_NODE) doText(current as Text); else doAttrs(current as Element);
      current = walker.nextNode();
    }
  };

  walk(root);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "characterData") doText(mutation.target as Text);
      else if (mutation.type === "attributes") doAttrs(mutation.target as Element);
      else mutation.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });

  return () => {
    observer.disconnect();
    [...blocks.keys()].forEach(restoreBlock);
    textOriginals.forEach(({ en, ar }, node) => { if (node.isConnected && node.nodeValue === ar) node.nodeValue = en; });
    pinnedOptions.forEach((option) => option.removeAttribute("value"));
    attrOriginals.forEach((store, el) => {
      for (const [name, { en, ar }] of Object.entries(store)) if (el.getAttribute(name) === ar) el.setAttribute(name, en);
    });
  };
}
