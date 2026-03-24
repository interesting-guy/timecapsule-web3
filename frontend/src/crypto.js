/**
 * FHE-inspired encryption — mirrors Fhenix CoFHE owner-key model.
 * Key derived from wallet ECDSA signature via HKDF → AES-GCM 256-bit.
 */

const PREFIX = "timecapsule-encryption-key-v1:";

export async function deriveKey(signature) {
  const sigBytes = hexStringToBytes(signature);
  const baseKey = await crypto.subtle.importKey("raw", sigBytes, { name: "HKDF" }, false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new TextEncoder().encode("timecapsule-salt-v1"),
      info: new TextEncoder().encode("aes-gcm-256"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptMessage(plaintext, cryptoKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, encoded);
  const combined = new Uint8Array(12 + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), 12);
  return "0x" + uint8ArrayToHex(combined);
}

export async function decryptMessage(encryptedInput, cryptoKey) {
  let combined;

  if (encryptedInput === null || encryptedInput === undefined) {
    throw new Error("decryptMessage: encryptedInput is null/undefined");
  }

  // Log type info for debugging
  console.log("[decrypt] type:", typeof encryptedInput, "| constructor:", encryptedInput?.constructor?.name, "| isUint8Array:", encryptedInput instanceof Uint8Array);

  if (encryptedInput instanceof Uint8Array) {
    // wagmi returns Uint8Array from getCapsuleEncrypted
    combined = encryptedInput;
  } else if (typeof encryptedInput === "string") {
    // Our own encryptMessage returns "0x..." hex string
    combined = hexStringToBytes(encryptedInput);
  } else if (encryptedInput?.buffer instanceof ArrayBuffer) {
    // Any typed array (Int8Array etc)
    combined = new Uint8Array(encryptedInput.buffer, encryptedInput.byteOffset, encryptedInput.byteLength);
  } else if (typeof encryptedInput === "object") {
    // Plain object with numeric keys (e.g. from JSON serialisation)
    combined = new Uint8Array(Object.values(encryptedInput));
  } else {
    throw new Error(`decryptMessage: unexpected input type "${typeof encryptedInput}"`);
  }

  if (combined.length < 13) {
    throw new Error(`decryptMessage: encrypted data too short (${combined.length} bytes)`);
  }

  const iv         = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const decrypted  = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, ciphertext);
  return new TextDecoder().decode(decrypted);
}

export function getSigningMessage(nonce) {
  return `${PREFIX}${nonce}`;
}

// ── Internal helpers ────────────────────────────────────────────────────────

function hexStringToBytes(hex) {
  if (typeof hex !== "string") throw new TypeError(`hexStringToBytes: expected string, got ${typeof hex}`);
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function uint8ArrayToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}
