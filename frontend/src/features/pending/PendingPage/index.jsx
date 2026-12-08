import { t } from "../../../i18n";
import { Typography } from "@mui/material";
import { useAuth } from "../../../auth/useAuth";
import { ROLE_LABELS } from "../../../auth/roles";
import { readPendingSave } from "../../../wallet/useTxFlow";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import { EmptyState } from "../../../components/State";
import { kindsOf } from "../kinds";

// Every save of the active role that is still waiting in this browser. GET
// /me/pending is not used: it also lists drafts that were never signed.
export default function PendingPage() {
  const { session } = useAuth();
  const role = session.activeRole;
  const kinds = kindsOf(role);
  const some = kinds.some((k) => readPendingSave(k.key));
  return (
    <Page
      eyebrow={ROLE_LABELS[role]}
      title={t("batch.pending.title")}
      intro={t("batch.pending.intro")}
    >
      {some ? (
        <PendingNotice kinds={kinds} />
      ) : (
        <Card>
          <EmptyState>{t("batch.pending.empty")}</EmptyState>
        </Card>
      )}
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {t("batch.pending.note")}
      </Typography>
    </Page>
  );
}
