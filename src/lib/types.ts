export type Section<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

export type Pool = {
  address: string;
  name: string;
  dex: string;
  createdAt: string | null;
  reserveUsd: number | null;
  volume24h: number | null;
  priceChange24h: number | null;
};

export type Holder = {
  rank: number;
  address: string;
  label: string | null;
  percentage: number | null;
  valueUsd: number | null;
};

export type TokenReport = {
  mint: string;
  fetchedAt: string;
  overview: Section<{
    name: string;
    symbol: string;
    imageUrl: string | null;
    decimals: number | null;
    priceUsd: number | null;
    change24h: number | null;
    fdvUsd: number | null;
    marketCapUsd: number | null;
    totalReserveUsd: number | null;
    volume24hUsd: number | null;
  }>;
  security: Section<{
    gtScore: number | null;
    gtVerified: boolean;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    isHoneypot: boolean | "unknown" | null;
    holderCount: number | null;
    distribution: Record<string, number>;
    developerHoldingPct: number | null;
    websites: string[];
    twitter: string | null;
  }>;
  pools: Section<Pool[]>;
  holders: Section<Holder[]>;
  trades: Section<{
    count: number;
    buys: number;
    sells: number;
    buyVolumeUsd: number;
    sellVolumeUsd: number;
    capped: boolean;
  }>;
  chart: Section<{ t: number; c: number }[]>;
};

export type MintReport = {
  program: string;
  decimals: number;
  supply: string;
  uiSupply: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isInitialized: boolean;
  slot: number;
};
