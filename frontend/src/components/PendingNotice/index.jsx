import { t } from "../../i18n";
import { readPendingSave } from "../../wallet/useTxFlow";
import Button from "../Button";
import Notice from "../Notice";

// Points to a record whose transaction is on chain but whose details still
// need saving. `kinds` is [{ key, text, path }], one per useTxFlow key; text and
// path get the batch ID and the payload. `only` limits it to one key.
export default function PendingNotice({ kinds, only, blocked = false }) {
  const items = kinds
    .filter((k) => !only || k.key === only)
    .map((k) => ({ ...k, pending: readPendingSave(k.key) }))
    .filter((k) => k.pending);

  return items.map(({ key, text, path, pending }) => {
    const id = pending.payload.batchId;
    return (
      <Notice
        key={key}
        action={
          <Button
            variant="secondary"
            size="small"
            to={path(id, pending.payload)}
          >
            {t("pendingNotice.open")}
          </Button>
        }
      >
        {text(id, pending.payload)}
        {blocked && t("pendingNotice.blocked")}
      </Notice>
    );
  });
}
