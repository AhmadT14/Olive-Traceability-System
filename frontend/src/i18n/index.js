import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar";
import en from "./locales/en";

// Every text of the site is in locales/en.js and locales/ar.js, under the
// same keys. Components read them with t("area.key", { values }).

const STORAGE_KEY = "olive_language";

// The saved choice, else Arabic for a browser set to Arabic, else English.
function firstLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.toLowerCase().startsWith("ar") ? "ar" : "en";
}

// Keeps <html lang dir> and the tab title in step with the language, and
// remembers the choice.
function applyLanguage(language) {
  document.documentElement.lang = language;
  document.documentElement.dir = i18n.dir(language);
  document.title = [i18n.t("brandName"), i18n.t("brandSuffix")]
    .join(" ")
    .trim();
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    /* storage unavailable */
  }
}

i18n.on("languageChanged", applyLanguage);

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: firstLanguage(),
  fallbackLng: "en",
  initAsync: false,
  interpolation: { escapeValue: false }, // React already escapes
});

applyLanguage(i18n.language);

// Another tab chose a language: follow it.
window.addEventListener("storage", (event) => {
  const next = event.newValue;
  if (event.key === STORAGE_KEY && (next === "ar" || next === "en")) {
    if (next !== i18n.language) i18n.changeLanguage(next);
  }
});

// t() for code outside components (column lists, loaders, helpers). It reads
// the language shown now; the pages render again when it changes (App).
export const t = (...args) => i18n.t(...args);

export default i18n;

// For toLocaleDateString: Levant month names with Latin digits in Arabic, and
// the browser's own format in English.
export const dateLocale = (language = i18n.language) =>
  language === "ar" ? "ar-PS-u-nu-latn" : undefined;
