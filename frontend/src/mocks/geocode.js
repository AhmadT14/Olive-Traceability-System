// Mock place names for api/geocode.js, so mock mode needs no map service.
const PLACES = [
  { name: "Burqin, Jenin", lat: 32.4597, lng: 35.2722 },
  { name: "Sebastia, Nablus", lat: 32.2766, lng: 35.1949 },
  { name: "Deir Istiya, Salfit", lat: 32.1291, lng: 35.1446 },
  { name: "Battir, Bethlehem", lat: 31.7269, lng: 35.1369 },
];

const distance = (a, lat, lng) => (a.lat - lat) ** 2 + (a.lng - lng) ** 2;

export async function reverseGeocodeMock(lat, lng) {
  const nearest = [...PLACES].sort(
    (a, b) => distance(a, lat, lng) - distance(b, lat, lng),
  )[0];
  return { name: nearest.name, areas: nearest.name.split(", ") };
}

export async function searchPlacesMock(text) {
  const word = String(text).trim().toLowerCase();
  return PLACES.filter((p) => p.name.toLowerCase().includes(word)).map((p) => ({
    ...p,
    areas: p.name.split(", "),
  }));
}
