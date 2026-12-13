import { lazy, Suspense } from "react";
import { Box, Typography, useMediaQuery } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { getBatchChain, getBatchHistory, verifyBatch } from "../../../api";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import QuantityWarnings from "../../../components/QuantityWarnings";
import { Loading } from "../../../components/State";
import { useLoad } from "../../../hooks/useLoad";
import { useTexts } from "../../../i18n/useTexts";
import { fileChecksOf } from "../../../utils/fileChecks";
import { isZeroAddress } from "../../../utils/format";
import BatchSearchBox from "../../public/BatchSearchBox";
import { pageEdges } from "../../public/pageEdges";
import PublicHeader from "../../public/PublicHeader";
import Facility from "../Facility";
import IntegrityCard from "../IntegrityCard";
import Journey from "../Journey";
import WideJourney from "../WideJourney";
import { normalizeBatchId } from "../../../utils/batchId";
import { useTraceGate } from "./traceLimit";

// hCaptcha loads only when the check is shown.
const CaptchaCheck = lazy(() => import("./CaptchaCheck"));

const NARROW = {
  width: "100%",
  maxWidth: 680,
  mx: "auto",
  px: { xs: 2.5, sm: 4 },
};

function Summary({ batch }) {
  const { t } = useTranslation();
  const now = useTexts()("trace.now");
  const pending = batch.status === "PendingHandover";
  const address =
    pending && !isZeroAddress(batch.pendingTarget)
      ? batch.pendingTarget
      : batch.custodian;
  return (
    <section>
      <Typography variant="overline">
        {batch.stage === "Farm"
          ? t("trace.product.olives")
          : t("trace.product.oil")}
        {" · "}
        {t("trace.batch")}
      </Typography>
      <Typography
        variant="mono"
        component="h1"
        sx={{
          my: 1,
          fontSize: { xs: 28, sm: 34, md: 46 },
          lineHeight: 1.15,
          overflowWrap: "anywhere",
        }}
      >
        <bdi>{batch.batchId}</bdi>
      </Typography>
      <Typography sx={{ color: "text.secondary" }}>
        {now[batch.status] || now.Created}{" "}
        <Facility address={address} withLocation />
        {pending && t("trace.pendingSuffix")}
      </Typography>
    </section>
  );
}

function Problem({ title, text, onRetry }) {
  const { t } = useTranslation();
  return (
    <Card>
      <div role="alert">
        {title && (
          <Typography variant="display" component="h1" sx={{ mb: 1 }}>
            {title}
          </Typography>
        )}
        <Typography>{text}</Typography>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry} sx={{ mt: 2 }}>
            {t("tryAgain")}
          </Button>
        )}
      </div>
    </Card>
  );
}

// The batch itself. Phones and tablets get one column with the stages under
// each other; from 900px the stages are in a row.
function TraceView({ batchId }) {
  const { t } = useTranslation();
  const texts = useTexts();
  const chain = useLoad(["batch", batchId, "chain"], () =>
    getBatchChain(batchId),
  );
  const history = useLoad(["batch", batchId, "history"], () =>
    getBatchHistory(batchId),
  );
  const verify = useLoad(["batch", batchId, "verify"], () =>
    verifyBatch(batchId),
  );

  const integrity = new Map(
    ((verify.data && verify.data.events) || []).map((e) => [
      e.txHash.toLowerCase(),
      e.integrity.status,
    ]),
  );
  const notFound = chain.error && chain.error.status === 404;
  const batch = chain.data;
  const wide = useMediaQuery((theme) => theme.breakpoints.up("md"), {
    noSsr: true,
  });

  const journey = history.data && {
    events: history.data.events,
    integrity,
    files: fileChecksOf(verify.data),
  };
  const integrityCard = (
    <IntegrityCard
      verify={verify}
      events={history.data && history.data.events}
      integrity={integrity}
    />
  );
  const quantities = (
    <QuantityWarnings
      warnings={verify.data && verify.data.warnings}
      text={texts("quantities")}
      units={texts("units")}
    />
  );
  const journeyState = (
    <>
      {history.loading && !history.data && (
        <Loading text={t("trace.loadingStep")} />
      )}
      {history.error && !history.data && (
        <Problem text={t("trace.error")} onRetry={history.reload} />
      )}
    </>
  );
  const about = (
    <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
      {t("trace.footer")}
    </Typography>
  );
  const another = (
    <BatchSearchBox key={batchId} label={t("trace.another")} short />
  );

  return (
    <>
      <PublicHeader />
      <Box
        component="main"
        sx={{
          ...(wide && batch ? pageEdges : NARROW),
          display: "grid",
          // Without this a wide child would stretch the page on a phone.
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: wide ? 5 : 3,
          pt: wide ? 6 : 3.5,
          pb: wide ? 8 : 6,
        }}
      >
        {chain.loading && !batch && <Loading text={t("trace.loading")} />}
        {notFound && (
          <Problem
            title={t("trace.notFoundTitle")}
            text={t("trace.notFound")}
          />
        )}
        {chain.error && !notFound && (
          <Problem text={t("trace.error")} onRetry={chain.reload} />
        )}

        {batch && wide && (
          <>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                alignItems: "start",
                gap: 5,
              }}
            >
              <Summary batch={batch} />
              {integrityCard}
            </Box>
            {journeyState}
            {journey && (
              <WideJourney
                key={batchId}
                {...journey}
                aside={
                  <>
                    {quantities}
                    <Card>{another}</Card>
                    {about}
                  </>
                }
              />
            )}
          </>
        )}

        {batch && !wide && (
          <>
            <Summary batch={batch} />
            {integrityCard}
            {quantities}
            {journeyState}
            {journey && <Journey key={batchId} {...journey} />}
            {about}
          </>
        )}

        {(notFound || (batch && !wide)) && (
          <Box sx={{ pt: 3, borderTop: 1, borderColor: "ui.border" }}>
            {another}
          </Box>
        )}
      </Box>
    </>
  );
}

// Public page a QR code opens. No wallet and no login. After more than 3
// lookups within a minute it asks for a CAPTCHA before it loads the batch.
export default function Trace() {
  const { t } = useTranslation();
  const batchId = normalizeBatchId(useParams().batchId);
  const gate = useTraceGate(batchId);
  if (!gate.needed) return <TraceView batchId={batchId} />;
  return (
    <>
      <PublicHeader />
      <Box component="main" sx={{ ...NARROW, pt: 3.5, pb: 6 }}>
        <Suspense fallback={<Loading text={t("trace.captcha.loading")} />}>
          <CaptchaCheck onPass={gate.pass} />
        </Suspense>
      </Box>
    </>
  );
}
