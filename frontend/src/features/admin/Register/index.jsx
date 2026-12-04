import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Typography } from "@mui/material";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { confirmRoleChange, prepareRoleChange } from "../../../api";
import { PARTICIPANT_ROLES, roleLabel } from "../../../auth/roles";
import {
  buildProfile,
  profileSchema,
  profileValues,
} from "../../../forms/profileFields";
import ProfileInputs from "../../../forms/ProfileInputs";
import { useServerErrors } from "../../../forms/serverErrors";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import KvList from "../../../components/KvList";
import Page from "../../../components/Page";
import RoleBadges from "../../../components/RoleBadges";
import SuccessScreen from "../../../components/SuccessScreen";
import TxProgress from "../../../components/TxProgress";
import { Loading, ErrorMessage } from "../../../components/State";
import {
  FormFooter,
  FormGrid,
  SelectInput,
  TextInput,
} from "../../../components/form";
import { shortAddress } from "../../../utils/format";
import { REGISTER_KEY } from "../paths";
import { isAddress, useWalletLookup } from "../wallet";
import { TEXT } from "../strings";

const T = TEXT.register;
const F = TEXT.form;

// Grants a role and saves the profile: prepare, sign, then confirm with the
// same address, role and action.
function RegisterForm({ flow, firstWallet, onDone }) {
  // A confirm waiting for retry shows the kept payload: it is what gets sent.
  const kept = flow.pending ? flow.pending.payload : null;
  const [wallet, setWallet] = useState(firstWallet);
  const [picked, setPicked] = useState("");
  const [tried, setTried] = useState(false);
  const address = kept ? kept.address : wallet.trim();
  const role = kept ? kept.role : picked;
  const lookup = useWalletLookup(address);
  const known = lookup.profile;

  // Name and location start from the saved profile until the admin edits them.
  const source = JSON.stringify(
    kept
      ? kept.profile
      : { name: known && known.name, location: known && known.location },
  );
  const values = useMemo(() => profileValues(JSON.parse(source)), [source]);
  const schema = useMemo(() => profileSchema(role ? [role] : []), [role]);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(schema, undefined, { raw: true }),
    values,
    resetOptions: { keepDirtyValues: !kept },
    errors: useServerErrors(flow.error && flow.error.fieldErrors),
  });

  const server = (flow.error && flow.error.fieldErrors) || {};
  const locked = flow.busy || Boolean(kept);
  const walletError = isAddress(address) ? undefined : F.badWallet;
  let roleError;
  if (!role) roleError = F.pickRole;
  else if (!kept && lookup.roles.includes(role)) roleError = F.alreadyHas;

  async function register(data) {
    if (walletError || roleError) return;
    // One payload for prepare and confirm.
    const profile = buildProfile(data, [role]);
    onDone(profile.name);
    await flow.run({ address, role, action: "register", profile });
  }

  return (
    <form
      onSubmit={(event) => {
        setTried(true);
        return handleSubmit(register)(event);
      }}
      noValidate
    >
      <Card title={T.walletCard} sx={{ mb: 2 }}>
        <FormGrid>
          <TextInput
            id="address"
            label={F.wallet}
            required
            mono
            hint={F.walletHint}
            error={(tried && walletError) || undefined}
            value={address}
            onChange={setWallet}
            disabled={locked}
            autoComplete="off"
            inputProps={{ spellCheck: false }}
          />
          <SelectInput
            id="role"
            label={F.role}
            required
            error={(tried && roleError) || server.role}
            value={role}
            onChange={setPicked}
            disabled={locked}
            placeholder={F.choose}
            options={PARTICIPANT_ROLES.map((r) => ({
              value: r,
              label: lookup.roles.includes(r)
                ? `${roleLabel(r)} (${F.hasRole})`
                : roleLabel(r),
            }))}
          />
        </FormGrid>
        {lookup.loading && <Loading text={F.checking} />}
        <ErrorMessage error={lookup.error} onRetry={lookup.reload} />
        {lookup.ready && (
          <KvList
            rows={[
              {
                label: F.known,
                value: known && known.name ? known.name : F.unknown,
              },
              {
                label: F.currentRoles,
                value: <RoleBadges roles={lookup.roles} none={F.noRoles} />,
              },
            ]}
          />
        )}
      </Card>
      <Card title={T.profile}>
        <ProfileInputs
          control={control}
          roles={role ? [role] : []}
          disabled={locked}
          idPrefix="profile-"
          hints={{ name: T.nameHint, location: T.locationHint }}
          text={T}
        />
        <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
          {T.contactHint}
        </Typography>
        {!kept && (
          <FormFooter note={F.note}>
            <Button type="submit" disabled={locked}>
              {locked ? F.working : T.submit}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </form>
  );
}

export default function Register() {
  const [params] = useSearchParams();
  const [name, setName] = useState("");
  const [round, setRound] = useState(0);
  const flow = useTxFlow({
    key: REGISTER_KEY,
    prepare: prepareRoleChange,
    save: confirmRoleChange,
  });

  if (flow.step === "done" && flow.result) {
    const { address, role } = flow.result;
    return (
      <SuccessScreen
        title={T.doneTitle}
        text={T.done(name || shortAddress(address), roleLabel(role))}
        actions={
          <>
            <Button to="/admin/participants">{F.toParticipants}</Button>
            <Button
              variant="secondary"
              onClick={() => {
                flow.reset();
                setRound((n) => n + 1);
              }}
            >
              {T.another}
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Page eyebrow={TEXT.role} title={T.title} intro={T.intro}>
      <RegisterForm
        key={round}
        flow={flow}
        firstWallet={round === 0 ? params.get("address") || "" : ""}
        onDone={setName}
      />
    </Page>
  );
}
