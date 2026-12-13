import { Box, InputBase, Typography } from "@mui/material";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { USE_MOCKS } from "../../../api";
import Button from "../../../components/Button";
import { FONT_MONO } from "../../../theme/fonts";
import { isBatchId, normalizeBatchId } from "../../../utils/batchId";

// No Zod schema here: this box is on the first page a phone loads, and Zod
// would be most of its code. The messages are locale keys.
const checkCode = (value) => {
  const code = normalizeBatchId(value);
  if (!code) return "search.empty";
  return isBatchId(code) || "search.format";
};

const DEMOS = ["DEMO-1", "DEMO-2", "DEMO-3", "B1"];

// Batch code box that opens the trace page. `demos` offers the mock batches
// to fill in with one click (mock mode only).
export default function BatchSearchBox({ label, short = false, demos }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { code: "" } });
  const { ref, ...code } = register("code", { validate: checkCode });
  const error = errors.code && t(errors.code.message);

  return (
    <Box
      component="form"
      noValidate
      onSubmit={handleSubmit((data) =>
        navigate(`/trace/${encodeURIComponent(normalizeBatchId(data.code))}`),
      )}
      sx={{ display: "grid", gap: 1.25, width: "100%", textAlign: "start" }}
    >
      <Typography
        component="label"
        htmlFor="batch-code"
        sx={{ fontSize: 14, fontWeight: 600 }}
      >
        {label || t("search.label")}
      </Typography>
      <Box
        sx={{
          display: "flex",
          flexDirection: short ? "row" : { xs: "column", sm: "row" },
          gap: 1,
          p: 0.75,
          border: 1,
          borderColor: error ? "error.main" : "ui.control",
          borderRadius: "14px",
          bgcolor: "background.paper",
          boxShadow: short
            ? "none"
            : "0 1px 2px rgba(34,37,28,.06), 0 8px 24px rgba(34,37,28,.06)",
          "&:focus-within": { borderColor: "primary.main" },
        }}
      >
        <InputBase
          id="batch-code"
          placeholder={t("search.placeholder")}
          autoComplete="off"
          inputRef={ref}
          inputProps={{
            dir: "ltr",
            "aria-invalid": Boolean(error),
            "aria-describedby": error ? "batch-code-error" : undefined,
          }}
          sx={{
            flex: 1,
            minWidth: 0,
            px: 1.5,
            py: 0.75,
            fontFamily: FONT_MONO,
            fontSize: short ? 16 : 18,
            fontWeight: 500,
            "& input[dir]": { textAlign: "start" },
          }}
          {...code}
        />
        <Button type="submit">
          {t(short ? "search.submitShort" : "search.submit")}
        </Button>
      </Box>
      {error && (
        <Typography
          id="batch-code-error"
          role="alert"
          sx={{ fontSize: 14, color: "error.main" }}
        >
          {error}
        </Typography>
      )}
      {USE_MOCKS && demos && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 1,
            fontSize: 14,
            color: "text.secondary",
          }}
        >
          <span>{t("home.mockHint")}</span>
          {DEMOS.map((id) => (
            <Button
              key={id}
              variant="secondary"
              size="small"
              onClick={() => setValue("code", id, { shouldValidate: true })}
              sx={{ py: 0.25, fontFamily: FONT_MONO }}
            >
              {id}
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
}
