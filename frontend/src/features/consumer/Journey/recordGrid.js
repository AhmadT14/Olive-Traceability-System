// Records next to each other where there is room, else under each other.
export const recordGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
  alignItems: "start",
  gap: "16px 32px",
};
