import { t } from "../../i18n";
import { FACILITIES } from "../facility/config";
import { pendingKinds as facilityKinds } from "../facility/flow";
import { PENDING_KINDS as TRANSPORTER } from "../transporter/jobs";
import { listerPendingKind } from "../reservation/paths";
import { ADMIN_PENDING } from "../admin/paths";

// Every save a role can have waiting, as PendingNotice kinds: { key,
// text(id), path(payload id) }.
export function kindsOf(role) {
  if (role === "admin") return ADMIN_PENDING;
  if (role === "transporter") return TRANSPORTER;
  if (role === "farmer") {
    return [
      {
        key: "farmer-create-batch",
        text: (batchId) => t("farmer.create.pending", { batchId }),
        path: () => "/farmer/batches/new",
      },
      listerPendingKind("farmer"),
    ];
  }
  return FACILITIES[role] ? facilityKinds(role) : [];
}
