import { t } from "../../../i18n";
import { Stack } from "@mui/material";
import { useAuth } from "../../../auth/useAuth";
import { useParticipant } from "../../../hooks/useParticipant";
import RefreshButton from "../../../components/RefreshButton";
import StatTiles from "../../../components/StatTiles";
import { Loading, ErrorMessage } from "../../../components/State";
import ChartGrid from "../ChartGrid";
import Opening from "../Opening";

function greeting(name) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const text = t(`app.greeting.${part}`);
  return name ? t("app.greeting.withName", { greeting: text, name }) : text;
}

// Shared layout of the role Overview pages: greeting, key numbers, charts,
// then the page's own tables (children). `notice` shows before the data is
// there; the rest waits for it.
export default function OverviewPage({
  title,
  load,
  action,
  notice,
  stats,
  charts,
  children,
}) {
  const { session } = useAuth();
  const me = useParticipant(session.address);
  const name =
    (me.data && me.data.name) ||
    (session.activeRole === "admin" ? t("account.admin") : "");
  return (
    <Stack spacing={3}>
      <Opening
        greeting={greeting(name)}
        title={title}
        actions={
          <>
            <RefreshButton loading={load.loading} onClick={load.reload}>
              {t("overview.refresh")}
            </RefreshButton>
            {action}
          </>
        }
      />
      {notice}
      {load.loading && !load.data && <Loading text={t("overview.loading")} />}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <>
          <StatTiles items={stats} />
          <ChartGrid charts={charts} />
          {children}
        </>
      )}
    </Stack>
  );
}
