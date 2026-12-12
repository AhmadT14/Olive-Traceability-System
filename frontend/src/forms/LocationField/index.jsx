import { lazy, Suspense, useState } from "react";
import { Box, Typography } from "@mui/material";
import { LocateFixed, MapPin } from "lucide-react";
import Button from "../../components/Button";
import TextInput from "../../components/form/TextInput";
import { reverseGeocode } from "../../api/geocode";
import { t } from "../../i18n";
import { formatLocation, parseLocation } from "./location";

// Leaflet loads only when the map opens.
const MapDialog = lazy(() => import("./MapDialog"));

const GEO_ERRORS = { 1: "denied", 2: "unavailable", 3: "timeout" };

// A location text field with "Use my location" and "Choose on the map". Both
// fill the text with the place name and the coordinates; the text stays
// editable.
export default function LocationField({ sx, disabled, onChange, ...input }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);

  const fill = async (point) => {
    try {
      const place = await reverseGeocode(point.lat, point.lng);
      onChange(formatLocation(place && place.name, point));
      setStatus(place ? null : { error: true, text: t("location.noName") });
    } catch {
      onChange(formatLocation("", point));
      setStatus({ error: true, text: t("location.noNameService") });
    }
  };

  const useMine = () => {
    if (!navigator.geolocation) {
      setStatus({ error: true, text: t("location.unsupported") });
      return;
    }
    setStatus({ text: t("location.finding") });
    navigator.geolocation.getCurrentPosition(
      (position) =>
        fill({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      (problem) =>
        setStatus({
          error: true,
          text: t(`location.${GEO_ERRORS[problem.code] || "unavailable"}`),
        }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  const busy = Boolean(status && !status.error);
  return (
    <Box sx={{ minWidth: 0, ...sx }}>
      <TextInput {...input} disabled={disabled} onChange={onChange} />
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
        <Button
          variant="secondary"
          size="small"
          startIcon={<LocateFixed size={16} aria-hidden />}
          onClick={useMine}
          disabled={disabled || busy}
        >
          {t("location.useMine")}
        </Button>
        <Button
          variant="secondary"
          size="small"
          startIcon={<MapPin size={16} aria-hidden />}
          onClick={() => setOpen(true)}
          disabled={disabled || busy}
        >
          {t("location.onMap")}
        </Button>
      </Box>
      <Typography
        role="status"
        variant="body2"
        sx={{
          mt: status ? 0.75 : 0,
          color: status && status.error ? "error.main" : "text.secondary",
        }}
      >
        {status ? status.text : ""}
      </Typography>
      {open && (
        <Suspense fallback={null}>
          <MapDialog
            start={parseLocation(input.value)}
            onClose={() => setOpen(false)}
            onDone={(text) => {
              onChange(text);
              setStatus(null);
              setOpen(false);
            }}
          />
        </Suspense>
      )}
    </Box>
  );
}
