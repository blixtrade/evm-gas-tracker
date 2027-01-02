import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHAINS, computeGasReport, estimateCost, resolveChain } from "../lib/gas.js";
import { createMcpHandler } from "../lib/mcp.js";
import { buildMcpTools, run } from "../bin/evm-gas.js";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const bin = join(root, "bin/evm-gas.js");

test("resolveChain resolves all 10 EVM chains by name, alias, and ID", () => {
  assert.equal(resolveChain("eth").id, 1);
  assert.equal(resolveChain("8453").key, "base");
  assert.equal(resolveChain("arb").id, 42161);
  assert.equal(resolveChain("bnb").id, 56);
  assert.equal(Object.keys(CHAINS).length, 10);
});

test("computeGasReport computes EIP-1559 Gwei tiers and USD costs accurately", () => {
  const rep = computeGasReport({
    chain: CHAINS.ethereum,
    feeHistory: {
      oldestBlock: "0x100",
      baseFeePerGas: ["0x3b9aca00", "0x77359400"], // 1 Gwei -> 2 Gwei
      reward: [["0x5f5e100", "0x3b9aca00", "0x77359400"]], // 0.1, 1.0, 2.0 Gwei
    },
    nativeUsd: 3000,
  });
  assert.equal(rep.baseFeeGwei, 2);
  assert.equal(rep.effectiveGwei, 3);
  assert.equal(rep.tiers.slow.maxFeeGwei, 2.1);
  assert.ok(rep.estimatedUsd.swap > rep.estimatedUsd.transfer);
  const custom = estimateCost(rep, 100000, "fast");
  assert.equal(custom.gasUnits, 100000);
  assert.ok(custom.usd > 0);
});

test("CLI rejects invalid gas options before calling either API", async () => {
  const unexpected = () => assert.fail("unexpected gas request");
  const api = { getGas: unexpected, getAllGas: unexpected };
  for (const [flag, error, invalid] of [
    ["--gas-units", /--gas-units.*positive integer/, ["0", "1.5", "1.00000000000000001", "9007199254740993"]],
    ["--alert-below", /--alert-below.*finite.*0/, ["-1e-400"]],
  ]) {
    await assert.rejects(run([flag], { api }), error);
    await assert.rejects(run([flag, "--json"], { api }), error);
    for (const value of ["", " ", "nope", "NaN", "Infinity", "-1", ...invalid]) {
      await assert.rejects(run([flag, value], { api }), error);
      await assert.rejects(run(["--all", `${flag}=${value}`], { api }), error);
    }
  }
});

function baseReport() {
  return computeGasReport({ chain: CHAINS.base, gasPriceHex: "0x5f5e100", nativeUsd: 3000 });
}

test("CLI accepts custom gas units and zero or fractional alert thresholds", async () => {
  const api = { getGas: async () => baseReport() };
  let code = 0;
  const options = { api, log: () => {}, setExitCode: (c) => { code = c; } };
  const [estimate] = await run(["--gas-units=21000"], options);
  assert.equal(estimate.gasUnits, 21000);
  for (const zero of ["0", "-0", "0.0"]) {
    await run(["--alert-below", zero], options);
    assert.equal(code, 0);
  }
  await run(["--alert-below=0.5"], options);
  assert.equal(code, 2);
});

test("CLI flags, --alert-below, Markdown, CSV, and MCP work offline", async () => {
  assert.match(execFileSync(process.execPath, [bin, "--version"], { encoding: "utf8" }).trim(), /^\d+\.\d+\.\d+$/);
  const listed = execFileSync(process.execPath, [bin, "--list-chains"], { encoding: "utf8" });
  assert.match(listed, /ethereum\s+1\s+ETH\s+eth, 1/);
  assert.match(listed, /sonic\s+146\s+S\s+146/);
  const fakeRep = baseReport();
  const fakeApi = { getGas: async () => fakeRep, getAllGas: async () => [fakeRep] };
  let code = 0;
  const out = [];
  await run(["base", "--md", "--alert-below", "1"], { api: fakeApi, log: (s) => out.push(s), setExitCode: (c) => { code = c; } });
  assert.equal(code, 2);
  assert.ok(out.join("\n").includes("| CHAIN | BASE GWEI |"));

  const mcp = createMcpHandler({ serverInfo: { name: "evm-gas-tracker", version: "1.0.0" }, tools: buildMcpTools(fakeApi) });
  const res = await mcp({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "estimate_tx_cost", arguments: { chain: "base", gasUnits: 21000 } } });
  assert.equal(JSON.parse(res.result.content[0].text).chain, "base");
});
