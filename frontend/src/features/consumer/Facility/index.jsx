import { Box } from "@mui/material";
import { placeOnly } from "../../../forms/LocationField/location";
import { useTranslation } from "react-i18next";
import { useParticipant } from "../../../hooks/useParticipant";
import { shortAddress } from "../../../utils/format";

// Facility name (and location) for a wallet. The address stays in the tooltip.
export default function Facility({ address, withLocation = false }) {
  const { t } = useTranslation();
  const { data, loading } = useParticipant(address);
  if (!address) return null;
  // "Registered participant" is only for a wallet that really has no name.
  const name =
    loading && !data
      ? "..."
      : (data && data.name) ||
        `${t("trace.unknownFacility")} ${shortAddress(address)}`;
  return (
    <span title={address}>
      <Box component="bdi" sx={{ fontWeight: 600, color: "text.primary" }}>
        {name}
      </Box>
      {withLocation && data && data.location && (
        <>
          {" · "}
          <bdi>{placeOnly(data.location)}</bdi>
        </>
      )}
    </span>
  );
}
