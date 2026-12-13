import { QueryClient } from "@tanstack/react-query";
import { onParticipantChange } from "../api";

// A 4xx answer stays the same on a second try; a lost connection or a server
// error gets one more. Without hCaptcha a second try would only show the
// robot check again.
function retry(count, error) {
  const status = error && error.status;
  if (error && error.code === "CAPTCHA_UNAVAILABLE") return false;
  return count < 1 && !(status >= 400 && status < 500);
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry, refetchOnWindowFocus: false },
  },
});

// After a transaction everything may have changed. Destinations are left out:
// the route refuses a batch that was just listed.
export function refreshAll() {
  queryClient.invalidateQueries({
    predicate: (query) => !query.queryKey.includes("destinations"),
  });
}

onParticipantChange((address) =>
  queryClient.invalidateQueries({ queryKey: ["participant", address] }),
);
