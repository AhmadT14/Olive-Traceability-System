import { t } from "../../../i18n";
import { getMyBatches } from "../../../api";
import { ROLE_LABELS } from "../../../auth/roles";
import { useLoad } from "../../../hooks/useLoad";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Notice from "../../../components/Notice";
import Page from "../../../components/Page";
import PendingNotice from "../../../components/PendingNotice";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { batchColumns, batchRows } from "../batchTables";
import { FACILITIES } from "../config";
import { pendingKinds } from "../flow";
import { batchesOfRole } from "../roleBatches";

// The role's inbox: what waits for its confirmation, what it holds and what
// it listed. The retailer lists nothing; its holdings are in Inventory.
export default function FacilityInbox({ role }) {
  const mine = useLoad(["me", "batches"], getMyBatches);
  const data = mine.data && batchesOfRole(role, mine.data);
  const sections = [
    [
      "awaiting",
      "awaitingMyConfirmation",
      t("facility.inbox.awaiting"),
      t("facility.inbox.awaitingEmpty"),
    ],
    ...(FACILITIES[role].listing
      ? [
          [
            "holding",
            "holding",
            t(`facility.roles.${role}.holding`),
            t(`facility.roles.${role}.holdingEmpty`),
          ],
          [
            "listed",
            "listedByMe",
            t("facility.inbox.listed"),
            t("facility.inbox.listedEmpty"),
          ],
        ]
      : []),
  ];

  return (
    <Page
      eyebrow={ROLE_LABELS[role]}
      title={t(`facility.roles.${role}.inbox`)}
      actions={
        <RefreshButton loading={mine.loading} onClick={mine.reload}>
          {t("facility.refresh")}
        </RefreshButton>
      }
    >
      <PendingNotice kinds={pendingKinds(role)} />
      {mine.loading && !data && <Loading text={t("facility.inbox.loading")} />}
      <ErrorMessage error={mine.error} onRetry={mine.reload} />
      {data &&
        sections.map(([group, key, title, empty]) => (
          <Card key={group} title={title} count={data[key].length} flush>
            <Table
              columns={batchColumns(role, group)}
              rows={batchRows(data[key])}
              emptyText={empty}
            />
          </Card>
        ))}
      {data && role === "retailer" && (
        <Notice
          tone="neutral"
          action={
            <Button variant="secondary" size="small" to="/retailer/inventory">
              {t("facility.inbox.toInventory")}
            </Button>
          }
        >
          {t("facility.inbox.retailerNote")}
        </Notice>
      )}
    </Page>
  );
}
