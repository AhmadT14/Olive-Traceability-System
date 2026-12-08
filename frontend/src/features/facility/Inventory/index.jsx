import { t } from "../../../i18n";
import { useState } from "react";
import { Button as TextButton, Checkbox, Link as MuiLink } from "@mui/material";
import { Link } from "react-router-dom";
import { getMyBatches } from "../../../api";
import { ROLE_LABELS } from "../../../auth/roles";
import { useLoad } from "../../../hooks/useLoad";
import BatchLink from "../../../components/BatchLink";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import RefreshButton from "../../../components/RefreshButton";
import Table from "../../../components/Table";
import { Loading, ErrorMessage } from "../../../components/State";
import { batchRows } from "../batchTables";
import { labelPath, tracePath } from "../flow";
import { batchesOfRole } from "../roleBatches";
const ROLE = "retailer";
const NEW_TAB = { target: "_blank", rel: "noreferrer" };

// The retailer's batches: everything it confirmed and still holds. Several
// can be picked to print their labels on one page.
export default function Inventory() {
  const mine = useLoad(["me", "batches"], getMyBatches);
  const [picked, setPicked] = useState([]);
  const list = mine.data ? batchesOfRole(ROLE, mine.data).holding : [];
  // A refresh can remove a picked batch.
  const chosen = list.map((b) => b.batchId).filter((id) => picked.includes(id));
  const all = list.length > 0 && chosen.length === list.length;
  const labels = new URLSearchParams(chosen.map((id) => ["id", id]));

  const columns = [
    {
      key: "pick",
      label: "",
      hidden: t("app.select"),
      render: (b) => (
        <Checkbox
          size="small"
          sx={{ p: 0 }}
          checked={picked.includes(b.batchId)}
          onChange={(event) =>
            setPicked((ids) =>
              event.target.checked
                ? [...ids, b.batchId]
                : ids.filter((id) => id !== b.batchId),
            )
          }
          slotProps={{
            input: {
              "aria-label": t("facility.inventory.select", {
                batchId: b.batchId,
              }),
            },
          }}
        />
      ),
    },
    {
      key: "batchId",
      label: t("facility.inventory.columns.batchId"),
      render: (b) => <BatchLink batchId={b.batchId} />,
    },
    {
      key: "page",
      label: t("facility.inventory.columns.page"),
      render: (b) => (
        <MuiLink component={Link} to={tracePath(b.batchId)}>
          {t("facility.inventory.publicPage")}
        </MuiLink>
      ),
    },
    {
      key: "label",
      label: "",
      hidden: t("app.actions"),
      align: "right",
      render: (b) => (
        <Button
          size="small"
          variant="secondary"
          to={labelPath(ROLE, b.batchId)}
          {...NEW_TAB}
        >
          {t("facility.inventory.label")}
        </Button>
      ),
    },
  ];

  return (
    <Page
      eyebrow={ROLE_LABELS[ROLE]}
      title={t("facility.inventory.title")}
      intro={t("facility.inventory.intro")}
      actions={
        <>
          <RefreshButton loading={mine.loading} onClick={mine.reload}>
            {t("facility.refresh")}
          </RefreshButton>
          {chosen.length > 0 && (
            <Button to={`/retailer/labels?${labels}`} {...NEW_TAB}>
              {t("facility.inventory.printMany", { count: chosen.length })}
            </Button>
          )}
        </>
      }
    >
      {mine.loading && !mine.data && (
        <Loading text={t("facility.inbox.loading")} />
      )}
      <ErrorMessage error={mine.error} onRetry={mine.reload} />
      {mine.data && (
        <Card
          title={t(`facility.roles.${ROLE}.holding`)}
          count={list.length}
          flush
          action={
            list.length > 0 && (
              <TextButton
                size="small"
                onClick={() => setPicked(all ? [] : list.map((b) => b.batchId))}
              >
                {all
                  ? t("facility.inventory.clear")
                  : t("facility.inventory.selectAll")}
              </TextButton>
            )
          }
        >
          <Table
            columns={columns}
            rows={batchRows(list)}
            emptyText={t(`facility.roles.${ROLE}.holdingEmpty`)}
          />
        </Card>
      )}
    </Page>
  );
}
