import { InputAdornment, OutlinedInput } from "@mui/material";
import { Search } from "lucide-react";

// The search box in a card's head. onChange gets the new text.
export default function SearchInput({ id, label, value, onChange }) {
  return (
    <OutlinedInput
      id={id}
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={label}
      inputProps={{ "aria-label": label }}
      startAdornment={
        <InputAdornment position="start">
          <Search size={16} />
        </InputAdornment>
      }
      sx={{
        width: { xs: "100%", sm: 300 },
        fontSize: 14,
        "& input": { py: "7px", pl: 0 },
      }}
    />
  );
}
