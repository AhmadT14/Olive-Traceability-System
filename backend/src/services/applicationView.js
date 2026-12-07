// Separates the license certificate from the rest of a stored profile.
export function splitProfile(stored) {
  const { licenseCertificate = null, ...profile } = stored ?? {};
  return { profile, licenseCertificate };
}

// Shapes a stored application row for the API.
export const toApplicationView = (row) => ({
  id: row.id,
  address: row.walletAddress,
  role: row.role,
  status: row.status,
  ...splitProfile(row.profile),
  rejectionReason: row.rejectionReason ?? null,
  reviewedBy: row.reviewedBy ?? null,
  createdAt: row.createdAt,
  reviewedAt: row.reviewedAt ?? null,
});
