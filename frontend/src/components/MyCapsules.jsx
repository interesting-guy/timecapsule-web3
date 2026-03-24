import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { TIMECAPSULE_ABI } from "../abi/TimeCapsule.js";
import { CONTRACT_ADDRESS } from "../config.js";
import { CapsuleCard } from "./CapsuleCard.jsx";

export function MyCapsules({ refreshKey }) {
  const { address } = useAccount();

  const { data: capsuleIds, isLoading: loadingIds } = useReadContract({
    address: CONTRACT_ADDRESS, abi: TIMECAPSULE_ABI,
    functionName: "getCapsulesByOwner", args: [address],
    query: { enabled: !!address, refetchInterval: 10000 },
  });

  const metaCalls = (capsuleIds || []).map(id => ({
    address: CONTRACT_ADDRESS, abi: TIMECAPSULE_ABI,
    functionName: "getCapsuleMeta", args: [id],
  }));
  const encCalls = (capsuleIds || []).map(id => ({
    address: CONTRACT_ADDRESS, abi: TIMECAPSULE_ABI,
    functionName: "getCapsuleEncrypted", args: [id],
  }));

  const { data: metaResults, isLoading: loadingMeta } = useReadContracts({
    contracts: metaCalls, query: { enabled: metaCalls.length > 0 },
  });
  const { data: encResults, isLoading: loadingEnc } = useReadContracts({
    contracts: encCalls, query: { enabled: encCalls.length > 0 },
  });

  if (!address) return null;

  if (loadingIds || loadingMeta || loadingEnc) {
    return (
      <div className="capsules-loading">
        <div className="spinner" /><span>Loading your capsules…</span>
      </div>
    );
  }

  if (!capsuleIds || capsuleIds.length === 0) {
    return (
      <div className="capsules-empty">
        <div className="empty-icon">🫙</div>
        <h3>No capsules yet</h3>
        <p>Seal your first time capsule above.</p>
      </div>
    );
  }

  const capsules = [...capsuleIds].map((id, i) => {
    const mr = metaResults?.[i];
    const er = encResults?.[i];
    if (!mr?.result) return null;
    const [owner, messageHash, unlockTimestamp, revealed, revealedMessage, label, createdAt] = mr.result;
    // Pass raw bytes directly — crypto.js handles both Uint8Array and hex strings
    return {
      id: Number(id),
      meta: { owner, messageHash, unlockTimestamp, revealed, revealedMessage, label, createdAt },
      encryptedData: er?.result ?? new Uint8Array(0),
    };
  }).filter(Boolean).reverse();

  return (
    <div className="my-capsules">
      <h2><span className="icon">🫙</span> Your Capsules <span className="capsule-count">{capsules.length}</span></h2>
      <div className="capsule-grid">
        {capsules.map(c => (
          <CapsuleCard key={c.id} id={c.id} meta={c.meta} encryptedData={c.encryptedData}
            isOwner={c.meta.owner.toLowerCase() === address.toLowerCase()} />
        ))}
      </div>
    </div>
  );
}
