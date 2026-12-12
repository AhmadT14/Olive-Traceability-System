import { categoryOptions } from "../categories";

// Rough centres of the governorates (the `location` codes of GET
// /categories), to pick the nearest one when the map service gives no
// governorate name.
const CENTRES = {
  jenin: [32.46, 35.3],
  tubas: [32.32, 35.37],
  tulkarm: [32.31, 35.03],
  nablus: [32.22, 35.26],
  qalqilya: [32.19, 34.97],
  salfit: [32.08, 35.18],
  ramallah_al_bireh: [31.9, 35.2],
  jericho: [31.86, 35.46],
  jerusalem: [31.78, 35.23],
  bethlehem: [31.7, 35.2],
  hebron: [31.53, 35.1],
  north_gaza: [31.55, 34.5],
  gaza: [31.5, 34.46],
  deir_al_balah: [31.42, 34.35],
  khan_yunis: [31.34, 34.3],
  rafah: [31.29, 34.25],
};

// About 40 km: further than that from every centre is outside Palestine.
const NEAR = 0.4 ** 2;

const plain = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

// The governorate code for a place: by name first (the place and the areas
// the map service gave), else the nearest centre to the point. null when
// nothing fits.
export function governorateOf({ names = [], point } = {}) {
  const codes = categoryOptions("location").map((o) => o.value);
  for (const name of names.map(plain).filter((n) => n.length >= 4)) {
    const code = codes.find((c) => plain(c) === name);
    if (code) return code;
  }
  if (!point) return null;
  let best = null;
  let bestDistance = NEAR;
  for (const code of codes) {
    const centre = CENTRES[code];
    if (!centre) continue;
    const d = (centre[0] - point.lat) ** 2 + (centre[1] - point.lng) ** 2;
    if (d < bestDistance) {
      best = code;
      bestDistance = d;
    }
  }
  return best;
}
