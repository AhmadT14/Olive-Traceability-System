import { t } from "../../i18n";
import { useState } from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import { Check, Copy } from "lucide-react";
import { FONT_MONO } from "../../theme/fonts";
import { shortAddress } from "../../utils/format";

// Shows a name (or a short address when there is no name). The full value is
// in the tooltip and the copy button copies it.
export default function AddressChip({
  address,
  name,
  copyText = t("copy"),
  copiedText = t("copied"),
}) {
  const [copied, setCopied] = useState(false);
  if (!address) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.25,
        maxWidth: "100%",
        verticalAlign: "bottom",
      }}
    >
      <Box
        component="bdi"
        title={address}
        sx={{
          minWidth: 0,
          overflowWrap: "anywhere",
          ...(!name && {
            fontFamily: FONT_MONO,
            fontSize: "0.9em",
            whiteSpace: "nowrap",
          }),
        }}
      >
        {name || shortAddress(address)}
      </Box>
      <Tooltip title={copied ? copiedText : copyText}>
        <IconButton
          size="small"
          onClick={copy}
          aria-label={`${copied ? copiedText : copyText} ${address}`}
          sx={{ width: 24, height: 24, color: "ui.faintText" }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </IconButton>
      </Tooltip>
    </Box>
  );
}
