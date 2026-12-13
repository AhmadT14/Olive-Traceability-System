import { lazy, Suspense, useEffect, useState } from "react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { setCaptchaHandler } from "../../api/captcha";
import Button from "../Button";
import { Loading } from "../State";

// hCaptcha loads only when the check is shown.
const Check = lazy(() => import("./Check"));

// The check the backend asks for after several batch lookups, on any page.
// The refused request waits and goes on by itself once it is passed.
export default function CaptchaDialog() {
  const { t } = useTranslation();
  const [asked, setAsked] = useState(null);

  useEffect(() => {
    let count = 0;
    setCaptchaHandler(
      ({ again }) =>
        new Promise((resolve) => {
          count += 1;
          setAsked({ id: count, again, resolve });
        }),
    );
    return () => setCaptchaHandler(async () => null);
  }, []);

  if (!asked) return null;
  const finish = (token) => {
    setAsked(null);
    asked.resolve(token);
  };
  return (
    <Dialog
      open
      onClose={() => finish(null)}
      // hCaptcha opens its own window outside this one.
      disableEnforceFocus
      aria-labelledby="captcha-title"
    >
      <DialogTitle id="captcha-title">{t("captcha.title")}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2.5 }}>{t("captcha.intro")}</Typography>
        <Suspense fallback={<Loading text={t("captcha.loading")} />}>
          <Check
            key={asked.id}
            again={asked.again}
            onPass={(token) => finish(token)}
          />
        </Suspense>
      </DialogContent>
      <DialogActions>
        <Button variant="secondary" onClick={() => finish(null)}>
          {t("captcha.cancel")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
