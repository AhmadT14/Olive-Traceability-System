import { t } from "../../../i18n";
import { useState } from "react";
import { Box } from "@mui/material";
import { useParams } from "react-router-dom";
import { getBatchChain, getBatchDestinations } from "../../../api";
import { ROLE_LABELS } from "../../../auth/roles";
import { useAuth } from "../../../auth/useAuth";
import { useLoad } from "../../../hooks/useLoad";
import { readPendingSave, useTxFlow } from "../../../wallet/useTxFlow";
import { RECORD_FIELDS } from "../../../forms/fields";
import RecordForm from "../../../forms/RecordForm";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Page from "../../../components/Page";
import ParticipantName from "../../../components/ParticipantName";
import PendingNotice from "../../../components/PendingNotice";
import SuccessScreen from "../../../components/SuccessScreen";
import { Loading, ErrorMessage } from "../../../components/State";
import { Labeled, SelectInput } from "../../../components/form";
import { shortAddress } from "../../../utils/format";
import QrPreview from "../QrPreview";
import { FACILITIES } from "../config";
import { isInFacility } from "../roleBatches";
import {
  batchPath,
  inboxPath,
  intakeKey,
  keptValues,
  labelPath,
  listKey,
  pendingKinds,
  same,
  tracePath,
} from "../flow";

const LabelButton = ({ role, batchId, ...rest }) => (
  <Button
    to={labelPath(role, batchId)}
    target="_blank"
    rel="noreferrer"
    {...rest}
  >
    {t("facility.list.printLabel")}
  </Button>
);

// Reads the batch again: the save answer does not name the destination.
function Listed({ role, batchId }) {
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  return (
    <SuccessScreen
      title={t("facility.listed.title")}
      text={t("facility.listed.intro", { batchId })}
      rows={[
        {
          label: t("facility.listed.goingTo"),
          value: chain.data ? (
            <ParticipantName address={chain.data.destination} />
          ) : (
            "..."
          ),
        },
      ]}
      actions={
        <>
          {FACILITIES[role].qr && <LabelButton role={role} batchId={batchId} />}
          <Button variant="secondary" to={batchPath(batchId)}>
            {t("facility.listed.openBatch")}
          </Button>
          <Button variant="secondary" to={inboxPath(role)}>
            {t("facility.listed.toInbox")}
          </Button>
        </>
      }
    />
  );
}

