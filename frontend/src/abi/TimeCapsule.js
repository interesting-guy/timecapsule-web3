export const TIMECAPSULE_ABI = [
  {
    "inputs": [
      { "name": "encryptedMessage", "type": "bytes" },
      { "name": "messageHash", "type": "bytes32" },
      { "name": "unlockTimestamp", "type": "uint256" },
      { "name": "label", "type": "string" }
    ],
    "name": "createCapsule",
    "outputs": [{ "name": "id", "type": "uint256" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "name": "id", "type": "uint256" }, { "name": "plaintext", "type": "string" }],
    "name": "revealCapsule",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "name": "id", "type": "uint256" }],
    "name": "getCapsuleEncrypted",
    "outputs": [{ "name": "", "type": "bytes" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "name": "id", "type": "uint256" }],
    "name": "getCapsuleMeta",
    "outputs": [
      { "name": "owner", "type": "address" },
      { "name": "messageHash", "type": "bytes32" },
      { "name": "unlockTimestamp", "type": "uint256" },
      { "name": "revealed", "type": "bool" },
      { "name": "revealedMessage", "type": "string" },
      { "name": "label", "type": "string" },
      { "name": "createdAt", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "name": "owner", "type": "address" }],
    "name": "getCapsulesByOwner",
    "outputs": [{ "name": "", "type": "uint256[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "name": "id", "type": "uint256" }],
    "name": "isUnlocked",
    "outputs": [{ "name": "", "type": "bool" }],
    "stateMutability": "view",
    "type": "function"
  },
  { "inputs": [], "name": "capsuleCount", "outputs": [{ "name": "", "type": "uint256" }], "stateMutability": "view", "type": "function" },
  { "anonymous": false, "inputs": [{ "indexed": true, "name": "id", "type": "uint256" }, { "indexed": true, "name": "owner", "type": "address" }, { "indexed": false, "name": "unlockTimestamp", "type": "uint256" }, { "indexed": false, "name": "label", "type": "string" }], "name": "CapsuleCreated", "type": "event" },
  { "anonymous": false, "inputs": [{ "indexed": true, "name": "id", "type": "uint256" }, { "indexed": true, "name": "owner", "type": "address" }, { "indexed": false, "name": "message", "type": "string" }], "name": "CapsuleRevealed", "type": "event" }
];
