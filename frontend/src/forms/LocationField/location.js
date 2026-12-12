// A location is saved as text: "Place, Area (lat, lng)". The coordinates have
// 4 decimals (about 10 m). Typed text without coordinates is kept as it is.
const COORDS = /\s*\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)\s*$/;

export function formatLocation(name, point) {
  const coords = `(${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})`;
  const place = String(name || "").trim();
  return place ? `${place} ${coords}` : coords;
}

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
