/**
 * Offline test runner — ganache (EIP-1193) + ethers v6
 * Run: node scripts/test.js
 */
const ganache    = require("ganache");
const { ethers } = require("ethers");
const artifact   = require("../artifacts/TimeCapsule.json");

let passed = 0, failed = 0;

async function it(label, fn) {
  try { await fn(); console.log(`  ✅  ${label}`); passed++; }
  catch (e) { console.log(`  ❌  ${label}\n       ${e.message?.slice(0,120)}`); failed++; }
}

function eq(a, b, msg) {
  if (String(a) !== String(b)) throw new Error(`${msg}: expected "${b}", got "${a}"`);
}

async function expectRevertCall(gProv, addr, from, data) {
  try {
    const res = await gProv.request({ method: "eth_call", params: [{ to: addr, from, data }, "latest"] });
    throw new Error(`No revert. Got: ${res.slice(0,20)}`);
  } catch(e) {
    if (e.message.startsWith("No revert")) throw e;
  }
}

async function main() {
  console.log("🧪  TimeCapsule — full test suite\n");

  const gProvider = ganache.provider({ logging: { quiet: true } });
  const provider  = new ethers.BrowserProvider(gProvider);
  const accounts  = await gProvider.request({ method: "eth_accounts", params: [] });
  const owner     = await provider.getSigner(accounts[0]);
  const other     = await provider.getSigner(accounts[1]);

  const tc = await (new ethers.ContractFactory(artifact.abi, artifact.bytecode, owner)).deploy();
  await tc.waitForDeployment();
  const ADDR  = await tc.getAddress();
  const iface = new ethers.Interface(artifact.abi);
  console.log(`  📦  Deployed: ${ADDR}\n`);

  const ENC = ethers.toUtf8Bytes("ENCRYPTED:test-message");

  async function chainNow() {
    const block = await gProvider.request({ method: "eth_getBlockByNumber", params: ["latest", false] });
    return parseInt(block.timestamp, 16);
  }

  await it("creates capsule and increments count", async () => {
    const now = await chainNow();
    const h = ethers.keccak256(ethers.toUtf8Bytes("msg1"));
    await (await tc.createCapsule(ENC, h, now + 3600, "First")).wait();
    eq(await tc.capsuleCount(), 1n, "count");
  });

  await it("getCapsuleMeta: correct owner + revealed=false + label", async () => {
    const [capOwner,,, revealed,, label] = await tc.getCapsuleMeta(0n);
    eq(capOwner.toLowerCase(), accounts[0].toLowerCase(), "owner");
    eq(revealed, false, "revealed");
    eq(label, "First", "label");
  });

  await it("getCapsuleEncrypted stores and returns bytes", async () => {
    const stored = await tc.getCapsuleEncrypted(0n);
    if (!stored || stored.length < 4) throw new Error("blob too small");
  });

  await it("isUnlocked returns false before unlock time", async () => {
    eq(await tc.isUnlocked(0n), false, "isUnlocked");
  });

  await it("revealCapsule reverts NotUnlocked (via eth_call)", async () => {
    const data = iface.encodeFunctionData("revealCapsule", [0n, "msg1"]);
    await expectRevertCall(gProvider, ADDR, accounts[0], data);
  });

  await it("getCapsulesByOwner tracks multiple capsules", async () => {
    const now = await chainNow();
    const h = ethers.keccak256(ethers.toUtf8Bytes("msg2"));
    await (await tc.createCapsule(ENC, h, now + 7200, "Second")).wait();
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    eq(ids.length, 2, "owner capsule count");
  });

  await it("rejects unlock time in the past (InvalidUnlockTime)", async () => {
    const now = await chainNow();
    const h   = ethers.keccak256(ethers.toUtf8Bytes("past"));
    const data = iface.encodeFunctionData("createCapsule", [ENC, h, BigInt(now - 10), "past"]);
    await expectRevertCall(gProvider, ADDR, accounts[0], data);
  });

  await it("owner reveals after unlock — message stored on-chain", async () => {
    const p = "timed secret"; const h = ethers.keccak256(ethers.toUtf8Bytes(p));
    const now = await chainNow();
    await (await tc.createCapsule(ENC, h, now + 10, "timed")).wait();
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    const id  = ids[ids.length - 1];
    await gProvider.request({ method: "evm_increaseTime", params: [15] });
    await gProvider.request({ method: "evm_mine",         params: [] });
    await (await tc.revealCapsule(id, p)).wait();
    const [,,, revealed, revealedMsg] = await tc.getCapsuleMeta(id);
    eq(revealed, true, "revealed"); eq(revealedMsg, p, "revealedMessage");
  });

  await it("isUnlocked returns true after time advance", async () => {
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    eq(await tc.isUnlocked(ids[ids.length-1]), true, "isUnlocked");
  });

  await it("reverts on wrong plaintext (HashMismatch)", async () => {
    const p = "the real message"; const h = ethers.keccak256(ethers.toUtf8Bytes(p));
    const now = await chainNow();
    await (await tc.createCapsule(ENC, h, now + 10, "hashtest")).wait();
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    const id  = ids[ids.length - 1];
    await gProvider.request({ method: "evm_increaseTime", params: [15] });
    await gProvider.request({ method: "evm_mine",         params: [] });
    const data = iface.encodeFunctionData("revealCapsule", [id, "WRONG MESSAGE"]);
    await expectRevertCall(gProvider, ADDR, accounts[0], data);
  });

  await it("non-owner cannot reveal (NotOwner)", async () => {
    const p = "owner only"; const h = ethers.keccak256(ethers.toUtf8Bytes(p));
    const now = await chainNow();
    await (await tc.createCapsule(ENC, h, now + 10, "owner-only")).wait();
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    const id  = ids[ids.length - 1];
    await gProvider.request({ method: "evm_increaseTime", params: [15] });
    await gProvider.request({ method: "evm_mine",         params: [] });
    const data = iface.encodeFunctionData("revealCapsule", [id, p]);
    await expectRevertCall(gProvider, ADDR, accounts[1], data);
  });

  await it("cannot reveal same capsule twice (AlreadyRevealed)", async () => {
    const ids = await tc.getCapsulesByOwner(accounts[0]);
    const id  = ids[2]; // "timed" capsule already revealed in test 8
    const data = iface.encodeFunctionData("revealCapsule", [id, "timed secret"]);
    await expectRevertCall(gProvider, ADDR, accounts[0], data);
  });

  console.log(`\n${"─".repeat(52)}`);
  console.log(`  ${passed} passed  |  ${failed} failed`);
  if (failed === 0) console.log("  🎉  All tests passed!\n");
  else { console.log("  ⛔  Some tests failed.\n"); process.exit(1); }
}

main().catch(e => { console.error(e); process.exit(1); });