// Record the outgoing details and list the batch for the next role.
export default function ListForPickup({ role }) {
  const config = FACILITIES[role];
  const key = listKey(role);
  const { batchId } = useParams();
  const { session } = useAuth();
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  const [picked, setPicked] = useState("");
  const flow = useTxFlow({
    key,
    prepare: config.listing.prepare,
    // Save takes the same record as prepare. The batch ID moves to the URL
    // and the destination is only needed for prepare.
    save: (payload, txHash) =>
      config.listing.save(payload.batchId, {
        txHash,
        ...keptValues(payload, "destinationAddress"),
      }),
  });

  const pending = flow.pending;
  const pendingHere = pending && pending.payload.batchId === batchId;
  const batch = chain.data;
  const ready =
    batch &&
    isInFacility(role, batch) &&
    same(batch.custodian, session.address);
  // The route answers only while the batch can still be listed.
  const targets = useLoad(
    ready && !pendingHere ? ["batch", batchId, "destinations"] : null,
    () => getBatchDestinations(batchId),
  );

  const header = {
    eyebrow: ROLE_LABELS[role],
    title: t(`facility.roles.${role}.listTitle`, { id: batchId }),
    back: { to: inboxPath(role), label: t("facility.list.toInbox") },
  };

  if (flow.step === "done") return <Listed role={role} batchId={batchId} />;

  // The receipt details of this batch must be saved before it is listed,
  // or its history keeps a gap.
  const intakePending = readPendingSave(intakeKey(role));
  if (intakePending && intakePending.payload.batchId === batchId) {
    return (
      <Page {...header} intro={t("facility.list.intakeFirst")}>
        <PendingNotice kinds={pendingKinds(role)} only={intakeKey(role)} />
      </Page>
    );
  }

  // Another listing still needs its details saved; that comes first.
  if (pending && !pendingHere) {
    return (
      <Page {...header}>
        <PendingNotice kinds={pendingKinds(role)} only={key} blocked />
      </Page>
    );
  }

  const open = ready || pendingHere || flow.busy;
  if (chain.loading && (!batch || !open))
    return <Loading text={t("facility.loading")} />;
  if (!batch) {
    return <ErrorMessage error={chain.error} onRetry={chain.reload} />;
  }
  if (!open) {
    const listed =
      batch.stage === config.stage &&
      ["Listed", "Reserved"].includes(batch.status) &&
      same(batch.custodian, session.address);
    return (
      <MessagePage
        {...header}
        text={
          listed
            ? t("facility.list.alreadyListed")
            : t("facility.list.notReady")
        }
        actions={
          listed &&
          config.qr && (
            <LabelButton role={role} batchId={batchId} variant="secondary" />
          )
        }
      >
        {listed && (
          <KvList
            rows={[
              {
                label: t("facility.listed.goingTo"),
                value: <ParticipantName address={batch.destination} />,
              },
            ]}
          />
        )}
      </MessagePage>
    );
  }

  const options = (targets.data && targets.data.destinations) || [];
  const destination = pendingHere
    ? pending.payload.destinationAddress
    : picked || (options[0] && options[0].address) || "";
  const serverErrors = (flow.error && flow.error.fieldErrors) || {};

  let noOptions = t("facility.list.loadingOptions");
  if (targets.error) noOptions = t("facility.list.optionsFailed");
  else if (targets.data) noOptions = t("facility.list.none");

  const form = (
    <RecordForm
      title={t("facility.list.record")}
      fields={RECORD_FIELDS[config.listing.fields]}
      flow={flow}
      kept={
        pendingHere
          ? keptValues(pending.payload, "destinationAddress")
          : undefined
      }
      // The QR code reference starts as the public page path.
      defaults={
        config.qr ? { qr_code_reference: tracePath(batchId) } : undefined
      }
      // One payload object for both prepare and save.
      onRecord={(record) =>
        flow.run({ batchId, destinationAddress: destination, ...record })
      }
      attachments={config.attachments}
      disabled={!destination}
      submit={t("facility.list.submit")}
      working={t("facility.list.working")}
      top={(values, locked) =>
        pendingHere ? (
          <Labeled
            id="destination"
            label={t(`facility.roles.${role}.destination`)}
          >
            <div>
              <ParticipantName address={destination} />
            </div>
          </Labeled>
        ) : (
          <SelectInput
            id="destinationAddress"
            label={t(`facility.roles.${role}.destination`)}
            required
            value={destination}
            onChange={setPicked}
            disabled={locked || options.length === 0}
            error={serverErrors.destinationAddress}
            hint={
              targets.data && options.length === 0
                ? t("facility.list.noneHint")
                : undefined
            }
            options={options.map((o) => ({
              value: o.address,
              label: o.name || shortAddress(o.address),
            }))}
            placeholder={options.length === 0 ? noOptions : undefined}
          />
        )
      }
    />
  );

  return (
    <Page {...header} intro={t(`facility.roles.${role}.listIntro`)}>
      <ErrorMessage error={targets.error} onRetry={targets.reload} />
      {config.qr ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              lg: "minmax(0, 1fr) 300px",
            },
            alignItems: "start",
            gap: 2,
          }}
        >
          {form}
          <Card title={t("facility.list.qrTitle")}>
            <QrPreview role={role} batchId={batchId} />
          </Card>
        </Box>
      ) : (
        form
      )}
    </Page>
  );
}
