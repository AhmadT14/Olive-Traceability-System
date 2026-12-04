import { useSearchParams } from "react-router-dom";
import Page from "../../../components/Page";
import BatchSearch from "../../batch/BatchSearch";
import { TEXT } from "../strings";

const T = TEXT.batches;

// The admin's search over every batch, with the check of its records.
// ?integrity=mismatch opens it on one result (from the overview).
export default function AllBatches() {
  const [params, setParams] = useSearchParams();
  return (
    <Page eyebrow={TEXT.role} title={T.title} intro={T.intro}>
      <BatchSearch
        title={T.table}
        integrity={{
          value: params.get("integrity") || "",
          onChange: (value) =>
            setParams(value ? { integrity: value } : {}, { replace: true }),
        }}
      />
    </Page>
  );
}
