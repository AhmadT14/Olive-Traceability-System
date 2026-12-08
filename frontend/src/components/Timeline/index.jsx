import { t } from "../../i18n";
import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import AttachmentList from "../AttachmentList";
import Badge from "../Badge";
import IntegrityBadge from "../IntegrityBadge";
import ParticipantName from "../ParticipantName";
import TxLink from "../TxLink";
import { describeRecord } from "../../forms/fields";
import { fileChecksOf } from "../../utils/fileChecks";
import { formatDate } from "../../utils/format";
import { EVENTS } from "./events";

function Details({ details, checks }) {
  const [open, setOpen] = useState(false);
  const values = details.values || {};
  const rows = describeRecord(details.type, values);
  return (
    <>
      {rows.length > 0 && (
        <Button
          size="small"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          sx={{ mt: 0.5, ml: -0.625, px: 0.625, py: 0 }}
        >
          {open ? t("timeline.hide") : t("timeline.show")}
        </Button>
      )}
      {open && (
        <Box
          component="dl"
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: "10px 16px",
            m: 0,
            mt: 1,
            p: 2,
            borderRadius: "10px",
            bgcolor: "background.default",
          }}
        >
          {rows.map((row) => (
            <div key={row.name}>
              <Box
                component="dt"
                sx={{ fontSize: 13, color: "text.secondary" }}
              >
                {row.label}
              </Box>
              <Box
                component="dd"
                sx={{ m: 0, fontSize: 14, overflowWrap: "anywhere" }}
              >
                {row.value}
              </Box>
            </div>
          ))}
        </Box>
      )}
      <AttachmentList files={values.attachments} checks={checks} />
    </>
  );
}

// Batch history (GET /batches/:id/history). `verification` is the optional
// GET /batches/:id/verify response, used for a badge on each event.
export default function Timeline({ events, verification }) {
  const filesByTx = fileChecksOf(verification);
  const integrityByTx = new Map(
    ((verification && verification.events) || []).map((e) => [
      e.txHash.toLowerCase(),
      e.integrity.status,
    ]),
  );

  return (
    <Box component="ol" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {events.map((event, i) => {
        const info = EVENTS[event.name] || { title: event.name };
        const tx = event.txHash.toLowerCase();
        const integrity = integrityByTx.get(tx);
        const last = i === events.length - 1;
        return (
          <Box
            component="li"
            key={`${event.txHash}-${event.name}`}
            sx={{
              display: "grid",
              gridTemplateColumns: "14px minmax(0, 1fr)",
              columnGap: 2,
            }}
          >
            <Box
              aria-hidden
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <Box
                sx={{
                  flexShrink: 0,
                  width: 12,
                  height: 12,
                  mt: 0.75,
                  borderRadius: "50%",
                  bgcolor: "primary.main",
                }}
              />
              {!last && (
                <Box sx={{ flex: 1, width: 2, bgcolor: "ui.control" }} />
              )}
            </Box>
            <Box sx={{ pb: last ? 0 : 2.5 }}>
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                }}
              >
                <Typography component="h3" sx={{ fontWeight: 600 }}>
                  {info.title}
                </Typography>
                {event.details ? (
                  integrity && <IntegrityBadge status={integrity} />
                ) : (
                  <Badge>{t("timeline.noDetails")}</Badge>
                )}
              </Box>
              <Typography
                component="div"
                variant="body2"
                sx={{ color: "text.secondary" }}
              >
                {info.actor && event.args[info.actor] && (
                  <>
                    {t("timeline.by")}{" "}
                    <ParticipantName address={event.args[info.actor]} />
                  </>
                )}
                {info.target && event.args[info.target] && (
                  <>
                    {` ${t("timeline.to")} `}
                    <ParticipantName address={event.args[info.target]} />
                  </>
                )}
              </Typography>
              <Typography
                component="div"
                variant="body2"
                sx={{ color: "text.secondary" }}
              >
                {event.details &&
                  `${t("timeline.saved", { date: formatDate(event.details.recordedAt) })} · `}
                {t("timeline.block", { number: event.blockNumber })} ·{" "}
                <TxLink hash={event.txHash} />
              </Typography>
              {event.details && (
                <Details details={event.details} checks={filesByTx.get(tx)} />
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
