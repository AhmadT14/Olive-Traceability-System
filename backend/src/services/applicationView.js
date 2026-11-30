export function splitProfile(stored) {
  const { licenseCertificate = null, ...profile } = stored ?? {};
  return { profile, licenseCertificate };
}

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
