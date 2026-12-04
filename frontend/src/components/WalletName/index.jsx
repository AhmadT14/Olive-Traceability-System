import { Box, Link as MuiLink } from "@mui/material";
import { Link } from "react-router-dom";
import { FONT_MONO } from "../../theme/fonts";
import { shortAddress } from "../../utils/format";

// A participant in an admin table: the name, linked to `to`, over the short
// wallet address.
export default function WalletName({ address, name, to }) {
  return (
    <Box component="span" title={address} sx={{ display: "block" }}>
      {to ? (
        <MuiLink component={Link} to={to} sx={{ fontWeight: 600 }}>
          {name}
        </MuiLink>
      ) : (
        <span>{name}</span>
      )}
      <Box
        component="span"
        sx={{
          display: "block",
          fontFamily: FONT_MONO,
          fontSize: 12,
          color: "ui.faintText",
        }}
      >
        {shortAddress(address)}
      </Box>
    </Box>
  );
}
