import { useState } from "react";
import {
  getMillDestinations,
  getMyProfile,
  isBatchIdTaken,
  prepareBatch,
  saveBatch,
} from "../../../api";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import RecordForm from "../../../forms/RecordForm";
import AddressChip from "../../../components/AddressChip";
import Button from "../../../components/Button";
import Page from "../../../components/Page";
import SuccessScreen from "../../../components/SuccessScreen";
import { Loading, ErrorMessage } from "../../../components/State";
import { SelectInput, TextInput } from "../../../components/form";
import { makeBatchId, randomSuffix } from "../../../utils/batchId";
import { shortAddress } from "../../../utils/format";
import { TEXT } from "../strings";

const T = TEXT.create;
const MAX_ID_TRIES = 5;

// The save route takes the same record, minus destinationAddress.
function saveFarmBatch(payload, txHash) {
  const body = { txHash, ...payload };
  delete body.destinationAddress;
  return saveBatch(body);
}

function keptRecord(payload) {
  const record = { ...payload };
  delete record.batchId;
  delete record.destinationAddress;
  return record;
}

const idFor = (values, suffix) =>
  makeBatchId({
    location: values.location,
    harvestDate: values.harvest_date,
    suffix,
  });

function Created({ batchId, onAnother }) {
  const D = TEXT.done;
  const path = `/trace/${encodeURIComponent(batchId)}`;
  const publicUrl = `${window.location.origin}${path}`;
  return (
    <SuccessScreen
      title={D.title}
      text={D.intro}
      rows={[
        { label: D.batchId, value: batchId, mono: true },
        {
          label: D.publicLink,
          value: <AddressChip address={publicUrl} name={publicUrl} />,
        },
      ]}
      actions={
        <>
          <Button to={`/batches/${encodeURIComponent(batchId)}`}>
            {D.openBatch}
          </Button>
          <Button variant="secondary" onClick={onAnother}>
            {D.another}
          </Button>
          <Button variant="secondary" to="/farmer">
            {D.overview}
          </Button>
        </>
      }
    />
  );
}

export default function CreateBatch() {
  const mills = useLoad(["destinations", "mill"], getMillDestinations);
  const profile = useLoad(["me", "profile"], getMyProfile);
  const [round, setRound] = useState(0);
  const [suffix, setSuffix] = useState(randomSuffix);
  const [mill, setMill] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(null);
  const flow = useTxFlow({
    key: "farmer-create-batch",
    prepare: prepareBatch,
    save: saveFarmBatch,
  });

  // A save waiting for retry shows the kept values: they are what gets saved.
  const kept = flow.pending ? flow.pending.payload : null;
  const options = (mills.data && mills.data.destinations) || [];
  const destination = kept
    ? kept.destinationAddress
    : mill || (options[0] && options[0].address) || "";
  const serverErrors = (flow.error && flow.error.fieldErrors) || {};

  // Tries new random parts until the chain has no batch with that ID.
  async function freeBatchId(record) {
    let s = suffix;
    for (let i = 0; i < MAX_ID_TRIES; i += 1) {
      if (!(await isBatchIdTaken(idFor(record, s)))) {
        setSuffix(s);
        return idFor(record, s);
      }
      s = randomSuffix();
    }
    throw new Error(T.idFailed);
  }

  async function create(record) {
    setCheckError(null);
    setChecking(true);
    let batchId;
    try {
      batchId = await freeBatchId(record);
    } catch (err) {
      setCheckError(err);
      return;
    } finally {
      setChecking(false);
    }
    // One payload object for both prepare and save.
    await flow.run({ batchId, destinationAddress: destination, ...record });
  }

  function startAnother() {
    flow.reset();
    setMill("");
    setSuffix(randomSuffix());
    setRound((n) => n + 1);
  }

  if (flow.step === "done" && flow.result) {
    return <Created batchId={flow.result.batchId} onAnother={startAnother} />;
  }

  let noMills = T.loadingMills;
  if (mills.error) noMills = T.millsFailed;
  else if (mills.data) noMills = T.noMills;

  return (
    <Page eyebrow={TEXT.role} title={T.title} intro={T.intro}>
      <ErrorMessage error={mills.error} onRetry={mills.reload} />
      <RecordForm
        key={round}
        title={T.record}
        fields={RECORD_FIELDS.farm}
        flow={{ ...flow, busy: flow.busy || checking }}
        kept={kept ? keptRecord(kept) : undefined}
        // The farm's own location, until the farmer edits it.
        defaults={{
          location: (profile.data && profile.data.profile.location) || "",
        }}
        onRecord={create}
        attachments
        disabled={!destination}
        submit={T.submit}
        working={T.working}
        top={(values, locked) => (
          <>
            <TextInput
              id="batchId"
              label={T.batchId}
              hint={T.batchIdHint}
              value={kept ? kept.batchId : idFor(values, suffix)}
              readOnly
              mono
            />
            <SelectInput
              id="destinationAddress"
              label={T.mill}
              required
              value={destination}
              onChange={setMill}
              disabled={locked || options.length === 0}
              error={serverErrors.destinationAddress}
              hint={
                mills.data && options.length === 0 ? T.noMillsHint : undefined
              }
              options={options.map((m) => ({
                value: m.address,
                label: m.name || shortAddress(m.address),
              }))}
              placeholder={options.length === 0 ? noMills : undefined}
            />
          </>
        )}
      />
      {checking && <Loading text={T.checking} />}
      <ErrorMessage error={checkError} />
    </Page>
  );
}
