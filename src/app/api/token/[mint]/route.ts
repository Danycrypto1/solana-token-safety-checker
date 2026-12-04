import { cg, CgError, endpoints } from "@/lib/coingecko";
import { isValidMint } from "@/lib/solana";
import type { Holder, Pool, Section, TokenReport } from "@/lib/types";


/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

async function section<T>(fn: () => Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const status = e instanceof CgError ? e.status : 500;
    const error = e instanceof Error ? e.message : "Unknown error";
    return { ok: false, status, error };
  }
}

export async function GET(_req: Request, ctx: { params: Promise<{ mint: string }> }) {
  const { mint } = await ctx.params;
  if (!isValidMint(mint)) {
    return Response.json({ error: "That doesn't look like a Solana token address." }, { status: 400 });
  }
  const ep = endpoints(mint);

  const [overview, security, pools, holders, trades, chart] = await Promise.all([
    section(async () => {
      const [tok, price] = await Promise.all([
        cg<any>(ep.token),
        cg<any>(ep.price).catch(() => null),
      ]);
      const a = tok.data.attributes;
      const pa = price?.data?.attributes;
      return {
        name: a.name,
        symbol: a.symbol,
        imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        decimals: num(a.decimals),
        priceUsd: num(a.price_usd),
        change24h: num(pa?.h24_price_change_percentage?.[mint]),
        fdvUsd: num(a.fdv_usd),
        marketCapUsd: num(a.market_cap_usd),
        totalReserveUsd: num(a.total_reserve_in_usd),
        volume24hUsd: num(a.volume_usd?.h24),
      };
    }),
    section(async () => {
      const a = (await cg<any>(ep.info)).data.attributes;
      const dist: Record<string, number> = {};
      for (const [k, v] of Object.entries(a.holders?.distribution_percentage ?? {})) {
        const n = num(v);
        if (n !== null) dist[k] = n;
      }
      return {
        gtScore: num(a.gt_score),
        gtVerified: !!a.gt_verified,
        mintAuthority: a.mint_authority ?? null,
        freezeAuthority: a.freeze_authority ?? null,
        isHoneypot: a.is_honeypot ?? null,
        holderCount: num(a.holders?.count),
        distribution: dist,
        developerHoldingPct: num(a.developer_holding_percentage),
        websites: Array.isArray(a.websites) ? a.websites.slice(0, 3) : [],
        twitter: a.twitter_handle ?? null,
      };
    }),
    section<Pool[]>(async () => {
      const r = await cg<any>(ep.pools);
      const dexNames = new Map<string, string>();
      for (const i of r.included ?? []) if (i.type === "dex") dexNames.set(i.id, i.attributes?.name ?? i.id);
      return (r.data ?? []).slice(0, 6).map((p: any) => {
        const dexId = p.relationships?.dex?.data?.id ?? "";
        return {
          address: p.attributes.address,
          name: p.attributes.name,
          dex: dexNames.get(dexId) ?? dexId,
          createdAt: p.attributes.pool_created_at ?? null,
          reserveUsd: num(p.attributes.reserve_in_usd),
          volume24h: num(p.attributes.volume_usd?.h24),
          priceChange24h: num(p.attributes.price_change_percentage?.h24),
        };
      });
    }),
    section<Holder[]>(async () => {
      const r = await cg<any>(ep.holders);
      return (r.data?.attributes?.holders ?? []).map((h: any) => ({
        rank: h.rank,
        address: h.address,
        label: h.label ?? null,
        percentage: num(h.percentage),
        valueUsd: num(h.value),
      }));
    }),
    section(async () => {
      const r = await cg<any>(ep.trades);
      let buys = 0, sells = 0, buyVolumeUsd = 0, sellVolumeUsd = 0;
      for (const t of r.data ?? []) {
        const a = t.attributes;
        if (a.is_anomalous) continue;
        const v = num(a.volume_in_usd) ?? 0;
        if (a.kind === "buy") { buys++; buyVolumeUsd += v; }
        else if (a.kind === "sell") { sells++; sellVolumeUsd += v; }
      }
      return { count: buys + sells, buys, sells, buyVolumeUsd, sellVolumeUsd, capped: !!r.meta?.next_cursor };
    }),
    section(async () => {
      const r = await cg<any>(ep.ohlcv);
      const list: number[][] = r.data?.attributes?.ohlcv_list ?? [];
      return list.map((c) => ({ t: c[0], c: c[4] })).sort((a, b) => a.t - b.t);
    }),
  ]);

  if (!overview.ok && !security.ok && overview.status === 404 && security.status === 404) {
    return Response.json(
      { error: "CoinGecko has no onchain data for this address on Solana. It may not be a token mint, or it has no DEX pools yet." },
      { status: 404 },
    );
  }
  const rateLimited = [overview, security, pools, holders, trades, chart].some((s) => !s.ok && s.status === 429);
  if (!overview.ok && !security.ok && rateLimited) {
    return Response.json({ error: "Rate limited by CoinGecko API. Please try again in a minute." }, { status: 429 });
  }

  // Fresh tokens often have no aggregate reserve/volume yet: fall back to the sum over their top pools.
  if (overview.ok && pools.ok && pools.data.length) {
    const sum = (k: "reserveUsd" | "volume24h") => pools.data.reduce((a, p) => a + (p[k] ?? 0), 0);
    if (overview.data.totalReserveUsd == null) overview.data.totalReserveUsd = sum("reserveUsd");
    if (overview.data.volume24hUsd == null) overview.data.volume24hUsd = sum("volume24h");
  }

  const report: TokenReport = { mint, fetchedAt: new Date().toISOString(), overview, security, pools, holders, trades, chart };
  return Response.json(report);
}
