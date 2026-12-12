// A map point is two numbers with at most 6 decimals (API.md). Text saved
// before the coordinate fields may end in "(lat, lng)"; parseLocation splits
// it, so the name and the point can be shown and sent apart.
const COORDS = /\s*\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)\s*$/;

export const roundPoint = (point) => ({
  lat: Number(point.lat.toFixed(6)),
  lng: Number(point.lng.toFixed(6)),
});

export const showPoint = (point) =>
  `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`;

// { name, point } from a saved text; point is null when it has none.
export function parseLocation(text) {
  const value = String(text || "");
  const match = value.match(COORDS);
  if (!match) return { name: value.trim(), point: null };
  return {
    name: value.slice(0, match.index).trim(),
    point: { lat: Number(match[1]), lng: Number(match[2]) },
  };
}

// A point from two form values, or null.
export function pointOf(lat, lng) {
  if (lat === "" || lat === null || lat === undefined) return null;
  if (lng === "" || lng === null || lng === undefined) return null;
  const point = { lat: Number(lat), lng: Number(lng) };
  return Number.isFinite(point.lat) && Number.isFinite(point.lng)
    ? point
    : null;
}

// A saved location to show: the name without "(lat, lng)" at its end.
export const placeOnly = (text) => parseLocation(text).name;
