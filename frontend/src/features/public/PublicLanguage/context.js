import { createContext, useContext } from "react";

// choose("ar" | "en") on the public pages.
export const LanguageSwitch = createContext(() => {});

export const useLanguageSwitch = () => useContext(LanguageSwitch);
