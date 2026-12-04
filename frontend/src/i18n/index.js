import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar";
import en from "./locales/en";

// Only the public pages have Arabic for now (PublicLanguage picks the
// language there). Everything behind sign in stays in English.
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  lng: "en",
  fallbackLng: "en",
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;

// For toLocaleDateString: Levant month names with Latin digits in Arabic, and
// the browser's own format in English.
export const dateLocale = (language) =>
  language === "ar" ? "ar-PS-u-nu-latn" : undefined;
