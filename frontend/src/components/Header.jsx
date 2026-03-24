import { useAccount, useConnect, useDisconnect, useChainId, useSwitchChain } from "wagmi";
import { baseSepolia } from "wagmi/chains";

export function Header() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const onWrongNetwork = isConnected && chainId !== baseSepolia.id;

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="logo">
          <span className="logo-icon">⏳</span>
          <div className="logo-text">
            <span className="logo-title">TimeCapsule</span>
            <span className="logo-sub">Base Sepolia · FHE-encrypted</span>
          </div>
        </div>
      </div>
      <div className="header-right">
        {onWrongNetwork && (
          <button className="btn-switch-network" onClick={() => switchChain({ chainId: baseSepolia.id })}>
            ⚠️ Switch to Base Sepolia
          </button>
        )}
        {isConnected ? (
          <div className="wallet-connected">
            <div className="wallet-info">
              <div className="wallet-dot" />
              <span className="wallet-addr">{address?.slice(0,6)}…{address?.slice(-4)}</span>
              <span className="wallet-network">Base Sepolia</span>
            </div>
            <button className="btn-disconnect" onClick={() => disconnect()}>Disconnect</button>
          </div>
        ) : (
          <div className="connect-buttons">
            {connectors.slice(0, 2).map((connector) => (
              <button key={connector.id} className="btn-connect" onClick={() => connect({ connector })}>
                {connector.id === "injected" ? "🦊 MetaMask" : "📱 WalletConnect"}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
