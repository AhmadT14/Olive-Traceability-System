import { ChevronDown } from "lucide-react";

// Points up while its section is open.
export default function Chevron({ open }) {
  return (
    <ChevronDown
      size={16}
      aria-hidden
      style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : undefined }}
    />
  );
}
