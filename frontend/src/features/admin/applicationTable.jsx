import Button from "../../components/Button";
import WalletName from "../../components/WalletName";
import { roleLabel } from "../../auth/roles";
import { formatDay } from "../../utils/format";
import { TEXT } from "../signup/strings";
import ApplicationStatus from "./ApplicationStatus";
import { reviewPath } from "./paths";

const T = TEXT.admin;
const C = T.columns;

// Columns of the applications, on their own page and on the overview.
export const applicationColumns = [
  {
    key: "name",
    label: C.name,
    render: (a) => <WalletName address={a.address} name={a.profile.name} />,
  },
  { key: "role", label: C.role, render: (a) => roleLabel(a.role) },
  { key: "sent", label: C.sent, render: (a) => formatDay(a.createdAt) },
  {
    key: "status",
    label: C.status,
    render: (a) => <ApplicationStatus status={a.status} />,
  },
  {
    key: "actions",
    label: "",
    hidden: "Actions",
    align: "right",
    render: (a) => (
      <Button
        size="small"
        variant={a.status === "pending" ? "primary" : "secondary"}
        to={reviewPath(a.id)}
      >
        {a.status === "pending" ? T.review : T.open}
      </Button>
    ),
  },
];
