import { useState } from "react";
import { useAccount, useWriteContract, useSignMessage } from "wagmi";
import { keccak256, toBytes } from "viem";
import { TIMECAPSULE_ABI } from "../abi/TimeCapsule.js";
import { CONTRACT_ADDRESS } from "../config.js";
import { deriveKey, encryptMessage, getSigningMessage } from "../crypto.js";

// Safe hex→Uint8Array that never calls .replace() (bypasses viem toBytes quirks with hex blobs)
function hexToBytes(hex) {
  const clean = (hex.startsWith("0x") ? hex.slice(2) : hex);
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++)
    arr[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return arr;
}

export function CreateCapsule({ onCreated }) {
  const { address } = useAccount();
  const [message, setMessage]       = useState("");
  const [label, setLabel]           = useState("");
  const [unlockDate, setUnlockDate] = useState("");
  const [status, setStatus]         = useState("idle");
  const [error, setError]           = useState("");
  const { writeContractAsync }      = useWriteContract();
  const { signMessageAsync }        = useSignMessage();
  const minDate = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);

  async function handleCreate() {
    if (!message.trim() || !unlockDate) return;
    try {
      setError(""); setStatus("signing");

      // 1. Sign a deterministic nonce → derive AES key
      const nonce  = `${address}-${Date.now()}`;
      const sigMsg = getSigningMessage(nonce);
      const sig    = await signMessageAsync({ message: sigMsg });

      setStatus("encrypting");

      // 2. Encrypt locally with AES-GCM 256 — result is "0xABCD..." hex
      const cryptoKey    = await deriveKey(sig);
      const encryptedHex = await encryptMessage(message, cryptoKey);

      // 3. Hash plaintext for on-chain integrity check
      const messageHash  = keccak256(toBytes(message));

      // 4. Convert encrypted hex → raw bytes for the contract (our own helper, no viem)
      const encBytes     = hexToBytes(encryptedHex);

      // 5. Parse unlock timestamp
      const unlockTs     = BigInt(Math.floor(new Date(unlockDate).getTime() / 1000));

      // 6. Persist nonce in localStorage so we can re-derive key at reveal time
      const nonces = JSON.parse(localStorage.getItem("tc_nonces") || "{}");
      nonces[`pending_${Date.now()}`] = { nonce, sigMsg, label: label || "Capsule" };
      localStorage.setItem("tc_nonces", JSON.stringify(nonces));

      setStatus("submitting");

      // 7. Send to chain
      const txHash = await writeContractAsync({
        address: CONTRACT_ADDRESS,
        abi: TIMECAPSULE_ABI,
        functionName: "createCapsule",
        args: [encBytes, messageHash, unlockTs, label || ""],
      });

      setStatus("success");
      setMessage(""); setLabel(""); setUnlockDate("");
      if (onCreated) onCreated(txHash);
    } catch (err) {
      console.error("CreateCapsule error:", err);
      setError(err.shortMessage || err.message || "Transaction failed");
      setStatus("error");
    }
  }

  const statusMsgs = {
    signing:    "🔏 Sign in your wallet to generate encryption key…",
    encrypting: "🔒 Encrypting message locally…",
    submitting: "⛓️ Sending to Base Sepolia…",
    success:    "✅ Capsule sealed on-chain!",
    error:      `❌ ${error}`,
  };
  const busy = ["signing", "encrypting", "submitting"].includes(status);

  return (
    <div className="create-capsule">
      <h2><span className="icon">🔒</span> Seal a Time Capsule</h2>

      <div className="field">
        <label>Your Secret Message</label>
        <textarea value={message} onChange={e => setMessage(e.target.value)}
          placeholder="Write something to your future self… This will be encrypted before hitting the chain."
          rows={5} disabled={busy} />
        <span className="hint">Nobody can read this — not even on-chain. Encrypted with your wallet key.</span>
      </div>

      <div className="field">
        <label>Capsule Label <span className="optional">(public, optional)</span></label>
        <input type="text" value={label} onChange={e => setLabel(e.target.value)}
          placeholder="e.g. 'Letter to 2030 me'" disabled={busy} />
      </div>

      <div className="field">
        <label>Unlock Date</label>
        <input type="datetime-local" value={unlockDate} min={minDate}
          onChange={e => setUnlockDate(e.target.value)} disabled={busy} />
        <span className="hint">Contract enforces this. Reveal is blocked on-chain until this time.</span>
      </div>

      {status !== "idle" && status !== "error" && (
        <div className="status-bar">
          <div className={`status-indicator ${status}`} />
          <span>{statusMsgs[status]}</span>
        </div>
      )}
      {status === "error" && <div className="error-bar">{statusMsgs.error}</div>}

      <button className="btn-primary" onClick={handleCreate}
        disabled={!message.trim() || !unlockDate || busy}>
        {status === "submitting" ? "Sealing…" : "🔒 Seal Capsule"}
      </button>

      <div className="fhe-note">
        <span className="fhe-badge">⚡ FHE-inspired</span>
        AES-GCM 256-bit encrypted client-side, key derived from your wallet signature via HKDF.
        On-chain: only ciphertext. Mirrors Fhenix CoFHE's owner-key privacy model.
      </div>
    </div>
  );
}
