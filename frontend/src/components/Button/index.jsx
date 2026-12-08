import MuiButton from "@mui/material/Button";
import { Link } from "react-router-dom";

const VARIANTS = {
  primary: { variant: "contained", color: "primary" },
  secondary: { variant: "outlined", color: "inherit" },
  danger: { variant: "contained", color: "error" },
  dangerOutline: { variant: "outlined", color: "error" },
};

// `to` makes it a link to another page that looks like a button.
export default function Button({ variant = "primary", to, ...rest }) {
  const link = to ? { component: Link, to } : { type: "button" };
  return <MuiButton {...VARIANTS[variant]} {...link} {...rest} />;
}
