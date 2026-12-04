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
              Switch network
            </Button>
          }
        >
          MetaMask is on the wrong network (chain {wallet.chainId}). Switch to
          chain {CHAIN_ID} before you send any transaction.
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
              Connect wallet
            </Button>
          }
        >
          MetaMask is not connected to this site. You are still signed in, but
          you need to connect it again before you send any transaction.
        </Notice>
      )}
      {wallet.error && (
        <Notice tone="danger" role="alert">
          {wallet.error}
        </Notice>
      )}
    </>
  );
}
