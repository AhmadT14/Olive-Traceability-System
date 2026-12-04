import { Stack } from "@mui/material";
import PageHeader from "../PageHeader";

// A page inside the app shell: its header, then its parts with even spacing.
// The other props go to PageHeader.
export default function Page({ children, ...header }) {
  return (
    <Stack spacing={3}>
      <PageHeader {...header} />
      {children}
    </Stack>
  );
}
