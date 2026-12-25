export declare const CHAINS: Record<string, any>;
export declare const GAS_UNITS: { transfer: number; erc20Transfer: number; swap: number; nftMint: number };
export declare function resolveChain(input: string): Record<string, any> | null;
export declare function computeGasReport(input: Record<string, any>): Record<string, any>;
export declare function getGas(chain?: string, opts?: { rpcUrl?: string }): Promise<Record<string, any>>;
export declare function getAllGas(opts?: Record<string, any>): Promise<Array<Record<string, any>>>;
export declare function estimateCost(report: Record<string, any>, gasUnits?: number, tier?: "slow" | "standard" | "fast"): Record<string, any>;
export declare function createMcpHandler(opts: Record<string, any>): (msg: Record<string, any>) => Promise<Record<string, any> | null>;
export declare function startMcpServer(opts: Record<string, any>): void;
