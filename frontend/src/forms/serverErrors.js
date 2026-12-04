import { useMemo } from "react";

// { field: message } from readableError as React Hook Form `errors`, so they
// show on the fields and go away when the field changes.
export function useServerErrors(fieldErrors) {
  return useMemo(
    () =>
      Object.fromEntries(
        Object.entries(fieldErrors || {}).map(([name, message]) => [
          name,
          { type: "server", message },
        ]),
      ),
    [fieldErrors],
  );
}
