import { USE_MOCKS } from "./config";
import { reverseGeocodeMock, searchPlacesMock } from "../mocks/geocode";

// OpenStreetMap's Nominatim, not our backend. Its usage policy allows at most
// one request a second and no search while typing, so the app only asks on a
// click, a picked point or a submitted search.
const NOMINATIM = "https://nominatim.openstreetmap.org";

// Names come in English, so the batch ID still gets its three letters from
// the farm location (utils/batchId.js).
const LANGUAGE = "en";

// Rough box around Palestine: search prefers places inside it.
const VIEWBOX = "34.2,33.4,35.7,31.2";

const PLACE_KEYS = ["village", "town", "city", "hamlet", "suburb"];
const AREA_KEYS = ["municipality", "state_district", "city", "state", "region"];

// "Place, Area" from a Nominatim address, or `fallback`.
function placeName(address = {}, fallback = "") {
  const place = PLACE_KEYS.map((k) => address[k]).find(Boolean);
  const area = AREA_KEYS.map((k) => address[k]).find((v) => v && v !== place);
  const name = [place, area].filter(Boolean).join(", ");
  return name || fallback;
}

async function nominatim(path, params) {
  const query = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    "accept-language": LANGUAGE,
    ...params,
  });
  const response = await fetch(`${NOMINATIM}${path}?${query}`);
  if (!response.ok) throw new Error(`map service answered ${response.status}`);
  return response.json();
}

// The place name at a point: { name, areas }, or null when there is none
// (sea). `areas` are every name of the address, to find the governorate.
export async function reverseGeocode(lat, lng) {
  if (USE_MOCKS) return reverseGeocodeMock(lat, lng);
  const data = await nominatim("/reverse", { lat, lon: lng, zoom: "14" });
  if (!data || data.error) return null;
  const name = placeName(data.address, data.name);
  return name ? { name, areas: Object.values(data.address || {}) } : null;
}

// Places that match a typed name: [{ name, areas, lat, lng }], best first.
export async function searchPlaces(text) {
  if (USE_MOCKS) return searchPlacesMock(text);
  const data = await nominatim("/search", {
    q: text,
    limit: "5",
    viewbox: VIEWBOX,
  });
  return data.map((item) => ({
    name: placeName(item.address, item.name || item.display_name),
    areas: Object.values(item.address || {}),
    lat: Number(item.lat),
    lng: Number(item.lon),
  }));
}
