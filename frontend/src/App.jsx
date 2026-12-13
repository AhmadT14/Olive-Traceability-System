import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import AppProviders from "./app/AppProviders";
import CaptchaDialog from "./components/CaptchaDialog";
import { useCategories } from "./forms/categories";
import { refreshAll } from "./lib/queryClient";
import AppRoutes from "./routes/index.jsx";

// Reading the language here renders every page again when it changes, so
// texts made outside components (column lists, labels) follow too. Loaded
// data holds a few made texts, so it is loaded again as well.
function Pages() {
  const { i18n } = useTranslation();
  // The category labels: every page renders again once they arrive.
  useCategories();
  useEffect(() => {
    const reload = () => refreshAll();
    i18n.on("languageChanged", reload);
    return () => i18n.off("languageChanged", reload);
  }, [i18n]);
  return (
    <>
      <AppRoutes />
      <CaptchaDialog />
    </>
  );
}

export default function App() {
  return (
    <AppProviders>
      <Pages />
    </AppProviders>
  );
}
