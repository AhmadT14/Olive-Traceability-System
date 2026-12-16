import { t } from "../../../i18n";
import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { getAdmins, prepareAdminChange } from "../../../api";
import { useAuth } from "../../../auth/useAuth";
import { useLoad } from "../../../hooks/useLoad";
import { useTxFlow } from "../../../wallet/useTxFlow";
import Badge from "../../../components/Badge";
import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Page from "../../../components/Page";
import SuccessScreen from "../../../components/SuccessScreen";
import Table from "../../../components/Table";
import TxProgress from "../../../components/TxProgress";
import WalletName from "../../../components/WalletName";
import { Loading, ErrorMessage } from "../../../components/State";
import { FormFooter, TextInput } from "../../../components/form";
import { shortAddress } from "../../../utils/format";
import { ADMINS_KEY } from "../paths";
import { isAddress } from "../wallet";

const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// API.md: no confirm route. Nothing is saved, so the save step only hands the
// payload back; useTxFlow then reloads the list from the chain.
const prepare = (payload) => prepareAdminChange(payload);
const save = async (payload) => payload;

function Done({ result, me, onBack, onSignIn }) {
  const self = same(result.address, me);
  const address = shortAddress(result.address);
  let text = t("admin.admins.removed", { address });
  if (result.action === "add") text = t("admin.admins.added", { address });
  else if (self) text = t("admin.admins.steppedDown");
  return (
    <SuccessScreen
      title={t("admin.admins.doneTitle")}
      text={text}
      actions={
        self && result.action === "remove" ? (
          <Button onClick={onSignIn}>{t("admin.admins.signIn")}</Button>
        ) : (
          <Button onClick={onBack}>{t("admin.admins.back")}</Button>
        )
      }
    />
  );
}

// GET /admin/admins with the owner's add and remove, and a non-owner's step
// down (POST /admin/admins/prepare-change). The owner is read from the list,
// so it is always the chain's answer.
export default function Admins() {
  const { session, logout } = useAuth();
  const me = session.address;
  const load = useLoad(["admin", "admins"], getAdmins);
  const flow = useTxFlow({ key: ADMINS_KEY, prepare, save });
  const [address, setAddress] = useState("");
  const [tried, setTried] = useState(false);
  // { address, action } waiting for "Yes, go on".
  const [asked, setAsked] = useState(null);

  const admins = (load.data && load.data.admins) || [];
  const owner = admins.find((a) => a.isOwner);
  const iAmOwner = Boolean(owner) && same(owner.address, me);
  const locked = flow.busy || Boolean(flow.pending);

  if (flow.step === "done" && flow.result) {
    return (
      <Done
        result={flow.result}
        me={me}
        onBack={() => {
          flow.reset();
          setAddress("");
          setTried(false);
        }}
        onSignIn={() => logout()}
      />
    );
  }

  async function change(payload) {
    setAsked(null);
    const result = await flow.run(payload);
    if (!result) load.reload();
  }

  const typed = address.trim();
  let addError = null;
  if (tried && !isAddress(typed)) addError = t("admin.admins.badAddress");
  else if (tried && admins.some((a) => same(a.address, typed)))
    addError = t("admin.admins.already");

  function add(event) {
    event.preventDefault();
    setTried(true);
    if (!isAddress(typed) || admins.some((a) => same(a.address, typed))) return;
    change({ address: typed, action: "add" });
  }

  const columns = [
    {
      key: "name",
      get label() {
        return t("admin.directory.columns.name");
      },
      render: (a) => (
        <WalletName
          address={a.address}
          name={
            same(a.address, me)
              ? t("admin.admins.you")
              : t("admin.admins.admin")
          }
        />
      ),
    },
    {
      key: "owner",
      label: "",
      render: (a) =>
        a.isOwner && <Badge tone="success">{t("admin.admins.owner")}</Badge>,
    },
    {
      key: "action",
      label: "",
      get hidden() {
        return t("app.actions");
      },
      align: "right",
      render: (a) => {
        const self = same(a.address, me);
        // The owner removes any other admin; anyone else only steps down.
        if (a.isOwner || (!iAmOwner && !self)) return null;
        return (
          <Button
            size="small"
            variant="danger"
            disabled={locked}
            onClick={() => setAsked({ address: a.address, action: "remove" })}
          >
            {self ? t("admin.admins.stepDown") : t("admin.admins.remove")}
          </Button>
        );
      },
    },
  ];

  return (
    <Page
      eyebrow={t("admin.role")}
      title={t("admin.admins.title")}
      intro={t("admin.admins.intro")}
    >
      {load.loading && !load.data && (
        <Loading text={t("admin.admins.loading")} />
      )}
      <ErrorMessage error={load.error} onRetry={load.reload} />
      {asked && (
        <Card>
          <Typography sx={{ mb: 2 }}>
            {same(asked.address, me)
              ? t("admin.admins.confirmStepDown")
              : t("admin.admins.confirmRemove", {
                  address: shortAddress(asked.address),
                })}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button variant="danger" onClick={() => change(asked)}>
              {t("admin.admins.confirmYes")}
            </Button>
            <Button variant="secondary" onClick={() => setAsked(null)}>
              {t("admin.admins.cancel")}
            </Button>
          </Box>
        </Card>
      )}
      {(flow.busy || flow.step === "error") && (
        <Card>
          <TxProgress flow={flow} />
        </Card>
      )}
      {load.data && (
        <Card title={t("admin.admins.list")} count={admins.length} flush>
          <Table
            columns={columns}
            rows={admins.map((a) => ({ ...a, id: a.address }))}
          />
        </Card>
      )}
      {iAmOwner && (
        <Card title={t("admin.admins.add")}>
          <form onSubmit={add} noValidate>
            <TextInput
              id="admin-address"
              label={t("admin.admins.address")}
              required
              mono
              value={address}
              onChange={setAddress}
              error={addError}
              disabled={locked}
            />
            <FormFooter note={t("admin.admins.note")}>
              <Button type="submit" disabled={locked}>
                {locked
                  ? t("admin.admins.working")
                  : t("admin.admins.addSubmit")}
              </Button>
            </FormFooter>
          </form>
        </Card>
      )}
    </Page>
  );
}
