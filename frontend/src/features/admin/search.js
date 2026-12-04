// True when the text is part of the participant's name, location or wallet.
export function matchesParticipant(p, query) {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    [p.name, p.location, p.address].some((v) =>
      String(v || "")
        .toLowerCase()
        .includes(q),
    )
  );
}
