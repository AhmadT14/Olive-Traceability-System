import { t } from "../../../i18n";
import { Box } from "@mui/material";
import Button from "../../../components/Button";
import { listerReleasePath } from "../../reservation/paths";
import { FACILITIES } from "../config";
import { intakePath, labelPath, listPath } from "../flow";

// What a facility can do with a batch: confirm it ("awaiting"), list it or
// print its label ("holding"), or take back its reservation ("listed").
export default function NextStep({ role, batch: b, group }) {
  if (group === "awaiting") {
    return (
      <Button size="small" to={intakePath(role, b.batchId)}>
        {t("facility.inbox.confirm")}
      </Button>
    );
  }
  const label = FACILITIES[role].qr && (
    <Button
      size="small"
      variant="secondary"
      to={labelPath(role, b.batchId)}
      target="_blank"
      rel="noreferrer"
    >
      {t("facility.inbox.label")}
    </Button>
  );
  if (group === "holding") {
    return FACILITIES[role].listing ? (
      <Button size="small" to={listPath(role, b.batchId)}>
        {t(`facility.roles.${role}.list`)}
      </Button>
    ) : (
      label
    );
  }
  return (
    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
      {b.status === "Reserved" && (
        <Button
          size="small"
          variant="secondary"
          to={listerReleasePath(role, b.batchId)}
        >
          {t("reservation.link")}
        </Button>
      )}
      {label}
    </Box>
  );
}
