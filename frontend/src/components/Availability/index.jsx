import Badge from "../Badge";

// A participant that never set its availability counts as available.
export default function Availability({ value }) {
  const off = value === "unavailable";
  return (
    <Badge tone={off ? "warning" : "success"} dot>
      {off ? "Unavailable" : "Available"}
    </Badge>
  );
}
