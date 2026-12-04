// The six chain stages in order, with the names shown to users.
export const STAGES = [
  { key: "Farm", label: "Farm" },
  { key: "Mill", label: "Olive mill" },
  { key: "Storage", label: "Storage" },
  { key: "Exporter", label: "Exporter" },
  { key: "Importer", label: "Importer" },
  { key: "Retailer", label: "Retailer" },
];

export const stageLabel = (key) =>
  STAGES.find((s) => s.key === key)?.label || key;
