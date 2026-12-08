import { Box } from "@mui/material";
import { roleLabel } from "../../auth/roles";
import Badge from "../Badge";

// A participant's registry roles, or `none`.
export default function RoleBadges({ roles, none }) {
  return (
    <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
      {roles.length ? (
        roles.map((r) => (
          <Badge key={r} tone="success">
            {roleLabel(r)}
          </Badge>
        ))
      ) : (
        <Badge>{none}</Badge>
      )}
    </Box>
  );
}
