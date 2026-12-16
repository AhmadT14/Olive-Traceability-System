import { t } from "../../../i18n";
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
import CertificateField from "../../../forms/CertificateField";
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

// Grants a role and saves the profile: prepare, sign, then confirm with the
// same address, role and action.
function RegisterForm({ flow, firstWallet, onDone }) {
  // A confirm waiting for retry shows the kept payload: it is what gets sent.
  const kept = flow.pending ? flow.pending.payload : null;
  const [wallet, setWallet] = useState(firstWallet);
  const [picked, setPicked] = useState("");
  const [tried, setTried] = useState(false);
  const [licence, setLicence] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [filesBusy, setFilesBusy] = useState(false);
  const address = kept ? kept.address : wallet.trim();
  const role = kept ? kept.role : picked;
  const lookup = useWalletLookup(address);
  const known = lookup.profile;

  // Name and location start from the saved profile until the admin edits them.
  const source = JSON.stringify(
    kept
      ? kept.profile
      : (known && {
          name: known.name,
          location: known.location,
          latitude: known.latitude,
          longitude: known.longitude,
        }) ||
          null,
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
  const walletError = isAddress(address)
    ? undefined
    : t("admin.form.badWallet");
  let roleError;
  if (!role) roleError = t("admin.form.pickRole");
  else if (!kept && lookup.roles.includes(role))
    roleError = t("admin.form.alreadyHas");

  async function register(data) {
    if (walletError || roleError) return;
    // One payload for prepare and confirm.
    // The licence certificate is optional here; when given, it goes to
    // prepare and, the same, in the confirm profile (API.md).
    // A stored map point is kept unless null is sent, so null goes only when the
    // form showed one and the admin removed it.
    const hadPoint = Boolean(known) && typeof known.latitude === "number";
    const { certificateFiles, ...built } = buildProfile(data, [role], {
      clearPoint: hadPoint,
    });
    const profile = {
      ...built,
      ...(licence && { licenseCertificate: licence }),
      ...(certificateFiles &&
        certificateFiles.length > 0 && { certificateFiles }),
    };
    onDone(profile.name);
    await flow.run({
      address,
      role,
      action: "register",
      profile,
      ...(licence && { licenseCertificate: licence }),
    });
  }

  return (
    <form
      onSubmit={(event) => {
        setTried(true);
        return handleSubmit(register)(event);
      }}
      noValidate
    >
      <Card title={t("admin.register.walletCard")} sx={{ mb: 2 }}>
        <FormGrid>
          <TextInput
            id="address"
            label={t("admin.form.wallet")}
            required
            mono
            hint={t("admin.form.walletHint")}
            error={(tried && walletError) || undefined}
            value={address}
            onChange={setWallet}
            disabled={locked}
            autoComplete="off"
            inputProps={{ spellCheck: false }}
          />
          <SelectInput
            id="role"
            label={t("admin.form.role")}
            required
            error={(tried && roleError) || server.role}
            value={role}
            onChange={setPicked}
            disabled={locked}
            placeholder={t("admin.form.choose")}
            options={PARTICIPANT_ROLES.map((r) => ({
              value: r,
              label: lookup.roles.includes(r)
                ? `${roleLabel(r)} (${t("admin.form.hasRole")})`
                : roleLabel(r),
            }))}
          />
        </FormGrid>
        {lookup.loading && <Loading text={t("admin.form.checking")} />}
        <ErrorMessage error={lookup.error} onRetry={lookup.reload} />
        {lookup.ready && (
          <KvList
            rows={[
              {
                label: t("admin.form.known"),
                value:
                  known && known.name ? known.name : t("admin.form.unknown"),
              },
              {
                label: t("admin.form.currentRoles"),
                value: (
                  <RoleBadges
                    roles={lookup.roles}
                    none={t("admin.form.noRoles")}
                  />
                ),
              },
            ]}
          />
        )}
      </Card>
      <Card title={t("admin.register.profile")}>
        <ProfileInputs
          control={control}
          roles={role ? [role] : []}
          disabled={locked}
          idPrefix="profile-"
          text={t("admin.register", { returnObjects: true })}
          onBusy={setFilesBusy}
        />
        <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
          {t("admin.register.contactHint")}
        </Typography>
        <CertificateField
          id="licenseCertificate"
          label={t("admin.register.licence")}
          value={licence}
          error={server.licenseCertificate}
          onChange={setLicence}
          onBusy={setUploading}
          disabled={locked}
        />
        {!kept && (
          <FormFooter note={t("admin.form.note")}>
            <Button type="submit" disabled={locked || uploading || filesBusy}>
              {locked ? t("admin.form.working") : t("admin.register.submit")}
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
        title={t("admin.register.doneTitle")}
        text={t("admin.register.done", {
          name: name || shortAddress(address),
          role: roleLabel(role),
        })}
        actions={
          <>
            <Button to="/admin/participants">
              {t("admin.form.toParticipants")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                flow.reset();
                setRound((n) => n + 1);
              }}
            >
              {t("admin.register.another")}
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("admin.register.title")}
      intro={t("admin.register.intro")}
    >
      <RegisterForm
        key={round}
        flow={flow}
        firstWallet={round === 0 ? params.get("address") || "" : ""}
        onDone={setName}
      />
    </Page>
  );
}
