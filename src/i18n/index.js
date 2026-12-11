// Tiny translation helper: t("posts.title"), t("map.going", { n: 3 })
import en from "./en.js";
import tr from "./tr.js";
import bs from "./bs.js";

// Some browsers (e.g. Electron builds) say they support "bs" but have no Bosnian date data
// and print "M12 11, Fri". Then Serbian Latin (Bosnia) is used, which is nearly identical.
function bosnianLocale() {
  try {
    const sample = new Intl.DateTimeFormat("bs-BA", { month: "long" }).format(new Date(2026, 11, 1));
    return /^M?\d/.test(sample) ? "sr-Latn-BA" : "bs-BA";
  } catch {
    return "sr-Latn-BA";
  }
}

export const LANGUAGES = {
  en: { label: "English", short: "EN", locale: "en-GB", strings: en },
  tr: { label: "Türkçe", short: "TR", locale: "tr-TR", strings: tr },
  bs: { label: "Bosanski", short: "BS", locale: bosnianLocale(), strings: bs },
};
const STORAGE_KEY = "supporttown.lang";

export function initialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES[saved]) return saved;
  } catch {
    /* storage blocked */
  }
  const browser = (navigator.language || "en").slice(0, 2).toLowerCase();
  if (browser === "tr") return "tr";
  if (["bs", "hr", "sr"].includes(browser)) return "bs";
  return "en";
}

// The active language also lives outside React, so non-component code (API errors) can use it
let current = initialLanguage();

export function setCurrentLanguage(lang) {
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage blocked */
  }
  document.documentElement.lang = lang;
}

export const currentLanguage = () => current;
export const currentLocale = () => LANGUAGES[current].locale;

export function translate(key, vars, lang = current) {
  const text = LANGUAGES[lang]?.strings[key] ?? en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

// Server error messages are English; show a translation when there is one
export function translateError(message) {
  const exact = LANGUAGES[current].strings[`error:${message}`];
  if (exact) return exact;
  const patterns = [
    [/^You can publish up to (\d+) posts per day\.$/, "error:postsPerDay"],
    [/^You can create up to (\d+) events per day\.$/, "error:eventsPerDay"],
    [/^New members can't post links during their first (\d+) days\.$/, "error:newMemberLinks"],
    [/^(.+) must be at most (\d+) characters\.$/, "error:tooLong"],
    [/^(.+) must be at least (\d+) characters\.$/, "error:tooShort"],
    [/^(.+) is required\.$/, "error:required"],
  ];
  for (const [regex, key] of patterns) {
    const match = regex.exec(message);
    if (!match || !LANGUAGES[current].strings[key]) continue;
    const field = LANGUAGES[current].strings[`field:${match[1]}`] ?? match[1];
    return translate(key, { n: match[2] ?? match[1], field });
  }
  return message;
}
