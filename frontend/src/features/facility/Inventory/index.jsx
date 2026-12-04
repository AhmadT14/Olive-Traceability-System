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
import { TEXT } from "../strings";

const T = TEXT.inventory;
const C = T.columns;
const ROLE = "retailer";
const NEW_TAB = { target: "_blank", rel: "noreferrer" };

// The retailer's batches: everything it confirmed and still holds. Several
// can be picked to print their labels on one page.
export default function Inventory() {
  const mine = useLoad(["me", "batches"], getMyBatches);
  const [picked, setPicked] = useState([]);
  const R = TEXT.roles[ROLE];
  const list = mine.data ? batchesOfRole(ROLE, mine.data).holding : [];
  // A refresh can remove a picked batch.
  const chosen = list.map((b) => b.batchId).filter((id) => picked.includes(id));
  const all = list.length > 0 && chosen.length === list.length;
  const labels = new URLSearchParams(chosen.map((id) => ["id", id]));

  const columns = [
    {
      key: "pick",
      label: "",
      hidden: "Select",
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
          slotProps={{ input: { "aria-label": T.select(b.batchId) } }}
        />
      ),
    },
    {
      key: "batchId",
      label: C.batchId,
      render: (b) => <BatchLink batchId={b.batchId} />,
    },
    {
      key: "page",
      label: C.page,
      render: (b) => (
        <MuiLink component={Link} to={tracePath(b.batchId)}>
          {T.publicPage}
        </MuiLink>
      ),
    },
    {
      key: "label",
      label: "",
      hidden: "Actions",
      align: "right",
      render: (b) => (
        <Button
          size="small"
          variant="secondary"
          to={labelPath(ROLE, b.batchId)}
          {...NEW_TAB}
        >
          {T.label}
        </Button>
      ),
    },
  ];

  return (
    <Page
      eyebrow={ROLE_LABELS[ROLE]}
      title={T.title}
      intro={T.intro}
      actions={
        <>
          <RefreshButton loading={mine.loading} onClick={mine.reload}>
            {TEXT.refresh}
          </RefreshButton>
          {chosen.length > 0 && (
            <Button to={`/retailer/labels?${labels}`} {...NEW_TAB}>
              {T.printMany(chosen.length)}
            </Button>
          )}
        </>
      }
    >
      {mine.loading && !mine.data && <Loading text={TEXT.inbox.loading} />}
      <ErrorMessage error={mine.error} onRetry={mine.reload} />
      {mine.data && (
        <Card
          title={R.holding}
          count={list.length}
          flush
          action={
            list.length > 0 && (
              <TextButton
                size="small"
                onClick={() => setPicked(all ? [] : list.map((b) => b.batchId))}
              >
                {all ? T.clear : T.selectAll}
              </TextButton>
            )
          }
        >
          <Table
            columns={columns}
            rows={batchRows(list)}
            emptyText={R.holdingEmpty}
          />
        </Card>
      )}
    </Page>
  );
}
