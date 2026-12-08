import { t } from "../../../i18n";
import { useSearchParams } from "react-router-dom";
import Page from "../../../components/Page";
import BatchSearch from "../../batch/BatchSearch";

// The admin's search over every batch, with the check of its records.
// ?integrity=mismatch opens it on one result (from the overview).
export default function AllBatches() {
  const [params, setParams] = useSearchParams();
  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("admin.batches.title")}
      intro={t("admin.batches.intro")}
    >
      <BatchSearch
        title={t("admin.batches.table")}
        integrity={{
          value: params.get("integrity") || "",
          onChange: (value) =>
            setParams(value ? { integrity: value } : {}, { replace: true }),
        }}
      />
    </Page>
  );
}
