import { t } from "../../../i18n";
import { getMyTransporterJobs } from "../../../api";
import ReleaseReservation from "../../reservation/ReleaseReservation";
import { PENDING_KINDS, RELEASE_KEY } from "../jobs";

async function findMyReservedJob(batchId) {
  const mine = await getMyTransporterJobs();
  const job = mine.jobs.find(
    (j) => j.batchId === batchId && j.status === "reserved",
  );
  return job ? job.id : null;
}

const PENDING_KIND = PENDING_KINDS.find((k) => k.key === RELEASE_KEY);
const BACK = {
  to: "/transporter/active",
  get label() {
    return t("transporter.myJobs.backToMyJobs");
  },
};

// The transporter gives back a job it reserved.
export default function ReleaseJob() {
  return (
    <ReleaseReservation
      mode="transporter"
      flowKey={RELEASE_KEY}
      pendingKind={PENDING_KIND}
      findJobId={findMyReservedJob}
      back={BACK}
      eyebrow={t("transporter.role")}
    />
  );
}
