import { Typography } from "@mui/material";
import { useAuth } from "../../../auth/useAuth";
import { ROLE_LABELS } from "../../../auth/roles";
import { readPendingSave } from "../../../wallet/useTxFlow";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import { EmptyState } from "../../../components/State";
import { TEXT } from "../../batch/strings";
import { kindsOf } from "../kinds";

const T = TEXT.pending;

// Every save of the active role that is still waiting in this browser. GET
// /me/pending is not used: it also lists drafts that were never signed.
export default function PendingPage() {
  const { session } = useAuth();
  const role = session.activeRole;
  const kinds = kindsOf(role);
  const some = kinds.some((k) => readPendingSave(k.key));
  return (
    <Page eyebrow={ROLE_LABELS[role]} title={T.title} intro={T.intro}>
      {some ? (
        <PendingNotice kinds={kinds} />
      ) : (
        <Card>
          <EmptyState>{T.empty}</EmptyState>
        </Card>
      )}
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {T.note}
      </Typography>
    </Page>
  );
}
