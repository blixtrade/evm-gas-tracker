#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CHAINS, estimateCost, getAllGas, getGas } from "../lib/gas.js";
import { startMcpServer } from "../lib/mcp.js";

const HELP = `evm-gas-tracker: zero-dependency EIP-1559 gas & USD tx cost tracker + MCP server (10 EVM chains)

Usage:
  evm-gas [chain] [options]
  evm-gas --all [--md|--csv|--json]
  evm-gas --mcp

Options:
  --all                 Compare all 10 EVM chains side-by-side (sorted cheapest swap first)
  --gas-units <n>       Estimate a custom gas limit (positive integer, default shows 21k / 65k / 185k / 150k)
  --alert-below <gwei>  Exit code 2 if effective Gwei <= threshold (finite number >= 0)
  --rpc <url>           Custom RPC URL override
  --json / --csv / --md Output format
  --mcp                 Start zero-key MCP stdio server for Claude Desktop / Cursor
  --list-chains         List all supported EVM chains, IDs, native tokens, and aliases (offline)
  --version, -v         Show version
  --help, -h            Show help

Chains: ethereum (eth), base, arbitrum (arb), optimism (op), polygon (pol), bsc (bnb), avalanche (avax), linea, blast, sonic
`;

function parseArgs(argv) {
  const out = { _: [] };
  const bools = new Set(["all", "json", "csv", "md", "mcp", "help", "version", "list-chains"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") { out.help = true; continue; }
    if (a === "-v") { out.version = true; continue; }
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const eq = a.indexOf("=");
    if (eq > 2) { out[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const k = a.slice(2);
    const next = argv[i + 1];
    if (bools.has(k) || next === undefined || next.startsWith("--")) out[k] = true;
    else { out[k] = next; i++; }
  }
  return out;
}

const fmtUsd = (n) => (n == null ? "-" : n < 0.001 ? `$${n.toFixed(5)}` : `$${n.toFixed(4)}`);

function formatTable(rows, md = false) {
  const headers = ["CHAIN", "BASE GWEI", "STD MAX", "FAST MAX", "TRANSFER", "ERC20", "DEX SWAP"];
  const cells = rows.map((r) => [
    r.chainName,
    String(r.baseFeeGwei),
    String(r.tiers.standard.maxFeeGwei),
    String(r.tiers.fast.maxFeeGwei),
    fmtUsd(r.estimatedUsd.transfer),
    fmtUsd(r.estimatedUsd.erc20Transfer),
    fmtUsd(r.estimatedUsd.swap),
  ]);
  if (md) return [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...cells.map((c) => `| ${c.join(" | ")} |`)].join("\n");
  const w = headers.map((h, i) => Math.max(h.length, ...cells.map((c) => c[i].length)));
  const line = (arr) => arr.map((v, i) => v.padEnd(w[i])).join("  ");
  return [line(headers), w.map((n) => "-".repeat(n)).join("  "), ...cells.map(line)].join("\n");
}

function toCsv(rows) {
  const h = ["chain", "chainId", "baseFeeGwei", "slowMaxGwei", "standardMaxGwei", "fastMaxGwei", "transferUsd", "erc20Usd", "swapUsd"];
  return [h.join(","), ...rows.map((r) => [r.chain, r.chainId, r.baseFeeGwei, r.tiers.slow.maxFeeGwei, r.tiers.standard.maxFeeGwei, r.tiers.fast.maxFeeGwei, r.estimatedUsd.transfer ?? "", r.estimatedUsd.erc20Transfer ?? "", r.estimatedUsd.swap ?? ""].join(","))].join("\n");
}

export function buildMcpTools(api = { getGas, getAllGas }) {
  return [
    {
      name: "get_gas_fees",
      description: "Get live EIP-1559 base fee, slow/standard/fast priority fees (Gwei), and real USD costs for transfers & DEX swaps on any of 10 EVM chains.",
      inputSchema: { type: "object", properties: { chain: { type: "string", description: "eth, base, arb, op, polygon, bsc, avax, linea, blast, sonic (default eth)." } } },
      handler: async ({ chain = "ethereum" }) => api.getGas(chain),
    },
    {
      name: "compare_all_chains",
      description: "Compare live gas prices and USD swap costs across all 10 EVM chains simultaneously, sorted cheapest first.",
      inputSchema: { type: "object", properties: {} },
      handler: async () => api.getAllGas(),
    },
    {
      name: "estimate_tx_cost",
      description: "Estimate native token and USD cost for a custom gas limit on any EVM chain.",
      inputSchema: {
        type: "object",
        properties: {
          chain: { type: "string" },
          gasUnits: { type: "number", description: "Gas limit (e.g. 21000 transfer, 185000 swap, 400000 complex contract)." },
          tier: { type: "string", enum: ["slow", "standard", "fast"] },
        },
        required: ["chain", "gasUnits"],
      },
      handler: async ({ chain, gasUnits, tier = "standard" }) => estimateCost(await api.getGas(chain), gasUnits, tier),
    },
  ];
}

function parseGasUnits(value) {
  if (value === undefined) return undefined;
  const units = Number(value);
  if (!/^\+?\d+$/.test(String(value).trim()) || !Number.isSafeInteger(units) || units <= 0) {
    throw new Error("--gas-units must be a positive integer within the safe integer range");
  }
  return units;
}

function parseThreshold(value) {
  if (value === undefined) return undefined;
  const threshold = typeof value === "string" && value.trim() ? Number(value) : NaN;
  // A tiny negative value can underflow to -0. Only a zero mantissa is a real zero.
  const underflow = Object.is(threshold, -0) && /[1-9]/.test(value.split(/[eE]/)[0]);
  if (!Number.isFinite(threshold) || threshold < 0 || underflow) {
    throw new Error("--alert-below must be a finite number >= 0");
  }
  return threshold;
}

export async function run(argv, { api = { getGas, getAllGas }, log = console.log, exit = process.exit, setExitCode = (c) => { process.exitCode = c; }, mcpStarter = startMcpServer } = {}) {
  const args = parseArgs(argv);
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  if (args.version) { log(pkg.version); return []; }
  if (args.mcp) { mcpStarter({ serverInfo: { name: "evm-gas-tracker", version: pkg.version }, tools: buildMcpTools(api) }); return []; }
  if (args.help) { log(HELP); exit(0); return []; }
  if (args["list-chains"]) {
    const chains = Object.values(CHAINS).map((c) => ({ key: c.key, id: c.id, name: c.name, native: c.native, aliases: c.aliases }));
    if (args.json) log(JSON.stringify(chains, null, 2));
    else {
      const rows = chains.map((c) => [c.key, String(c.id), c.native, c.aliases.join(", ")]);
      const headers = ["CHAIN", "ID", "NATIVE", "ALIASES"];
      const w = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
      const line = (arr) => arr.map((v, i) => v.padEnd(w[i])).join("  ");
      log([line(headers), w.map((n) => "-".repeat(n)).join("  "), ...rows.map(line)].join("\n"));
    }
    return [];
  }

  const gasUnits = parseGasUnits(args["gas-units"]);
  const threshold = parseThreshold(args["alert-below"]);
  const rows = args.all ? await api.getAllGas() : [await api.getGas(args._[0] || "ethereum", { rpcUrl: args.rpc })];
  if (gasUnits !== undefined && rows.length === 1) {
    const est = estimateCost(rows[0], gasUnits);
    if (args.json) log(JSON.stringify(est, null, 2));
    else log(`${rows[0].chainName} (${est.gasUnits} gas @ ${est.maxFeeGwei} Gwei): ${est.nativeAmount} ${est.nativeSymbol} (${fmtUsd(est.usd)})`);
    return [est];
  }
  if (args.json) log(JSON.stringify(rows.length === 1 && !args.all ? rows[0] : rows, null, 2));
  else if (args.csv) log(toCsv(rows));
  else log(formatTable(rows, Boolean(args.md)));

  if (threshold !== undefined && rows.some((r) => r.effectiveGwei <= threshold)) setExitCode(2);
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  run(process.argv.slice(2)).catch((e) => { console.error("Error:", e?.message || e); process.exit(1); });
}
