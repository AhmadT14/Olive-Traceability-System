import { t } from "../../i18n";

// The six chain stages in order. The name shown to users is read when shown,
// so it follows the language.
export const STAGES = [
  "Farm",
  "Mill",
  "Storage",
  "Exporter",
  "Importer",
  "Retailer",
].map((key) => ({
  key,
  get label() {
    return t(`stageNames.${key}`);
  },
}));

export const stageLabel = (key) =>
  STAGES.some((s) => s.key === key) ? t(`stageNames.${key}`) : key;
