/**
 * Offline compiler — uses bundled solc, targets Paris EVM for max compatibility.
 * Run: node scripts/compile.js
 */
const solc   = require("solc");
const fs     = require("fs");
const path   = require("path");

const SRC          = path.join(__dirname, "../contracts/TimeCapsule.sol");
const OUT          = path.join(__dirname, "../artifacts");
const FRONTEND_ABI = path.join(__dirname, "../../frontend/src/abi/TimeCapsule.json");

const source = fs.readFileSync(SRC, "utf8");

const input = {
  language: "Solidity",
  sources: { "TimeCapsule.sol": { content: source } },
  settings: {
    evmVersion: "paris",
    outputSelection: { "*": { "*": ["abi","evm.bytecode","evm.deployedBytecode"] } },
    optimizer: { enabled: true, runs: 200 },
  },
};

console.log(`🔨 Compiling with solc ${solc.version()} (EVM: paris)…`);
const output = JSON.parse(solc.compile(JSON.stringify(input)));

const errors = output.errors?.filter(e => e.severity === "error") ?? [];
if (errors.length) { errors.forEach(e => console.error("❌", e.formattedMessage)); process.exit(1); }

const contract = output.contracts["TimeCapsule.sol"]["TimeCapsule"];

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.dirname(FRONTEND_ABI), { recursive: true });

const artifact = {
  contractName: "TimeCapsule",
  abi:              contract.abi,
  bytecode:         "0x" + contract.evm.bytecode.object,
  deployedBytecode: "0x" + contract.evm.deployedBytecode.object,
};

fs.writeFileSync(path.join(OUT, "TimeCapsule.json"), JSON.stringify(artifact, null, 2));
fs.writeFileSync(FRONTEND_ABI, JSON.stringify(contract.abi, null, 2));

const fns = contract.abi.filter(x => x.type === "function").map(x => x.name);
console.log(`✅ Compiled! ${contract.evm.bytecode.object.length / 2} bytes`);
console.log(`   Functions : ${fns.join(", ")}`);
console.log(`   Artifact  → contracts/artifacts/TimeCapsule.json`);
console.log(`   ABI       → frontend/src/abi/TimeCapsule.json`);
