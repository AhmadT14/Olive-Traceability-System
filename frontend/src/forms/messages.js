import { t } from "../i18n";

// What a form says about a wrong value, in the page's language
// (i18n/locales `validation`): { required, number, positive, notNegative,
// whole, email, tooLong }.
export const currentMessages = () => t("validation", { returnObjects: true });
