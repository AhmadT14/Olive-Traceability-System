import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Typography } from "@mui/material";
import { useForm } from "react-hook-form";
import {
  getMyProfile,
  readableError,
  updateMyAvailability,
  updateMyProfile,
} from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { roleLabel } from "../../../auth/roles";
import CertificateField from "../../../forms/CertificateField";
import {
  buildProfile,
  profileSchema,
  profileValues,
} from "../../../forms/profileFields";
import ProfileInputs from "../../../forms/ProfileInputs";
import { useServerErrors } from "../../../forms/serverErrors";
import { useLoad } from "../../../hooks/useLoad";
import AvailabilityBadge from "../../../components/Availability";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import CardGrid from "../../../components/CardGrid";
import FileLink from "../../../components/FileLink";
import KvList from "../../../components/KvList";
import Notice from "../../../components/Notice";
import Page from "../../../components/Page";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormFooter } from "../../../components/form";
import { TEXT } from "../strings";

const P = TEXT.profile;
const A = TEXT.availability;
const L = TEXT.licence;

const asText = (value) =>
  value === null || value === undefined ? "" : String(value);

// Only the fields that differ from the stored profile are sent.
function changedFields(stored, form) {
  const { details: formDetails, ...base } = form;
  const body = {};
  for (const [name, value] of Object.entries(base)) {
    if (value !== asText(stored[name])) body[name] = value;
  }
  const details = {};
  for (const [name, value] of Object.entries(formDetails)) {
    if (value !== asText((stored.details || {})[name])) details[name] = value;
  }
  if (Object.keys(details).length) body.details = details;
  return body;
}

function Result({ result }) {
  if (!result) return null;
  return (
    <Notice
      tone={result.error ? "danger" : "success"}
      role={result.error ? "alert" : "status"}
      sx={{ mt: 2 }}
    >
      {result.error ? result.error.message : result.message}
    </Notice>
  );
}

function Account({ address, roles }) {
  return (
    <Card title={TEXT.account.title}>
      <KvList
        rows={[
          { label: TEXT.account.wallet, value: address, mono: true },
          { label: TEXT.account.roles, value: roles || TEXT.account.noRoles },
        ]}
      />
    </Card>
  );
}

function Availability({ me, onChanged }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const isTransporter = me.roles.includes("TRANSPORTER");
  const unavailable = me.profile.availability === "unavailable";

  async function toggle() {
    setSaving(true);
    setError(null);
    try {
      await updateMyAvailability(unavailable ? "available" : "unavailable");
      onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card
      title={A.title}
      action={<AvailabilityBadge value={me.profile.availability} />}
    >
      <Typography variant="body2" sx={{ mb: 2, color: "text.secondary" }}>
        {isTransporter ? A.transporter : A.facility}
      </Typography>
      <Button variant="secondary" onClick={toggle} disabled={saving}>
        {saving ? A.working : unavailable ? A.makeAvailable : A.makeUnavailable}
      </Button>
      <ErrorMessage error={error} />
    </Card>
  );
}

// Saved on its own, so a profile with missing fields does not block it.
function Licence({ me, onSaved }) {
  const current = me.profile.licenseCertificate;
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  async function save() {
    setSaving(true);
    setResult(null);
    try {
      await updateMyProfile({ licenseCertificate: picked });
      setPicked(null);
      setResult({ message: L.saved });
      onSaved();
    } catch (err) {
      setResult({ error: readableError(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title={L.title}>
      <Typography variant="body2" sx={{ mb: 1, color: "text.secondary" }}>
        {L.intro}
      </Typography>
      <KvList
        rows={[
          {
            label: L.current,
            value: current ? <FileLink file={current} /> : L.none,
          },
        ]}
      />
      <CertificateField
        id="licenseCertificate"
        label={L.label}
        value={picked}
        onChange={(file) => {
          setPicked(file);
          setResult(null);
        }}
        onBusy={setBusy}
        disabled={saving}
      />
      {picked && (
        <Button onClick={save} disabled={saving || busy} sx={{ mt: 2 }}>
          {saving ? L.saving : L.save}
        </Button>
      )}
      <Result result={result} />
    </Card>
  );
}

function ProfileForm({ me, onSaved }) {
  const [result, setResult] = useState(null);
  const roles = me.roles;
  const schema = useMemo(() => profileSchema(roles), [roles]);
  const values = useMemo(() => profileValues(me.profile), [me.profile]);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(schema, undefined, { raw: true }),
    values,
    resetOptions: { keepDirtyValues: true },
    errors: useServerErrors(
      result && result.error && result.error.fieldErrors,
    ),
  });

  // Every field is required (API.md), so a profile saved before that rule
  // must fill its missing fields before any other change is accepted.
  async function save(data) {
    const body = changedFields(me.profile, buildProfile(data, roles));
    if (!Object.keys(body).length) {
      setResult({ message: P.nothing });
      return;
    }
    setResult(null);
    try {
      await updateMyProfile(body);
      setResult({ message: P.saved });
      onSaved();
    } catch (err) {
      setResult({ error: readableError(err) });
    }
  }

  return (
    <Card title={P.title}>
      <form onSubmit={handleSubmit(save, () => setResult(null))} noValidate>
        <ProfileInputs
          control={control}
          roles={roles}
          disabled={isSubmitting}
          hints={{ name: P.nameHint, location: P.locationHint }}
          text={P}
        />
        <FormFooter note={P.note}>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? P.saving : P.save}
          </Button>
        </FormFooter>
      </form>
      <Result result={result} />
    </Card>
  );
}

// Profile and Settings for every signed in role (GET and PATCH /me/profile,
// PATCH /me/availability).
export default function Settings() {
  const { session } = useAuth();
  const me = useLoad(["me", "profile"], getMyProfile);
  const noProfile = me.error && me.error.status === 404;
  const isAdmin = session.roles.includes("admin");
  // Availability only matters for those who can be chosen or claim jobs.
  const showAvailability = me.data && me.data.roles.some((r) => r !== "FARMER");

  return (
    <Page eyebrow={TEXT.general} title={TEXT.title}>
      {me.loading && !me.data && <Loading text={TEXT.loading} />}
      {!noProfile && <ErrorMessage error={me.error} onRetry={me.reload} />}
      {noProfile && (
        <>
          <Account
            address={session.address}
            roles={session.roles.map(roleLabel).join(", ")}
          />
          <Notice tone="neutral">
            {isAdmin ? TEXT.adminNoProfile : TEXT.noProfile}
          </Notice>
        </>
      )}
      {me.data && (
        <>
          <CardGrid>
            <Account
              address={me.data.address}
              roles={me.data.roles.map(roleLabel).join(", ")}
            />
            {showAvailability && (
              <Availability me={me.data} onChanged={me.reload} />
            )}
          </CardGrid>
          <ProfileForm me={me.data} onSaved={me.reload} />
          <Licence me={me.data} onSaved={me.reload} />
        </>
      )}
    </Page>
  );
}
