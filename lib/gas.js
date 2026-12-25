// Multi-chain EVM EIP-1559 gas & USD transaction cost estimator (10 EVM chains, multi-RPC failover, zero deps).

export const CHAINS = {
  ethereum: { key: "ethereum", aliases: ["eth", "1"], id: 1, name: "Ethereum", native: "ETH", rpcs: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://1rpc.io/eth"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  base: { key: "base", aliases: ["8453"], id: 8453, name: "Base", native: "ETH", rpcs: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://base.drpc.org"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  arbitrum: { key: "arbitrum", aliases: ["arb", "42161"], id: 42161, name: "Arbitrum", native: "ETH", rpcs: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  optimism: { key: "optimism", aliases: ["op", "10"], id: 10, name: "Optimism", native: "ETH", rpcs: ["https://mainnet.optimism.io", "https://optimism-rpc.publicnode.com"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  polygon: { key: "polygon", aliases: ["matic", "pol", "137"], id: 137, name: "Polygon", native: "POL", rpcs: ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org"], pricePair: "polygon/0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270" },
  bsc: { key: "bsc", aliases: ["bnb", "56"], id: 56, name: "BNB Smart Chain", native: "BNB", rpcs: ["https://bsc-dataseed.binance.org", "https://bsc-rpc.publicnode.com", "https://bsc.drpc.org"], pricePair: "bsc/0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c" },
  avalanche: { key: "avalanche", aliases: ["avax", "43114"], id: 43114, name: "Avalanche", native: "AVAX", rpcs: ["https://api.avax.network/ext/bc/C/rpc", "https://avalanche-c-chain-rpc.publicnode.com"], pricePair: "avalanche/0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7" },
  linea: { key: "linea", aliases: ["59144"], id: 59144, name: "Linea", native: "ETH", rpcs: ["https://rpc.linea.build", "https://linea-rpc.publicnode.com"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  blast: { key: "blast", aliases: ["81457"], id: 81457, name: "Blast", native: "ETH", rpcs: ["https://rpc.blast.io", "https://blast-rpc.publicnode.com"], pricePair: "ethereum/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" },
  sonic: { key: "sonic", aliases: ["146"], id: 146, name: "Sonic", native: "S", rpcs: ["https://rpc.soniclabs.com", "https://sonic-rpc.publicnode.com"], pricePair: "sonic/0x039e2fb66102314ce7b64ce5ce3e5183bc94ad38" },
};

export const GAS_UNITS = { transfer: 21000, erc20Transfer: 65000, swap: 185000, nftMint: 150000 };

export function resolveChain(input) {
  const k = String(input || "").trim().toLowerCase();
  if (CHAINS[k]) return CHAINS[k];
  for (const c of Object.values(CHAINS)) if (c.aliases.includes(k)) return c;
  return null;
}

const weiToGwei = (weiBig) => Number(weiBig) / 1e9;
const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

let seq = 0;
async function rpc(urls, method, params, { timeout = 8000, fetchImpl = globalThis.fetch } = {}) {
  let last;
  for (const url of urls) {
    try {
      const r = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": "blixtrade-evm-gas-tracker" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (j.error) throw new Error(j.error.message || `RPC error ${j.error.code}`);
      return j.result;
    } catch (e) { last = e; }
  }
  throw last || new Error("All RPC endpoints failed");
}

const nativePriceCache = new Map();
async function getNativeUsd(chain, { fetchImpl = globalThis.fetch } = {}) {
  if (nativePriceCache.has(chain.native)) return nativePriceCache.get(chain.native);
  try {
    const r = await fetchImpl(`https://api.dexscreener.com/tokens/v1/${chain.pricePair}`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const pairs = await r.json();
    const top = (Array.isArray(pairs) ? pairs : []).sort((a, b) => (Number(b.liquidity?.usd) || 0) - (Number(a.liquidity?.usd) || 0))[0];
    const p = Number(top?.priceUsd);
    if (Number.isFinite(p) && p > 0) { nativePriceCache.set(chain.native, p); return p; }
  } catch {}
  return null;
}

/** Pure EIP-1559 fee & USD cost calculation from eth_feeHistory and/or eth_gasPrice. */
export function computeGasReport({ chain, feeHistory, gasPriceHex, nativeUsd = null }) {
  let baseFeeGwei = null;
  let slowTip = 0, stdTip = 0, fastTip = 0;
  let blockNumber = null;

  if (feeHistory?.baseFeePerGas?.length) {
    const baseHex = feeHistory.baseFeePerGas[feeHistory.baseFeePerGas.length - 1];
    baseFeeGwei = weiToGwei(BigInt(baseHex));
    if (feeHistory.oldestBlock) blockNumber = Number(BigInt(feeHistory.oldestBlock)) + feeHistory.baseFeePerGas.length - 1;
    const rewards = Array.isArray(feeHistory.reward) ? feeHistory.reward : [];
    const p10 = rewards.map((r) => weiToGwei(BigInt(r[0] || "0x0")));
    const p50 = rewards.map((r) => weiToGwei(BigInt(r[1] || "0x0")));
    const p90 = rewards.map((r) => weiToGwei(BigInt(r[2] || "0x0")));
    slowTip = median(p10);
    stdTip = median(p50);
    fastTip = median(p90);
  }

  const legacyGwei = gasPriceHex ? weiToGwei(BigInt(gasPriceHex)) : null;
  const base = baseFeeGwei ?? legacyGwei ?? 0;
  const round = (n) => Number(n.toFixed(n < 0.1 ? 4 : 3));

  const tiers = {
    slow: { priorityGwei: round(slowTip), maxFeeGwei: round(base + slowTip) },
    standard: { priorityGwei: round(stdTip), maxFeeGwei: round(base * 1.15 + stdTip) },
    fast: { priorityGwei: round(fastTip), maxFeeGwei: round(base * 1.35 + fastTip) },
  };
  const effectiveGwei = baseFeeGwei != null ? baseFeeGwei + stdTip : (legacyGwei ?? 0);

  const costUsd = (units) => {
    if (nativeUsd == null) return null;
    const eth = (effectiveGwei * 1e-9) * units;
    return Number((eth * nativeUsd).toFixed(eth * nativeUsd < 0.01 ? 5 : 4));
  };

  return {
    chain: chain.key,
    chainId: chain.id,
    chainName: chain.name,
    nativeSymbol: chain.native,
    nativeUsd: nativeUsd != null ? Number(nativeUsd.toFixed(2)) : null,
    blockNumber,
    baseFeeGwei: round(base),
    effectiveGwei: round(effectiveGwei),
    tiers,
    estimatedUsd: {
      transfer: costUsd(GAS_UNITS.transfer),
      erc20Transfer: costUsd(GAS_UNITS.erc20Transfer),
      swap: costUsd(GAS_UNITS.swap),
      nftMint: costUsd(GAS_UNITS.nftMint),
    },
  };
}

export async function getGas(chainInput = "ethereum", { rpcUrl, fetchImpl = globalThis.fetch } = {}) {
  const chain = resolveChain(chainInput);
  if (!chain) throw new Error(`Unknown EVM chain "${chainInput}". Supported: ${Object.keys(CHAINS).join(", ")}`);
  const urls = rpcUrl ? [rpcUrl] : chain.rpcs;
  const [fhRes, gpRes, pxRes] = await Promise.allSettled([
    rpc(urls, "eth_feeHistory", [5, "latest", [10, 50, 90]], { fetchImpl }),
    rpc(urls, "eth_gasPrice", [], { fetchImpl }),
    getNativeUsd(chain, { fetchImpl }),
  ]);
  const feeHistory = fhRes.status === "fulfilled" ? fhRes.value : null;
  const gasPriceHex = gpRes.status === "fulfilled" ? gpRes.value : null;
  if (!feeHistory && !gasPriceHex) throw new Error(`Could not query gas on ${chain.name}.`);
  return computeGasReport({ chain, feeHistory, gasPriceHex, nativeUsd: pxRes.status === "fulfilled" ? pxRes.value : null });
}

export async function getAllGas(opts = {}) {
  const list = Object.keys(CHAINS);
  const res = await Promise.allSettled(list.map((k) => getGas(k, opts)));
  return res.filter((r) => r.status === "fulfilled").map((r) => r.value)
    .sort((a, b) => (a.estimatedUsd.swap ?? 1e9) - (b.estimatedUsd.swap ?? 1e9));
}

export function estimateCost(report, gasUnits = GAS_UNITS.swap, tier = "standard") {
  const gwei = report.tiers?.[tier]?.maxFeeGwei ?? report.effectiveGwei;
  const nativeAmount = gwei * 1e-9 * Number(gasUnits);
  return {
    chain: report.chain,
    tier,
    gasUnits: Number(gasUnits),
    maxFeeGwei: gwei,
    nativeAmount: Number(nativeAmount.toFixed(8)),
    nativeSymbol: report.nativeSymbol,
    usd: report.nativeUsd != null ? Number((nativeAmount * report.nativeUsd).toFixed(5)) : null,
  };
}
