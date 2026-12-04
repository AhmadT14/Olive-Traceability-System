import { useState } from "react";
import { readableError, submitApplication } from "../../../api";
import { PARTICIPANT_ROLES, roleLabel } from "../../../auth/roles";
import CertificateField from "../../../forms/CertificateField";
import { detailFields, validateProfile } from "../../../forms/profileFields";
import Card from "../../../components/Card";
import Field from "../../../components/Field";
import Button from "../../../components/Button";
import { TEXT } from "../strings";
import "../../../forms/form-page.css";
import "./style.css";

const A = TEXT.apply;

// Profile fields with the API names. `address` is the postal address.
const PROFILE_FIELDS = [
  { name: "name", label: A.name, hint: A.nameHint },
  { name: "location", label: A.location, hint: A.locationHint },
  { name: "contactPhone", label: A.contactPhone, type: "tel" },
  { name: "email", label: A.email, type: "email" },
  { name: "address", label: A.postal, hint: A.contactHint },
];

const trimmed = (value) => String(value ?? "").trim();

// Empty fields are left out: the API checks the format of those it gets.
function buildProfile(values, details) {
  const profile = {};
  for (const { name } of PROFILE_FIELDS) {
    if (trimmed(values[name])) profile[name] = trimmed(values[name]);
  }
  const kept = {};
  for (const { name } of details) {
    if (trimmed(values[name])) kept[name] = trimmed(values[name]);
  }
  if (Object.keys(kept).length) profile.details = kept;
  return profile;
}

function Input({ field, value, onChange }) {
  const props = {
    id: `apply-${field.name}`,
    value: value ?? "",
    onChange: (e) => onChange(field.name, e.target.value),
  };
  if (field.type === "textarea") return <textarea rows={3} {...props} />;
  return <input type={field.type || "text"} maxLength={field.max} {...props} />;
}

// A wallet with no role asks for one. `again` after a rejection or a removed
// role. Calls onSent() once the application is saved.
export default function ApplyForm({ again = false, onSent }) {
  const [role, setRole] = useState("");
  const [values, setValues] = useState({});
  const [licence, setLicence] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState(null);
  const details = role ? detailFields([role]) : [];

  function change(name, value) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  // API.md: every profile field and every details key of the role is
  // required, and the licence certificate too.
  function validate() {
    const next = validateProfile(values, details);
    if (!role) next.role = A.pickRole;
    if (!licence) next.licenseCertificate = A.needLicence;
    return next;
  }

  async function submit(event) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;
    setSending(true);
    setFailure(null);
    try {
      await submitApplication({
        role,
        profile: buildProfile(values, details),
        licenseCertificate: licence,
      });
      onSent();
    } catch (err) {
      setFailure(readableError(err));
      setSending(false);
    }
  }

  const fieldErrors = { ...((failure && failure.fieldErrors) || {}), ...errors };
  const field = (f) => (
    <Field
      key={f.name}
      label={f.label}
      name={`apply-${f.name}`}
      hint={f.hint}
      error={fieldErrors[f.name]}
    >
      <Input field={f} value={values[f.name]} onChange={change} />
    </Field>
  );

  return (
    <Card title={again ? A.againTitle : A.title}>
      <p className="form-page__hint">{A.allRequired}</p>
      <form onSubmit={submit} noValidate>
        <fieldset className="apply__group" disabled={sending}>
          <Field label={A.role} name="apply-role" error={fieldErrors.role}>
            <select
              id="apply-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">{A.choose}</option>
              {PARTICIPANT_ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </select>
          </Field>
        </fieldset>

        <fieldset className="apply__group" disabled={sending}>
          <legend>{A.profile}</legend>
          {PROFILE_FIELDS.map(field)}
        </fieldset>

        {details.length > 0 && (
          <fieldset className="apply__group" disabled={sending}>
            <legend>{A.details}</legend>
            {details.map(field)}
          </fieldset>
        )}

        <CertificateField
          id="apply-licenseCertificate"
          label={A.licence}
          value={licence}
          error={fieldErrors.licenseCertificate}
          onChange={(file) => {
            setLicence(file);
            setErrors((e) => ({ ...e, licenseCertificate: undefined }));
          }}
          onBusy={setUploading}
          disabled={sending}
        />

        {failure && (
          <p className="apply__error" role="alert">
            {failure.message}
          </p>
        )}
        <div className="form-page__links">
          <Button type="submit" disabled={sending || uploading}>
            {sending ? A.sending : A.submit}
          </Button>
        </div>
      </form>
    </Card>
  );
}
