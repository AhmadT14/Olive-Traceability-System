import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  OutlinedInput,
  Typography,
} from "@mui/material";
import { Search } from "lucide-react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import Button from "../../components/Button";
import { reverseGeocode, searchPlaces } from "../../api/geocode";
import { t } from "../../i18n";
import { showPoint } from "./location";

const CENTER = [31.95, 35.2];
const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function ClickToPick({ onPick }) {
  useMapEvents({ click: (event) => onPick(event.latlng) });
  return null;
}

function Follow({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.setView(point, Math.max(map.getZoom(), 13));
  }, [map, point]);
  return null;
}

// The map in a dialog. Click a point or search a place; onDone gets
// { name, point, areas }. Inside a portal, so it has no <form>: Enter in the search box
// would otherwise submit the record form around it.
export default function MapDialog({ start, onClose, onDone }) {
  const [point, setPoint] = useState(start.point);
  const [name, setName] = useState(start.name);
  const [areas, setAreas] = useState([]);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const latest = useRef(0);

  const pick = async (next, known) => {
    const ask = ++latest.current;
    setPoint({ lat: next.lat, lng: next.lng });
    setProblem("");
    if (known) {
      setName(known.name);
      setAreas(known.areas || []);
      return;
    }
    setBusy(true);
    try {
      const place = await reverseGeocode(next.lat, next.lng);
      if (ask !== latest.current) return;
      setName(place ? place.name : "");
      setAreas(place ? place.areas : []);
      if (!place) setProblem(t("location.noName"));
    } catch {
      if (ask !== latest.current) return;
      setName("");
      setAreas([]);
      setProblem(t("location.noNameService"));
    } finally {
      if (ask === latest.current) setBusy(false);
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true);
    setProblem("");
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      if (found.length === 0) setProblem(t("location.noResults"));
    } catch {
      setProblem(t("location.searchFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="location-map-title"
      slotProps={{ transition: { onEntered: () => setShown(true) } }}
    >
      <DialogTitle id="location-map-title">
        {t("location.mapTitle")}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", gap: 1, mb: 1.5 }}>
          <OutlinedInput
            size="small"
            fullWidth
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                search();
              }
            }}
            placeholder={t("location.searchPlaceholder")}
            inputProps={{ "aria-label": t("location.searchLabel") }}
          />
          <Button
            variant="secondary"
            startIcon={<Search size={16} aria-hidden />}
            onClick={search}
            disabled={busy}
          >
            {t("location.search")}
          </Button>
        </Box>
        {results.length > 0 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
            {results.map((place) => (
              <Button
                key={`${place.lat},${place.lng}`}
                variant="secondary"
                size="small"
                onClick={() => {
                  setResults([]);
                  pick(place, place);
                }}
              >
                {place.name}
              </Button>
            ))}
          </Box>
        )}
        <Box
          dir="ltr"
          sx={{
            height: { xs: 300, sm: 400 },
            borderRadius: 1,
            overflow: "hidden",
            border: 1,
            borderColor: "divider",
          }}
        >
          {shown && (
            <MapContainer
              center={point || CENTER}
              zoom={point ? 13 : 8}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer url={TILES} attribution={CREDIT} />
              <ClickToPick onPick={(latlng) => pick(latlng)} />
              <Follow point={point} />
              {point && (
                <CircleMarker
                  center={point}
                  radius={9}
                  pathOptions={{ color: "#4b6b2f", fillOpacity: 0.6 }}
                />
              )}
            </MapContainer>
          )}
        </Box>
        <Typography
          role="status"
          variant="body2"
          sx={{ mt: 1.5, color: problem ? "error.main" : "text.secondary" }}
        >
          {busy
            ? t("location.looking")
            : problem ||
              (point
                ? t("location.chosen", {
                    place: [name, `(${showPoint(point)})`]
                      .filter(Boolean)
                      .join(" "),
                  })
                : t("location.clickMap"))}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t("location.cancel")}
        </Button>
        <Button
          disabled={!point || busy}
          onClick={() => onDone({ name, point, areas })}
        >
          {t("location.usePlace")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
