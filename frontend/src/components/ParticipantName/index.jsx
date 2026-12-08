import { t } from "../../i18n";
import { useParticipant } from "../../hooks/useParticipant";
import { isZeroAddress } from "../../utils/format";
import AddressChip from "../AddressChip";

// Facility name for a wallet address, with the address in the tooltip.
export default function ParticipantName({ address }) {
  const { data, loading } = useParticipant(address);
  if (isZeroAddress(address)) return <span>{t("app.none")}</span>;
  // No address flashes before the name arrives.
  if (loading && !data) return <span title={address}>...</span>;
  return <AddressChip address={address} name={data && data.name} />;
}
