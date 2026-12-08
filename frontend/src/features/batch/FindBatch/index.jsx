import { t } from "../../../i18n";
import Button from "../../../components/Button";
import Page from "../../../components/Page";
import BatchSearch from "../BatchSearch";

const OPEN = {
  key: "open",
  label: "",
  get hidden() {
    return t("app.actions");
  },
  align: "right",
  render: (b) => (
    <Button
      size="small"
      variant="secondary"
      to={`/batches/${encodeURIComponent(b.batchId)}`}
    >
      {t("batch.find.open")}
    </Button>
  ),
};

export default function FindBatch() {
  return (
    <Page
      eyebrow={t("batch.general")}
      title={t("batch.find.title")}
      intro={t("batch.find.intro")}
    >
      <BatchSearch title={t("batch.find.table")} extraColumns={[OPEN]} />
    </Page>
  );
}
