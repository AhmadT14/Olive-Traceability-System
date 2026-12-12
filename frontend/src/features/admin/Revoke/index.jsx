import { t } from "../../../i18n";
import { placeOnly } from "../../../forms/LocationField/location";
import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import {
  confirmRoleChange,
  getAdminParticipants,
  prepareRoleChange,
} from "../../../api";
import { roleLabel } from "../../../auth/roles";
import { useLoad } from "../../../hooks/useLoad";
import { usePages } from "../../../hooks/usePages";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import KvList from "../../../components/KvList";
import MessagePage from "../../../components/MessagePage";
import Notice from "../../../components/Notice";
import Page from "../../../components/Page";
import Pager from "../../../components/Pager";
import RoleBadges from "../../../components/RoleBadges";
import SuccessScreen from "../../../components/SuccessScreen";
import Table from "../../../components/Table";
import TxProgress from "../../../components/TxProgress";
import WalletName from "../../../components/WalletName";
import { Loading, ErrorMessage } from "../../../components/State";
import {
  FormFooter,
  SearchInput,
  SelectInput,
  TextInput,
} from "../../../components/form";
import { shortAddress } from "../../../utils/format";
import { participantPath, REVOKE_KEY, revokePath } from "../paths";
import { matchesParticipant } from "../search";
import SignOutWallet from "../SignOutWallet";
import { isAddress, useWalletLookup } from "../wallet";
const LIST = "/admin/participants/revoke";

const COLUMNS = [
  {
    key: "name",
    get label() {
      return t("admin.directory.columns.name");
    },
    render: (p) => (
      <WalletName
        address={p.address}
        name={p.name || t("admin.directory.noName")}
        to={participantPath(p.address)}
      />
    ),
  },
  {
    key: "location",
    get label() {
      return t("admin.directory.columns.location");
    },
    render: (p) => placeOnly(p.location),
  },
  {
    key: "roles",
    get label() {
      return t("admin.directory.columns.roles");
    },
    render: (p) => (
      <RoleBadges roles={p.roles} none={t("admin.directory.noRoles")} />
    ),
  },
  {
    key: "revoke",
    label: "",
    get hidden() {
      return t("app.actions");
    },
    align: "right",
    render: (p) => (
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          gap: 1,
        }}
      >
        {p.roles.map((r) => (
          <Button
            key={r}
            size="small"
            variant="danger"
            to={`${revokePath(p.address)}&role=${r}`}
          >
            {t("admin.directory.revoke", { role: roleLabel(r) })}
          </Button>
        ))}
      </Box>
    ),
  },
];

