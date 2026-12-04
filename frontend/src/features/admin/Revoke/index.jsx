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
import { TEXT } from "../strings";

const T = TEXT.revoke;
const F = TEXT.form;
const D = TEXT.directory;
const LIST = "/admin/participants/revoke";

const COLUMNS = [
  {
    key: "name",
    label: D.columns.name,
    render: (p) => (
      <WalletName
        address={p.address}
        name={p.name || D.noName}
        to={participantPath(p.address)}
      />
    ),
  },
  {
    key: "location",
    label: D.columns.location,
    render: (p) => p.location || "",
  },
  {
    key: "roles",
    label: D.columns.roles,
    render: (p) => <RoleBadges roles={p.roles} none={D.noRoles} />,
  },
  {
    key: "revoke",
    label: "",
    hidden: "Actions",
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
            {D.revoke(roleLabel(r))}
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
    <Page eyebrow={TEXT.role} title={T.title} intro={T.intro}>
      {load.loading && !load.data && <Loading text={D.loading} />}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {load.data && (
        <Card
          title={T.pick}
          count={holders.length}
          flush
          action={
            <SearchInput
              id="revoke-search"
              label={D.search}
              value={query}
              onChange={setQuery}
            />
          }
        >
          <Table
            columns={COLUMNS}
            rows={pages.rows.map((p) => ({ ...p, id: p.address }))}
            emptyText={holders.length ? D.noMatch : T.noOne}
          />
          <Pager list={pages} />
        </Card>
      )}
      {manual ? (
        <Card title={T.manualOpen}>
          <form onSubmit={open} noValidate>
            <TextInput
              id="address"
              label={F.wallet}
              required
              mono
              hint={F.walletHint}
              error={
                tried && !isAddress(wallet.trim()) ? F.badWallet : undefined
              }
              value={wallet}
              onChange={setWallet}
              autoComplete="off"
              inputProps={{ spellCheck: false }}
            />
            <FormFooter>
              <Button type="submit">{T.next}</Button>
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
              {T.manualOpen}
            </Button>
          }
        >
          {T.manual}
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
    eyebrow: TEXT.role,
    title: T.title,
    back: { to: LIST, label: T.back },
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
    return <Loading text={F.checking} />;
  }
  if (lookup.error && !open) {
    return <ErrorMessage error={lookup.error} onRetry={lookup.reload} />;
  }
  if (!role && !open) return <MessagePage {...header} text={T.nothing} />;

  // One payload for prepare and confirm.
  function revoke() {
    onName(name);
    flow.run({ address, role, action: "revoke" });
  }

  return (
    <Page {...header} intro={T.intro}>
      <Card title={T.confirmTitle}>
        <KvList
          rows={[
            { label: D.columns.name, value: name },
            { label: F.wallet, value: address, mono: true },
            {
              label: F.currentRoles,
              value: <RoleBadges roles={roles} none={F.noRoles} />,
            },
          ]}
        />
        {roles.length > 1 && !kept && (
          <SelectInput
            id="role"
            label={F.role}
            required
            value={role}
            onChange={setPicked}
            disabled={flow.busy}
            options={roles.map((r) => ({ value: r, label: roleLabel(r) }))}
            sx={{ mt: 1, maxWidth: 360 }}
          />
        )}
        <Typography sx={{ mt: 2 }}>{T.confirm(name, roleLabel(role))}</Typography>
        {!kept && (
          <FormFooter note={F.note}>
            <Button variant="danger" onClick={revoke} disabled={flow.busy}>
              {flow.busy ? F.working : T.confirmYes}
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
        title={T.doneTitle}
        text={T.done(shown, roleLabel(role))}
        actions={
          <>
            <Button to="/admin/participants">{F.toParticipants}</Button>
            <Button
              variant="secondary"
              onClick={() => {
                flow.reset();
                setParams({});
              }}
            >
              {T.another}
            </Button>
          </>
        }
      >
        <Typography sx={{ mb: 1.5 }}>{TEXT.signOut.afterRevoke}</Typography>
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
