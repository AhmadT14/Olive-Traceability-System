export const API_URL = import.meta.env.VITE_API_URL || "/api";
// From VITE_USE_MOCKS, set in vite.config.js.
export const USE_MOCKS = __USE_MOCKS__;
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);
