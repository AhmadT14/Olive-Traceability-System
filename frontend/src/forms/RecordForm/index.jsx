import { t } from "../../i18n";
import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import Button from "../../components/Button";
import Card from "../../components/Card";
import TxProgress from "../../components/TxProgress";
import { FormField, FormFooter, FormGrid } from "../../components/form";
import AttachmentsField from "../AttachmentsField";
import { buildRecord, recordSchema } from "../record";
import { useServerErrors } from "../serverErrors";
import DelayFields from "./DelayFields";

const isDelay = (field) => field.name.startsWith("delay_");

function formValues(fields, source) {
  const values = { attachments: (source && source.attachments) || [] };
  for (const { name } of fields) {
    const value = source && source[name];
    values[name] = value === undefined || value === null ? "" : String(value);
  }
  return values;
}

// The card of one record form (a RECORD_FIELDS list) and its transaction.
// onRecord(record) runs the useTxFlow `flow` with the finished record.
// `defaults` are first values, which may arrive late. `kept` is the record of
// a save that waits for retry: it is shown locked, because it is what gets
// saved. `top(values)` adds fields that are not part of the record.
export default function RecordForm({
  title,
  fields,
  flow,
  onRecord,
  defaults,
  kept,
  top,
  attachments = false,
  submit,
  working,
  disabled = false,
  note = t("record.note"),
}) {
  const [uploading, setUploading] = useState(false);
  const schema = useMemo(() => recordSchema(fields), [fields]);
  const source = JSON.stringify(kept || defaults || {});
  const values = useMemo(
    () => formValues(fields, JSON.parse(source)),
    [fields, source],
  );
  const errors = useServerErrors(flow.error && flow.error.fieldErrors);
  const form = useForm({
    // `raw`: buildRecord works on the values as they were typed.
    resolver: zodResolver(schema, undefined, { raw: true }),
    values,
    resetOptions: { keepDirtyValues: !kept },
    errors,
  });
  const { control, handleSubmit } = form;
  const typed = useWatch({ control });

  const locked = flow.busy || Boolean(flow.pending);
  // Short fields first, so the tall ones do not leave holes between them.
  const plain = fields.filter((f) => !isDelay(f));
  const order = [
    ...plain.filter((f) => f.type !== "textarea"),
    ...plain.filter((f) => f.type === "textarea" && !f.wide),
  ];
  const delay = fields.filter(isDelay);

  return (
    <FormProvider {...form}>
      <Card title={title}>
        <form
          onSubmit={handleSubmit((data) => onRecord(buildRecord(fields, data)))}
          noValidate
        >
          <FormGrid>
            {top && top(typed, locked)}
            {order.map((field) => (
              <FormField
                key={field.name}
                control={control}
                field={field}
                disabled={locked}
              />
            ))}
            {delay.length > 0 && (
              // The key opens the panel when a kept record has a delay.
              <DelayFields
                key={kept ? "kept" : "new"}
                fields={delay}
                disabled={locked}
              />
            )}
            {plain
              .filter((f) => f.wide)
              .map((field) => (
                <FormField
                  key={field.name}
                  control={control}
                  field={field}
                  disabled={locked}
                />
              ))}
            {attachments && (
              <Controller
                control={control}
                name="attachments"
                render={({ field }) => (
                  <AttachmentsField
                    value={field.value}
                    onChange={field.onChange}
                    onBusy={setUploading}
                    disabled={locked}
                  />
                )}
              />
            )}
          </FormGrid>
          {!flow.pending && (
            <FormFooter note={note}>
              <Button type="submit" disabled={locked || uploading || disabled}>
                {locked ? working : submit}
              </Button>
            </FormFooter>
          )}
        </form>
        <TxProgress flow={flow} />
      </Card>
    </FormProvider>
  );
}
