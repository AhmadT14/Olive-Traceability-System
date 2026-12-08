import { t } from "../../i18n";
import { CHAIN_ID } from "../../api";
import Button from "../../components/Button";
import Notice from "../../components/Notice";
import { useWallet } from "../../wallet/useWallet";

// MetaMask on another network, or not connected to the site any more.
export default function WalletNotices() {
  const wallet = useWallet();
  const away = wallet.hasProvider && wallet.ready && !wallet.account;
  if (!wallet.wrongChain && !away) return null;
  return (
    <>
      {wallet.wrongChain && (
        <Notice
          role="alert"
          action={
            <Button
              variant="secondary"
              size="small"
              onClick={() => wallet.switchChain()}
            >
              {t("walletNotice.switchNetwork")}
            </Button>
          }
        >
          {t("walletNotice.wrongNetwork", {
            chain: wallet.chainId,
            expected: CHAIN_ID,
          })}
        </Notice>
      )}
      {away && (
        <Notice
          role="alert"
          action={
            <Button
              variant="secondary"
              size="small"
              onClick={() => wallet.connect()}
              disabled={wallet.connecting}
            >
              {t("walletNotice.connect")}
            </Button>
          }
        >
          {t("walletNotice.notConnected")}
        </Notice>
      )}
      {wallet.error && (
        <Notice tone="danger" role="alert">
          {t(`errors.${wallet.error}`)}
        </Notice>
      )}
    </>
  );
}
