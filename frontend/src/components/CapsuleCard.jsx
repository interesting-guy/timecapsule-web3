import { useState } from "react";
import { useWriteContract, useSignMessage } from "wagmi";
import { TIMECAPSULE_ABI } from "../abi/TimeCapsule.js";
import { CONTRACT_ADDRESS } from "../config.js";
import { deriveKey, decryptMessage, getSigningMessage } from "../crypto.js";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmt = ts => { const d = new Date(Number(ts)*1000); return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
const countdown = ts => {
  const diff = Number(ts)*1000 - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff/86400000), hours = Math.floor((diff%86400000)/3600000);
  return days > 0 ? `${days}d ${hours}h` : `${hours}h ${Math.floor((diff%3600000)/60000)}m`;
};
function bytesToHex(bytes) {
  if (!bytes || bytes.length === 0) return "0x";
  return "0x" + Array.from(bytes).map(b => b.toString(16).padStart(2,"0")).join("");
}

export function CapsuleCard({ id, meta, encryptedData, isOwner }) {
  const { owner, messageHash, unlockTimestamp, revealed, revealedMessage, label, createdAt } = meta;
  const [decrypted, setDecrypted]   = useState("");
  const [status, setStatus]         = useState("idle");
  const [error, setError]           = useState("");
  const { writeContractAsync }      = useWriteContract();
  const { signMessageAsync }        = useSignMessage();
  const unlocked = Date.now() >= Number(unlockTimestamp) * 1000;
  const cd = countdown(unlockTimestamp);

  function findNonce() {
    const nonces  = JSON.parse(localStorage.getItem("tc_nonces") || "{}");
    const created = Number(createdAt) * 1000;
    const confirmed = nonces[`confirmed_${id}`];
    if (confirmed) return confirmed;
    let best = null, bestDiff = Infinity;
    for (const [key, val] of Object.entries(nonces)) {
      const ts   = parseInt(key.replace("pending_",""));
      const diff = Math.abs(ts - created);
      if (diff < bestDiff && diff < 600000) { bestDiff = diff; best = val; }
    }
    return best;
  }

  async function handleReveal() {
    try {
      setError(""); setStatus("signing");
      const nonceData = findNonce();
      if (!nonceData) throw new Error("Encryption nonce not found. Did you create this capsule in a different browser?");
      const sig       = await signMessageAsync({ message: nonceData.sigMsg });
      const cryptoKey = await deriveKey(sig);
      const plaintext = await decryptMessage(encryptedData, cryptoKey);
      setDecrypted(plaintext); setStatus("revealing");
      await writeContractAsync({
        address: CONTRACT_ADDRESS, abi: TIMECAPSULE_ABI,
        functionName: "revealCapsule", args: [BigInt(id), plaintext],
      });
      setStatus("done");
    } catch(err) {
      setError(err.shortMessage || err.message || "Failed"); setStatus("error");
    }
  }

  const cardClass = revealed ? "capsule-card revealed" : unlocked ? "capsule-card unlocked" : "capsule-card locked";

  return (
    <div className={cardClass}>
      <div className="card-header">
        <div className="card-id">#{String(id).padStart(4,"0")}</div>
        <div className={`card-status-badge ${revealed?"badge-revealed":unlocked?"badge-unlocked":"badge-locked"}`}>
          {revealed ? "✅ Revealed" : unlocked ? "🔓 Unlocked" : "🔒 Locked"}
        </div>
      </div>
      <div className="card-label">{label || "Unnamed Capsule"}</div>
      <div className="card-meta">
        <div className="meta-row"><span className="meta-key">Created</span><span className="meta-val">{fmt(createdAt)}</span></div>
        <div className="meta-row"><span className="meta-key">Unlock</span><span className="meta-val">{fmt(unlockTimestamp)}</span></div>
        {!revealed && !unlocked && cd && (
          <div className="meta-row"><span className="meta-key">Opens in</span><span className="meta-val countdown">{cd}</span></div>
        )}
        <div className="meta-row"><span className="meta-key">Owner</span><span className="meta-val addr">{owner.slice(0,6)}…{owner.slice(-4)}</span></div>
      </div>
      {revealed && (
        <div className="revealed-message"><div className="revealed-label">📜 Message</div><p>{revealedMessage}</p></div>
      )}
      {!revealed && decrypted && status === "done" && (
        <div className="decrypted-preview"><div className="revealed-label">🔓 Decrypted locally</div><p>{decrypted}</p></div>
      )}
      {isOwner && !revealed && (
        <div className="card-actions">
          {unlocked ? (
            <button className="btn-reveal" onClick={handleReveal} disabled={status==="signing"||status==="revealing"}>
              {status==="signing" ? "🔑 Signing…" : status==="revealing" ? "⛓️ Revealing…" : "🔓 Decrypt & Reveal"}
            </button>
          ) : (
            <button className="btn-locked" disabled>🔒 Locked until {fmt(unlockTimestamp)}</button>
          )}
          {status === "error" && <div className="card-error">{error}</div>}
        </div>
      )}
      <div className="card-hash" title="Message hash on-chain">Hash: {messageHash.slice(0,10)}…</div>
    </div>
  );
}
