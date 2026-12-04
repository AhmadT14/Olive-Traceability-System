import { useTranslation } from "react-i18next";

// texts("trace.stages"): a whole section of the page's language as it is
// written in the locale file. For lists, and for components that take a set
// of texts; single texts use t().
export function useTexts() {
  const { i18n } = useTranslation();
  return (key) => i18n.getResource(i18n.language, "translation", key);
}

// The Arabic of an English error message, or the message itself.
export function useErrorText() {
  const texts = useTexts();
  return (message) => (message && texts("errors")[message]) || message;
}