// Step 1: pick a participant from the list, or enter a wallet without one.
function PickParticipant({ onAddress }) {
  const load = useLoad(["admin", "participants"], getAdminParticipants);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState(false);
  const [wallet, setWallet] = useState("");
  const [tried, setTried] = useState(false);
  const holders = ((load.data && load.data.participants) || []).filter(
    (p) => p.roles.length > 0,
  );
  const pages = usePages(
    holders.filter((p) => matchesParticipant(p, query)),
    query,
  );

  function open(event) {
    event.preventDefault();
    setTried(true);
    if (isAddress(wallet.trim())) onAddress(wallet.trim());
  }

  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("admin.revoke.title")}
      intro={t("admin.revoke.intro")}
    >
      {load.loading && !load.data && (
        <Loading text={t("admin.directory.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={t("admin.revoke.pick")}
          count={holders.length}
          flush
          action={
            <SearchInput
              id="revoke-search"
              label={t("admin.directory.search")}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={COLUMNS}
            rows={pages.rows.map((p) => ({ ...p, id: p.address }))}
            emptyText={
              holders.length
                ? t("admin.directory.noMatch")
                : t("admin.revoke.noOne")
            }
          />
          <Pager list={pages} />
        </Card>
      )}
      {manual ? (
        <Card title={t("admin.revoke.manualOpen")}>
          <form onSubmit={open} noValidate>
            <TextInput
              id="address"
              label={t("admin.form.wallet")}
              required
              mono
              hint={t("admin.form.walletHint")}
              error={
                tried && !isAddress(wallet.trim())
                  ? t("admin.form.badWallet")
                  : undefined
              }
              value={wallet}
              onChange={setWallet}
              autoComplete="off"
              inputProps={{ spellCheck: false }}
            />
            <FormFooter>
              <Button type="submit">{t("admin.revoke.next")}</Button>
            </FormFooter>
          </form>
        </Card>
      ) : (
        <Notice
          tone="neutral"
          action={
            <Button
              variant="secondary"
              size="small"
              onClick={() => setManual(true)}
            >
              {t("admin.revoke.manualOpen")}
            </Button>
          }
        >
          {t("admin.revoke.manual")}
        </Notice>
      )}
    </Page>
  );
}

// Step 2: what will happen, and the button that signs it.
function ConfirmRevoke({ flow, address, firstRole, onName }) {
  const kept = flow.pending ? flow.pending.payload : null;
  const lookup = useWalletLookup(address);
  const [picked, setPicked] = useState(firstRole);
  const header = {
    eyebrow: t("admin.role"),
    title: t("admin.revoke.title"),
    back: { to: LIST, label: t("admin.revoke.back") },
  };
  const { roles } = lookup;
  const role = kept
    ? kept.role
    : roles.includes(picked)
      ? picked
      : roles[0] || "";
  const name = (lookup.profile && lookup.profile.name) || shortAddress(address);
  const open = flow.busy || kept;

  if (lookup.loading && !lookup.ready && !open) {
    return <Loading text={t("admin.form.checking")} />;
  }
  if (lookup.error && !open) {
    return <ErrorMessage error={lookup.error} onRetry={lookup.reload} />;
  }
  if (!role && !open)
    return <MessagePage {...header} text={t("admin.revoke.nothing")} />;

  // One payload for prepare and confirm.
  function revoke() {
    onName(name);
    flow.run({ address, role, action: "revoke" });
  }

  return (
    <Page {...header} intro={t("admin.revoke.intro")}>
      <Card title={t("admin.revoke.confirmTitle")}>
        <KvList
          rows={[
            { label: t("admin.directory.columns.name"), value: name },
            { label: t("admin.form.wallet"), value: address, mono: true },
            {
              label: t("admin.form.currentRoles"),
              value: (
                <RoleBadges roles={roles} none={t("admin.form.noRoles")} />
              ),
            },
          ]}
        />
        {roles.length > 1 && !kept && (
          <SelectInput
            id="role"
            label={t("admin.form.role")}
            required
            value={role}
            onChange={setPicked}
            disabled={flow.busy}
            options={roles.map((r) => ({ value: r, label: roleLabel(r) }))}
            sx={{ mt: 1, maxWidth: 360 }}
          />
        )}
        <Typography sx={{ mt: 2 }}>
          {t("admin.revoke.confirm", { name, role: roleLabel(role) })}
        </Typography>
        {!kept && (
          <FormFooter note={t("admin.form.note")}>
            <Button variant="danger" onClick={revoke} disabled={flow.busy}>
              {flow.busy
                ? t("admin.form.working")
                : t("admin.revoke.confirmYes")}
            </Button>
          </FormFooter>
        )}
        <TxProgress flow={flow} />
      </Card>
    </Page>
  );
}

// Takes a role away. The wallet comes from ?address= (the buttons in the
// lists link here with it) and the role from ?role=.
export default function Revoke() {
  const [params, setParams] = useSearchParams();
  const [name, setName] = useState("");
  const flow = useTxFlow({
    key: REVOKE_KEY,
    prepare: prepareRoleChange,
    save: confirmRoleChange,
  });

  if (flow.step === "done" && flow.result) {
    const { address, role } = flow.result;
    const shown = name || shortAddress(address);
    return (
      <SuccessScreen
        title={t("admin.revoke.doneTitle")}
        text={t("admin.revoke.done", { name: shown, role: roleLabel(role) })}
        actions={
          <>
            <Button to="/admin/participants">
              {t("admin.form.toParticipants")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                flow.reset();
                setParams({});
              }}
            >
              {t("admin.revoke.another")}
            </Button>
          </>
        }
      >
        <Typography sx={{ mb: 1.5 }}>
          {t("admin.signOut.afterRevoke")}
        </Typography>
        <SignOutWallet address={address} name={shown} />
      </SuccessScreen>
    );
  }

  // A confirm waiting for retry comes first, whatever the address says.
  const address = flow.pending
    ? flow.pending.payload.address
    : params.get("address") || "";
  if (!isAddress(address)) {
    return <PickParticipant onAddress={(a) => setParams({ address: a })} />;
  }
  return (
    <ConfirmRevoke
      key={address}
      flow={flow}
      address={address}
      firstRole={params.get("role") || ""}
      onName={setName}
    />
  );
}
