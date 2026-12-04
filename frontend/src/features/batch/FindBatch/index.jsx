import Button from "../../../components/Button";
import Page from "../../../components/Page";
import BatchSearch from "../BatchSearch";
import { TEXT } from "../strings";

const T = TEXT.find;

const OPEN = {
  key: "open",
  label: "",
  hidden: "Actions",
  align: "right",
  render: (b) => (
    <Button
      size="small"
      variant="secondary"
      to={`/batches/${encodeURIComponent(b.batchId)}`}
    >
      {T.open}
    </Button>
  ),
};

export default function FindBatch() {
  return (
    <Page eyebrow={TEXT.general} title={T.title} intro={T.intro}>
      <BatchSearch title={T.table} extraColumns={[OPEN]} />
    </Page>
  );
}
