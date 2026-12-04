import { useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router-dom";
import { LanguageSwitch } from "./context";

const KEY = "olive_language";

// The saved choice, else Arabic for a browser set to Arabic, else English.
function firstLanguage() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.toLowerCase().startsWith("ar") ? "ar" : "en";
}

// Language of the public pages (the routes inside it). It sets the document's
// language and direction while they are open, and goes back to English on
// leaving, because the pages behind sign in are only in English for now.
export default function PublicLanguage() {
  const { i18n } = useTranslation();
  const [language, setChosen] = useState(firstLanguage);

  useLayoutEffect(() => {
    const apply = (lng) => {
      i18n.changeLanguage(lng);
      document.documentElement.lang = lng;
      document.documentElement.dir = i18n.dir(lng);
      document.title = [i18n.t("brandName"), i18n.t("brandSuffix")]
        .join(" ")
        .trim();
    };
    apply(language);
    return () => apply("en");
  }, [i18n, language]);

  function choose(next) {
    setChosen(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage unavailable */
    }
  }

  return (
    <LanguageSwitch.Provider value={choose}>
      <Outlet />
    </LanguageSwitch.Provider>
  );
}
