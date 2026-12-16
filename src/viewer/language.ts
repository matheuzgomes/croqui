import { useSyncExternalStore } from "react";
import { ALL, STAGED, UNSTAGED, WORKING, shortRev } from "../changes.js";
import type { Rev } from "../changes.js";
import en from "./messages/en.json" with { type: "json" };
import pt from "./messages/pt.json" with { type: "json" };

export type Language = "en" | "pt";
export type MessageKey = keyof typeof en;
export type Translate = (
  key: MessageKey,
  values?: Record<string, string | number>,
) => string;

const STORAGE_KEY = "diffmap-language";
const messages: Record<Language, Record<MessageKey, string>> = { en, pt };
const revKeys: Partial<Record<Rev, MessageKey>> = {
  [WORKING]: "revUncommitted",
  [STAGED]: "revStaged",
  [UNSTAGED]: "revUnstaged",
  [ALL]: "revAll",
};
const listeners = new Set<() => void>();

export function initialLanguage(
  saved: string | undefined,
  browser: string,
): Language {
  if (saved === "en" || saved === "pt") return saved;
  return browser.startsWith("pt") ? "pt" : "en";
}

function readSaved(): string | undefined {
  try {
    return typeof localStorage === "undefined"
      ? undefined
      : (localStorage.getItem(STORAGE_KEY) ?? undefined);
  } catch {
    return undefined;
  }
}

function writeSaved(language: Language): void {
  try {
    if (typeof localStorage !== "undefined")
      localStorage.setItem(STORAGE_KEY, language);
  } catch {
    return;
  }
}

function applyDocumentLang(language: Language): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language === "pt" ? "pt-BR" : "en";
}

let language: Language = initialLanguage(
  readSaved(),
  typeof navigator === "undefined" ? "" : navigator.language,
);
applyDocumentLang(language);

export function currentLanguage(): Language {
  return language;
}

export function setLanguage(next: Language): void {
  language = next;
  writeSaved(next);
  applyDocumentLang(next);
  for (const listener of listeners) listener();
}

export function translate(
  key: MessageKey,
  values: Record<string, string | number> = {},
): string {
  return messages[language][key].replace(
    /\{(\w+)\}/g,
    (match: string, name: string) =>
      Object.hasOwn(values, name) ? String(values[name]) : match,
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useText(): Translate {
  useSyncExternalStore(subscribe, currentLanguage);
  return translate;
}

export function revText(rev: Rev): string {
  const key = revKeys[rev];
  return key === undefined ? shortRev(rev) : translate(key);
}
