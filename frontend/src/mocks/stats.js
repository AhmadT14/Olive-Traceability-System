import { ApiError } from "../api/client";
import { PARTICIPANT_ROLES } from "../auth/roles";
import { mockCaller, mockRoles } from "./auth";
import {
  completedJobsMock,
  createdBatchesMock,
  receivedBatchesMock,
  transporterJobsMock,
} from "./batches";
import { requireAdmin } from "./admin";
import { directoryMock } from "./participants";

// The totals routes (API.md), counted from the other mocks so they always
// agree with the lists.

const STAGES = ["Farm", "Mill", "Storage", "Exporter", "Importer", "Retailer"];
const round = (n) => Math.round(n * 100) / 100;
const number = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const month = (date) => new Date(date).toISOString().slice(0, 7);

// GET /me/stats/created
export async function createdStatsMock() {
  const { batches } = await createdBatchesMock();
  const months = new Map();
  for (const b of batches) {
    const key = month(b.createdAt);
    const m = months.get(key) || { month: key, batches: 0, kilograms: 0 };
    m.batches += 1;
    m.kilograms = round(m.kilograms + number(b.quantity));
    months.set(key, m);
  }
  return {
    total: batches.length,
    kilograms: round(batches.reduce((sum, b) => sum + number(b.quantity), 0)),
    byMonth: [...months.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    byStage: STAGES.map((stage) => ({
      stage,
      count: batches.filter((b) => b.stage === stage).length,
    })),
  };
}

// GET /me/stats/received
export async function receivedStatsMock() {
  const { batches } = await receivedBatchesMock();
  const groups = new Map();
  for (const b of batches) {
    const key = `${month(b.receivedAt)}|${b.detailsType}`;
    const g = groups.get(key) || {
      month: month(b.receivedAt),
      detailsType: b.detailsType,
      batches: 0,
      quantity: 0,
    };
    g.batches += 1;
    g.quantity = round(g.quantity + number(b.quantityReceived));
    groups.set(key, g);
  }
  return {
    total: batches.length,
    byMonth: [...groups.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
  };
}

// GET /me/stats/jobs. The leg is the job's stage: Farm is FARMER to MILL.
const LEGS = [
  ["Farm", "FARMER", "MILL"],
  ["Mill", "MILL", "STORAGE"],
  ["Storage", "STORAGE", "EXPORTER"],
  ["Exporter", "EXPORTER", "IMPORTER"],
  ["Importer", "IMPORTER", "RETAILER"],
];
export async function jobStatsMock() {
  if (!mockRoles(mockCaller()).includes("TRANSPORTER")) {
    throw new ApiError(403, "caller is not a transporter");
  }
  const [open, mine, completed] = await Promise.all([
    transporterJobsMock(),
    transporterJobsMock({ mine: true }),
    completedJobsMock(),
  ]);
  const count = (jobs, stage) => jobs.filter((j) => j.stage === stage).length;
  return {
    routes: LEGS.map(([stage, from, to]) => ({
      from,
      to,
      open: count(open.jobs, stage),
      active: count(mine.jobs, stage),
      completed: count(completed.jobs, stage),
    })),
  };
}

// GET /admin/stats/participants
export async function participantStatsMock() {
  requireAdmin();
  const all = directoryMock();
  return {
    total: all.length,
    withoutRole: all.filter((p) => p.roles.length === 0).length,
    byRole: PARTICIPANT_ROLES.map((role) => ({
      role,
      count: all.filter((p) => p.roles.includes(role)).length,
    })),
  };
}
