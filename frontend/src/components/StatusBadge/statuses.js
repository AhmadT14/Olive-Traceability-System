import { t } from "../../i18n";

const status = (key, tone) => ({
  tone,
  get label() {
    return t(`statuses.${key}`);
  },
});

// Custody status from GET /batches/:id/chain.
export const STATUS = {
  Created: status("Created", "success"),
  Listed: status("Listed", "warning"),
  Reserved: status("Reserved", "warning"),
  PendingHandover: status("PendingHandover", "warning"),
};
