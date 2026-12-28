<p align="center">
  <img src="assets/hero.png" alt="EVM Gas Tracker — 10-Chain EIP-1559 & USD Estimator + MCP" width="100%">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/ethereum.png" alt="ethereum" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/base.png" alt="base" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/arbitrum.png" alt="arbitrum" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/optimism.png" alt="optimism" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/polygon.png" alt="polygon" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/bnb.png" alt="bnb" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/avalanche.png" alt="avalanche" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/claude.svg" alt="claude" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/cursor.svg" alt="cursor" height="26">&nbsp;&nbsp;<img src="https://raw.githubusercontent.com/blixtrade/.github/main/assets/icons/nodejs.svg" alt="nodejs" height="26">
</p>

<p align="center">
  <a href="https://github.com/blixtrade/evm-gas-tracker/stargazers"><img src="https://img.shields.io/github/stars/blixtrade/evm-gas-tracker?style=for-the-badge&logo=github&color=6366f1&labelColor=0b101b" alt="GitHub stars"></a>
  <a href="https://github.com/blixtrade/evm-gas-tracker/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/blixtrade/evm-gas-tracker/test.yml?style=for-the-badge&logo=githubactions&logoColor=white&label=CI&labelColor=0b101b" alt="CI"></a>
  <img src="https://img.shields.io/badge/Dependencies-0-14f195?style=for-the-badge&logo=npm&logoColor=white&labelColor=0b101b" alt="0 Dependencies">
  <img src="https://img.shields.io/badge/MCP-Ready-8b5cf6?style=for-the-badge&logo=anthropic&logoColor=white&labelColor=0b101b" alt="MCP Ready">
  <img src="https://img.shields.io/badge/EVM%20Chains-10-6366f1?style=for-the-badge&logo=ethereum&logoColor=white&labelColor=0b101b" alt="10 EVM Chains">
  <img src="https://img.shields.io/badge/Node-%E2%89%A522-5FA04E?style=for-the-badge&logo=node.js&logoColor=white&labelColor=0b101b" alt="Node 22+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-38bdf8?style=for-the-badge&labelColor=0b101b" alt="MIT"></a>
</p>

<p align="center">
  <b><a href="#-quick-start">⚡ Quick Start</a></b> ·
  <b><a href="#-mcp-server">🤖 MCP Server</a></b> ·
  <b><a href="#-programmatic-api">📦 API</a></b> ·
  <b><a href="https://blixtrade.github.io">🌐 Live Web Scanner</a></b> ·  <b><a href="https://memecoinapi.com/?utm_source=github&utm_medium=readme&utm_campaign=evm-gas-tracker">🔌 Memecoin API</a></b> ·

  <b><a href="https://github.com/blixtrade">🛠️ All 45+ Tools</a></b>
</p>

<p align="center">
  <img src="assets/demo.svg" alt="evm-gas-tracker live terminal demo" width="880">
</p>

<p align="center">
  <b>Building a bot, scanner, or AI agent?</b> <a href="https://memecoinapi.com/?utm_source=github&utm_medium=readme&utm_campaign=evm-gas-tracker"><b>memecoinapi.com</b></a> gives you 88 hosted Solana, pump.fun &amp; multi-chain endpoints + live WebSocket + hosted MCP. &nbsp;<a href="https://memecoinapi.com/keys?utm_source=github&utm_medium=readme&utm_campaign=evm-gas-tracker"><b>Get an API key &rarr;</b></a>
</p>
---

## ⛽ Capabilities

- **10 EVM chains side-by-side:** Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Smart Chain, Avalanche, Linea, Blast & Sonic
- **Real EIP-1559 fee tiers:** queries `eth_feeHistory` (10th / 50th / 90th percentile tips) across multi-RPC failover pools
- **Real USD cost estimates:** ETH transfer (21k), ERC-20 transfer (65k), Uniswap swap (185k), NFT mint (150k), or custom `--gas-units <n>`
- **Automation gate:** `--alert-below <gwei>` exits with code `2` when gas drops below your target

---

## ⚡ Quick Start

```bash
# Compare all 10 EVM chains side-by-side (cheapest swap first)
npx -y github:blixtrade/evm-gas-tracker --all

# Inspect one chain or estimate a custom contract call
npx -y github:blixtrade/evm-gas-tracker ethereum
npx -y github:blixtrade/evm-gas-tracker base --gas-units 350000

# Cron/bot gate: exit code 2 when Ethereum gas <= 5 Gwei
npx -y github:blixtrade/evm-gas-tracker eth --alert-below 5
```

---

## 🤖 MCP Server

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

Tools (3): `get_gas_fees` · `compare_all_chains` · `estimate_tx_cost`.

---

## 📦 Programmatic API

```js
import { getGas, getAllGas, estimateCost } from "evm-gas-tracker";

const eth = await getGas("ethereum");
const all = await getAllGas();
console.log(estimateCost(eth, 185000, "fast"));
```

## 🧪 Contributing & License

Run offline tests with `npm test`. Part of **[Blix Trade](https://github.com/blixtrade)** · [SECURITY.md](SECURITY.md) · **MIT Licensed.**
