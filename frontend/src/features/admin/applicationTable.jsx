import { t } from "../../i18n";
import Button from "../../components/Button";
import WalletName from "../../components/WalletName";
import { roleLabel } from "../../auth/roles";
import { formatDay } from "../../utils/format";
import ApplicationStatus from "./ApplicationStatus";
import { reviewPath } from "./paths";

// Columns of the applications, on their own page and on the overview.
export const applicationColumns = [
  {
    key: "name",
    get label() {
      return t("applications.admin.columns.name");
    },
    render: (a) => <WalletName address={a.address} name={a.profile.name} />,
  },
  {
    key: "role",
    get label() {
      return t("applications.admin.columns.role");
    },
    render: (a) => roleLabel(a.role),
  },
  {
    key: "sent",
    get label() {
      return t("applications.admin.columns.sent");
    },
    render: (a) => formatDay(a.createdAt),
  },
  {
    key: "status",
    get label() {
      return t("applications.admin.columns.status");
    },
    render: (a) => <ApplicationStatus status={a.status} />,
  },
  {
    key: "actions",
    label: "",
    get hidden() {
      return t("app.actions");
    },
    align: "right",
    render: (a) => (
      <Button
        size="small"
        variant={a.status === "pending" ? "primary" : "secondary"}
        to={reviewPath(a.id)}
      >
        {a.status === "pending"
          ? t("applications.admin.review")
          : t("applications.admin.open")}
      </Button>
    ),
  },
];
