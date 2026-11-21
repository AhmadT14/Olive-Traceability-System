import { getMyTransporterJobs } from "../../../api";
import ReleaseReservation from "../../reservation/ReleaseReservation";
import { PENDING_KINDS, RELEASE_KEY } from "../jobs";
import { TEXT } from "../strings";

async function findMyReservedJob(batchId) {
  const mine = await getMyTransporterJobs();
  const job = mine.jobs.find(
    (j) => j.batchId === batchId && j.status === "reserved",
  );
  return { jobId: job ? job.id : null, available: true };
}

const PENDING_KIND = PENDING_KINDS.find((k) => k.key === RELEASE_KEY);
const BACK = { to: "/transporter/active", text: TEXT.myJobs.backToMyJobs };

// The transporter gives back a job it reserved.
export default function ReleaseJob() {
  return (
    <ReleaseReservation
      mode="transporter"
      flowKey={RELEASE_KEY}
      pendingKind={PENDING_KIND}
      findJobId={findMyReservedJob}
      back={BACK}
    />
  );
}
