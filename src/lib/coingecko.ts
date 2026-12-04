import "server-only";

const BASE = "https://pro-api.coingecko.com/api/v3";

export class CgError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type CacheEntry = { at: number; data: unknown };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 60_000;

/** Server-only CoinGecko Pro call. The key is read from env and only sent in the request header. */
export async function cg<T = unknown>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T;

  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CgError(500, "Server is missing COINGECKO_API_KEY");

  const res = await fetch(`${BASE}${path}`, {
    headers: { "x-cg-pro-api-key": key, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const msg =
      res.status === 429
        ? "Rate limited by CoinGecko API, try again in a minute"
        : res.status === 404
          ? "Not found"
          : `CoinGecko API error ${res.status}`;
    throw new CgError(res.status, msg);
  }
  const data = (await res.json()) as T;
  cache.set(path, { at: Date.now(), data });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return data;
}

/** Endpoint paths used by the app (also listed in the README). */
export const endpoints = (mint: string) => ({
  token: `/onchain/networks/solana/tokens/${mint}?include=top_pools`,
  info: `/onchain/networks/solana/tokens/${mint}/info`,
  price: `/onchain/simple/networks/solana/token_price/${mint}?include_24hr_price_change=true&include_market_cap=true&include_total_reserve_in_usd=true`,
  pools: `/onchain/networks/solana/tokens/${mint}/pools?include=dex&page=1`,
  holders: `/onchain/networks/solana/tokens/${mint}/top_holders?holders=40`,
  trades: `/onchain/networks/solana/tokens/${mint}/trades?trading_period=1d&per_page=300`,
  ohlcv: `/onchain/networks/solana/tokens/${mint}/ohlcv/hour?aggregate=4&limit=42&currency=usd`,
});
