import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { readableError, submitApplication } from "../../../api";
import { PARTICIPANT_ROLES } from "../../../auth/roles";
import CertificateField from "../../../forms/CertificateField";
import {
  buildProfile,
  profileSchema,
  profileValues,
} from "../../../forms/profileFields";
import ProfileInputs from "../../../forms/ProfileInputs";
import { useServerErrors } from "../../../forms/serverErrors";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Notice from "../../../components/Notice";
import { FormFooter, FormGrid, SelectInput } from "../../../components/form";
import { useErrorText, useTexts } from "../../../i18n/useTexts";

const EMPTY = profileValues(null);

// A wallet with no role asks for one. `again` after a rejection or a removed
// role. Calls onSent() once the application is saved.
export default function ApplyForm({ again = false, onSent }) {
  const { t } = useTranslation();
  const texts = useTexts();
  const errorText = useErrorText();
  const [role, setRole] = useState("");
  const [licence, setLicence] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState(null);
  const roles = role ? [role] : [];
  // The messages are in the schema, so it follows the language too.
  const messages = texts("validation");
  const schema = useMemo(
    () => profileSchema(role ? [role] : [], messages),
    [role, messages],
  );
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(schema, undefined, { raw: true }),
    defaultValues: EMPTY,
    errors: useServerErrors(failure && failure.fieldErrors),
  });
  const server = (failure && failure.fieldErrors) || {};

  async function send(data) {
    if (!role || !licence) return;
    setFailure(null);
    try {
      await submitApplication({
        role,
        profile: buildProfile(data, [role]),
        licenseCertificate: licence,
      });
      onSent();
    } catch (err) {
      setFailure(readableError(err));
    }
  }

  return (
    <Card title={again ? t("apply.againTitle") : t("apply.title")}>
      <form
        onSubmit={(event) => {
          setTried(true);
          return handleSubmit(send)(event);
        }}
        noValidate
      >
        <FormGrid>
          <SelectInput
            id="apply-role"
            label={t("apply.role")}
            required
            error={(tried && !role && t("apply.pickRole")) || server.role}
            value={role}
            onChange={setRole}
            disabled={isSubmitting}
            placeholder={t("apply.choose")}
            options={PARTICIPANT_ROLES.map((r) => ({
              value: r,
              label: t(`roles.${r}`),
            }))}
            sx={{ mb: 2 }}
          />
        </FormGrid>
        <ProfileInputs
          control={control}
          roles={roles}
          disabled={isSubmitting}
          idPrefix="apply-"
          labels={texts("profileFields")}
          hints={{
            name: t("apply.nameHint"),
            location: t("apply.locationHint"),
            certificationDetails: t("apply.certificationsHint"),
          }}
          text={{ details: t("apply.details") }}
        />
        <CertificateField
          id="apply-licenseCertificate"
          label={t("apply.licence")}
          required
          value={licence}
          error={
            (tried && !licence && t("apply.needLicence")) ||
            server.licenseCertificate
          }
          onChange={setLicence}
          onBusy={setUploading}
          disabled={isSubmitting}
          text={texts("certificate")}
          errorText={errorText}
        />
        {failure && (
          <Notice tone="danger" role="alert" sx={{ mt: 2 }}>
            {errorText(failure.message)}
          </Notice>
        )}
        <FormFooter note={t("apply.note")}>
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting ? t("apply.sending") : t("apply.submit")}
          </Button>
        </FormFooter>
      </form>
    </Card>
  );
}
