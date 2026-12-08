import { QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "../components/Toast";
import { AuthProvider } from "../auth";
import { queryClient } from "../lib/queryClient";
import ColorModeProvider from "../theme/ColorModeProvider";
import { WalletProvider } from "../wallet";

export default function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ColorModeProvider>
        <ToastProvider>
          <WalletProvider>
            <AuthProvider>{children}</AuthProvider>
          </WalletProvider>
        </ToastProvider>
      </ColorModeProvider>
    </QueryClientProvider>
  );
}
