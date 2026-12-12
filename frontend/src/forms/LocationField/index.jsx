import { lazy, Suspense, useState } from "react";
import { Box, Typography } from "@mui/material";
import { LocateFixed, MapPin } from "lucide-react";
import { useController } from "react-hook-form";
import Button from "../../components/Button";
import TextInput from "../../components/form/TextInput";
import { reverseGeocode } from "../../api/geocode";
import { t } from "../../i18n";
import { governorateOf } from "./governorates";
import { parseLocation, pointOf, roundPoint, showPoint } from "./location";

// Leaflet loads only when the map opens.
const MapDialog = lazy(() => import("./MapDialog"));

const GEO_ERRORS = { 1: "denied", 2: "unavailable", 3: "timeout" };

// A place name with "Use my location" and "Choose on the map". The name goes
// in this field (still editable). `field.coords` names the two fields that
// get the point, and `field.area` the governorate field (farm record), both
// set from the chosen place. Without `coords` only the name is kept.
export default function LocationField({
  field,
  control,
  sx,
  disabled,
  onChange,
  ...input
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  // Hooks may not be called conditionally: a missing field binds to this one
  // and is then never written.
  const [latName, lngName] = field.coords || [field.name, field.name];
  const lat = useController({ control, name: latName }).field;
  const lng = useController({ control, name: lngName }).field;
  const area = useController({ control, name: field.area || field.name }).field;
  const point = field.coords ? pointOf(lat.value, lng.value) : null;

  const apply = ({ name, point: next, areas = [] }) => {
    onChange(name || "");
    if (field.coords) {
      const p = roundPoint(next);
      lat.onChange(String(p.lat));
      lng.onChange(String(p.lng));
    }
    if (field.area) {
      const code = governorateOf({ names: [name, ...areas], point: next });
      if (code) area.onChange(code);
    }
  };

  const fill = async (next) => {
    try {
      const place = await reverseGeocode(next.lat, next.lng);
      apply({
        name: place && place.name,
        point: next,
        areas: place && place.areas,
      });
      setStatus(place ? null : { error: true, text: t("location.noName") });
    } catch {
      apply({ name: input.value, point: next });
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

  const clearPoint = () => {
    lat.onChange("");
    lng.onChange("");
  };

  const busy = Boolean(status && !status.error);
  const saved = parseLocation(input.value);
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
      {point && (
        <Typography variant="body2" sx={{ mt: 0.75, color: "text.secondary" }}>
          {t("location.point", { point: showPoint(point) })}{" "}
          {!disabled && (
            <Button
              variant="secondary"
              size="small"
              onClick={clearPoint}
              sx={{ ms: 1, py: 0, minHeight: 0 }}
            >
              {t("location.removePoint")}
            </Button>
          )}
        </Typography>
      )}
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
            start={{ name: saved.name, point: point || saved.point }}
            onClose={() => setOpen(false)}
            onDone={(place) => {
              apply(place);
              setStatus(null);
              setOpen(false);
            }}
          />
        </Suspense>
      )}
    </Box>
  );
}
