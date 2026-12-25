# EVM Gas Tracker & MCP Server (10 Chains)

Zero-dependency, **zero-API-key** EIP-1559 gas, priority fee, and real USD transaction cost estimator + **native MCP server** across **10 EVM chains**: **Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Smart Chain, Avalanche, Linea, Blast, and Sonic**.

[![GitHub stars](https://img.shields.io/github/stars/blixtrade/evm-gas-tracker?style=flat&color=627eea)](https://github.com/blixtrade/evm-gas-tracker/stargazers) ![Node 22+](https://img.shields.io/badge/node-%E2%89%A522-5FA04E?logo=node.js&logoColor=white) ![Dependencies: 0](https://img.shields.io/badge/dependencies-0-2ea44f) ![MCP Ready](https://img.shields.io/badge/MCP-ready-7c3aed) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![CI](https://github.com/blixtrade/evm-gas-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/blixtrade/evm-gas-tracker/actions/workflows/test.yml)

## Quick start (CLI)

```bash
# Compare all 10 EVM chains side-by-side (sorted cheapest DEX swap first)
npx -y github:blixtrade/evm-gas-tracker --all

# Check one chain (eth, base, arb, op, polygon, bnb, avax, linea, blast, sonic)
npx -y github:blixtrade/evm-gas-tracker ethereum

# Estimate a custom contract call gas limit
npx -y github:blixtrade/evm-gas-tracker base --gas-units 350000

# Cron/bot gate: exit code 2 when Ethereum gas drops below 5 Gwei
npx -y github:blixtrade/evm-gas-tracker eth --alert-below 5
```

Add `--json`, `--csv`, or `--md` for scripts and dashboards.

## Use as an MCP Server (Claude Desktop / Cursor / Claude Code)

```json
{
  "mcpServers": {
    "evm-gas-tracker": {
      "command": "npx",
      "args": ["-y", "github:blixtrade/evm-gas-tracker", "--mcp"]
    }
  }
}
```

Tools (3): `get_gas_fees`, `compare_all_chains`, `estimate_tx_cost`.

## Programmatic API

```js
import { getGas, getAllGas, estimateCost } from "evm-gas-tracker";

const eth = await getGas("ethereum");
const all = await getAllGas();
console.log(estimateCost(eth, 185000, "fast"));
```

Part of the free open-source **[Blix Trade](https://github.com/blixtrade)** multi-chain toolkit. MIT Licensed.
