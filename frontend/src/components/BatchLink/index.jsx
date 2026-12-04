import { Link as MuiLink } from "@mui/material";
import { Link } from "react-router-dom";
import { FONT_MONO } from "../../theme/fonts";

// A batch ID that opens the batch page, or `to`.
export default function BatchLink({ batchId, to, size = 14 }) {
  return (
    <MuiLink
      component={Link}
      to={to || `/batches/${encodeURIComponent(batchId)}`}
      underline="hover"
      sx={{
        fontFamily: FONT_MONO,
        fontWeight: 500,
        fontSize: size,
        whiteSpace: "nowrap",
      }}
    >
      {batchId}
    </MuiLink>
  );
}
