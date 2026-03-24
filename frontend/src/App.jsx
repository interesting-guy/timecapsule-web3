import { useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { config } from "./wagmiConfig.js";
import { Header } from "./components/Header.jsx";
import { CreateCapsule } from "./components/CreateCapsule.jsx";
import { MyCapsules } from "./components/MyCapsules.jsx";
import "./styles.css";

const queryClient = new QueryClient();

function AppInner() {
  const { isConnected } = useAccount();
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeTab, setActiveTab]   = useState("create");

  return (
    <div className="app">
      <Header />
      <main className="app-main">
        {!isConnected ? (
          <div className="connect-prompt">
            <div className="connect-hero">
              <div className="hero-capsule">⏳</div>
              <h1>Seal Messages in Time</h1>
              <p>Write a message, set an unlock date, and seal it on-chain with FHE-inspired encryption.
                 Nobody can read it — not even by inspecting the chain — until you choose to reveal it.</p>
              <div className="hero-features">
                <div className="feature"><span>🔒</span><div><strong>End-to-end encrypted</strong><span>AES-GCM 256-bit, key from your wallet signature via HKDF</span></div></div>
                <div className="feature"><span>⛓️</span><div><strong>On-chain time lock</strong><span>Smart contract enforces unlock date on Base Sepolia</span></div></div>
                <div className="feature"><span>⚡</span><div><strong>Fhenix CoFHE pattern</strong><span>Owner-key decryption model — only you can unlock it</span></div></div>
              </div>
              <p className="connect-cta">Connect your wallet to get started →</p>
            </div>
          </div>
        ) : (
          <>
            <div className="tab-bar">
              <button className={`tab-btn ${activeTab==="create"?"active":""}`} onClick={() => setActiveTab("create")}>🔒 Create Capsule</button>
              <button className={`tab-btn ${activeTab==="my"?"active":""}`} onClick={() => setActiveTab("my")}>🫙 My Capsules</button>
            </div>
            <div className="tab-content">
              {activeTab === "create" && <CreateCapsule onCreated={() => { setRefreshKey(k=>k+1); setActiveTab("my"); }} />}
              {activeTab === "my"     && <MyCapsules refreshKey={refreshKey} />}
            </div>
          </>
        )}
      </main>
      <footer className="app-footer">
        Built on Base Sepolia · FHE-inspired encryption · Fhenix CoFHE pattern
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AppInner />
      </QueryClientProvider>
    </WagmiProvider>
  );
}
