import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { hasChanged } from "../changed";

// How the records of a stage did in the check, in a few words.
export default function Checks({ records, integrity }) {
  const { t } = useTranslation();
  const statuses = records
    .filter((e) => e.details)
    .map((e) => integrity.get(e.txHash.toLowerCase()));
  const count = statuses.length;
  if (hasChanged(records, integrity)) {
    return (
      <Box component="span" sx={{ fontWeight: 600, color: "error.main" }}>
        {t("trace.changed")}
      </Box>
    );
  }
  const good = count > 0 && statuses.every((s) => s === "verified");
  return (
    <Box
      component="span"
      sx={good ? { fontWeight: 600, color: "success.main" } : undefined}
    >
      {t(good ? "trace.recordsMatch" : "trace.records", { count })}
    </Box>
  );
}
