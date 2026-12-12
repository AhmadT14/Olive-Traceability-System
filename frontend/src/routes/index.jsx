import { t } from "../i18n";
import { cloneElement, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { ROLE_HOME } from "../auth/roles";
import RequireRole from "../auth/RequireRole";
import LoadBoundary from "../components/LoadBoundary";
import Landing from "../features/public/Landing";
import Trace from "../features/consumer/Trace";
import NotFound from "../features/public/NotFound";
import TraceSearch from "../features/public/TraceSearch";
import { FACILITIES } from "../features/facility/config";

// The public pages above load at once, since QR scans come from phones.
// Everything behind sign in loads when it is opened.
const Login = lazy(() => import("../features/public/Login"));
const NoRole = lazy(() => import("../features/public/NoRole"));
const AppShell = lazy(() => import("../features/shell/AppShell"));
const FindBatch = lazy(() => import("../features/batch/FindBatch"));
const BatchDetail = lazy(() => import("../features/batch/BatchDetail"));
const FarmerOverview = lazy(() => import("../features/farmer/Overview"));
const CreateBatch = lazy(() => import("../features/farmer/CreateBatch"));
const JobBoard = lazy(() => import("../features/transporter/JobBoard"));
const ReserveJob = lazy(() => import("../features/transporter/ReserveJob"));
const ReleaseJob = lazy(() => import("../features/transporter/ReleaseJob"));
const ListerRelease = lazy(
  () => import("../features/reservation/ListerRelease"),
);
const ClaimJob = lazy(() => import("../features/transporter/ClaimJob"));
const MyJobs = lazy(() => import("../features/transporter/MyJobs"));
const DeliverJob = lazy(() => import("../features/transporter/DeliverJob"));
const FacilityInbox = lazy(() => import("../features/facility/Inbox"));
const Intake = lazy(() => import("../features/facility/Intake"));
const ListForPickup = lazy(() => import("../features/facility/ListForPickup"));
const Label = lazy(() => import("../features/facility/Label"));
const Inventory = lazy(() => import("../features/facility/Inventory"));
const History = lazy(() => import("../features/history"));
const PendingPage = lazy(() => import("../features/pending/PendingPage"));
const Participants = lazy(() => import("../features/admin/Participants"));
const ParticipantDetail = lazy(
  () => import("../features/admin/ParticipantDetail"),
);
const Register = lazy(() => import("../features/admin/Register"));
const Revoke = lazy(() => import("../features/admin/Revoke"));
const Applications = lazy(() => import("../features/admin/Applications"));
const Delays = lazy(() => import("../features/admin/Delays"));
const RoleHistory = lazy(() => import("../features/admin/RoleHistory"));
const AllBatches = lazy(() => import("../features/admin/AllBatches"));
const ApplicationReview = lazy(
  () => import("../features/admin/ApplicationReview"),
);
const Settings = lazy(() => import("../features/settings/Settings"));
const AdminOverview = lazy(() => import("../features/overview/AdminOverview"));
const TransporterOverview = lazy(
  () => import("../features/overview/TransporterOverview"),
);
const FacilityOverview = lazy(
  () => import("../features/overview/FacilityOverview"),
);

const facilityRoles = Object.keys(FACILITIES);

// Read when shown, so it follows the language.
const releaseBack = (to) => ({
  to,
  get label() {
    return t("reservation.back");
  },
});

// Pages of the app shell that belong to one role: [path, element]. The
// facility pages take the role, so each role keeps its own form state.
const ROLE_PAGES = {
  admin: [
    ["/admin", <AdminOverview />],
    ["/admin/batches", <AllBatches />],
    ["/admin/delays", <Delays />],
    ["/admin/participants", <Participants />],
    ["/admin/participants/new", <Register />],
    ["/admin/participants/revoke", <Revoke />],
    ["/admin/participants/:address", <ParticipantDetail />],
    ["/admin/applications", <Applications />],
    ["/admin/applications/:id", <ApplicationReview />],
    ["/admin/role-history", <RoleHistory />],
  ],
  farmer: [
    ["/farmer", <FarmerOverview />],
    ["/farmer/batches/new", <CreateBatch />],
    ["/farmer/history", <History role="farmer" />],
    [
      "/farmer/batches/:batchId/release",
      <ListerRelease role="farmer" back={releaseBack("/farmer")} />,
    ],
  ],
  transporter: [
    ["/transporter", <TransporterOverview />],
    ["/transporter/jobs", <JobBoard />],
    ["/transporter/jobs/:batchId/reserve", <ReserveJob />],
    ["/transporter/jobs/:batchId/claim", <ClaimJob />],
    ["/transporter/active", <MyJobs />],
    ["/transporter/active/:batchId/deliver", <DeliverJob />],
    ["/transporter/active/:batchId/release", <ReleaseJob />],
    ["/transporter/history", <History role="transporter" />],
  ],
  ...Object.fromEntries(
    facilityRoles.map((role) => [
      role,
      [
        [`/${role}`, <FacilityOverview role={role} />],
        [`/${role}/inbox`, <FacilityInbox role={role} />],
        [`/${role}/history`, <History role={role} />],
        [`/${role}/batches/:batchId/intake`, <Intake role={role} />],
        ...(FACILITIES[role].listing
          ? [
              [`/${role}/batches/:batchId/list`, <ListForPickup role={role} />],
              [
                `/${role}/batches/:batchId/release`,
                <ListerRelease
                  role={role}
                  back={releaseBack(`/${role}/inbox`)}
                />,
              ],
            ]
          : [["/retailer/inventory", <Inventory />]]),
      ],
    ]),
  ),
};

// Print views, so they have no app shell around them.
const LABEL_ROLES = facilityRoles.filter((role) => FACILITIES[role].qr);

function AppHome() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!session.activeRole) return <Navigate to="/no-role" replace />;
  return <Navigate to={ROLE_HOME[session.activeRole]} replace />;
}

export default function AppRoutes() {
  return (
    <LoadBoundary>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/trace" element={<TraceSearch />} />
        <Route path="/trace/:batchId" element={<Trace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/no-role" element={<NoRole />} />
        <Route path="*" element={<NotFound />} />
        <Route path="/about" element={<Navigate to="/" replace />} />
        <Route path="/app" element={<AppHome />} />
        {LABEL_ROLES.flatMap((role) =>
          [`/${role}/batches/:batchId/label`, `/${role}/labels`].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <RequireRole role={role}>
                  <Label role={role} />
                </RequireRole>
              }
            />
          )),
        )}
        <Route
          element={
            <RequireRole>
              <AppShell />
            </RequireRole>
          }
        >
          {Object.entries(ROLE_PAGES).flatMap(([role, pages]) =>
            pages.map(([path, element]) => (
              <Route
                key={path}
                path={path}
                element={
                  // The key gives every role its own copy of a shared page.
                  // A fresh element on every render: these are made once
                  // above, and React skips an element it has seen, so a
                  // language change would not reach the page.
                  <RequireRole key={path} role={role}>
                    {cloneElement(element)}
                  </RequireRole>
                }
              />
            )),
          )}
          <Route path="/batches" element={<FindBatch />} />
          <Route path="/batches/:batchId" element={<BatchDetail />} />
          <Route path="/pending" element={<PendingPage />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </LoadBoundary>
  );
}
