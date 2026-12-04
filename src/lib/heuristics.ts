import type { MintReport, TokenReport } from "./types";

export type Level = "green" | "yellow" | "red" | "gray";
export type Check = { id: string; label: string; level: Level; detail: string };

const pct = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}%`;
const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`;

/**
 * Our own plain-language heuristic. These thresholds are ours, NOT CoinGecko fields,
 * and the result is not financial advice.
 */
export function buildChecklist(r: TokenReport, m: MintReport | null): Check[] {
  const out: Check[] = [];
  const sec = r.security.ok ? r.security.data : null;
  const ov = r.overview.ok ? r.overview.data : null;
  const verified = !!sec?.gtVerified;

  // Mint authority: prefer the live RPC read, fall back to CoinGecko
  const mintAuth = m ? (m.mintAuthority ? "yes" : "no") : sec?.mintAuthority ?? null;
  if (mintAuth === "no") out.push({ id: "mint", label: "No one can mint more tokens", level: "green", detail: "Mint authority is revoked, so supply can't be inflated." });
  else if (mintAuth === "yes")
    out.push({ id: "mint", label: "Someone can still mint more tokens", level: verified ? "yellow" : "red", detail: verified ? "Normal for issuer-managed tokens such as stablecoins, but supply can grow." : "A live mint authority can print new supply at any time." });
  else out.push({ id: "mint", label: "Mint authority unknown", level: "gray", detail: "Couldn't confirm mint authority." });

  const freezeAuth = m ? (m.freezeAuthority ? "yes" : "no") : sec?.freezeAuthority ?? null;
  if (freezeAuth === "no") out.push({ id: "freeze", label: "Your tokens can't be frozen", level: "green", detail: "Freeze authority is revoked." });
  else if (freezeAuth === "yes")
    out.push({ id: "freeze", label: "Token accounts can be frozen", level: verified ? "yellow" : "red", detail: verified ? "Common for regulated stablecoins; the issuer can freeze wallets." : "The freeze authority could lock holders' tokens." });
  else out.push({ id: "freeze", label: "Freeze authority unknown", level: "gray", detail: "Couldn't confirm freeze authority." });

  if (ov?.totalReserveUsd != null) {
    const v = ov.totalReserveUsd;
    out.push({ id: "liq", label: v >= 1e6 ? "Deep liquidity" : v >= 5e4 ? "Thin liquidity" : "Very low liquidity", level: v >= 1e6 ? "green" : v >= 5e4 ? "yellow" : "red", detail: `${usd(v)} of this token sits in DEX pools. Low liquidity means big price impact when you sell.` });
  }

  const top10 = sec?.distribution?.top_10;
  if (top10 != null)
    out.push({ id: "conc", label: top10 < 30 ? "Holdings are spread out" : top10 < 60 ? "Top wallets hold a lot" : "Very concentrated supply", level: top10 < 30 ? "green" : top10 < 60 ? "yellow" : "red", detail: `Top 10 wallets hold ${pct(top10)} of supply (includes exchanges, pools and treasuries).` });

  if (sec?.gtScore != null) {
    const s = sec.gtScore;
    out.push({ id: "gt", label: `GT Score ${s.toFixed(0)}/100`, level: s >= 70 ? "green" : s >= 40 ? "yellow" : "red", detail: "GeckoTerminal's trust score from pool, transaction, creation, info and holder signals." });
  }

  if (sec) {
    const h = sec.isHoneypot;
    out.push(
      h === true || h === ("yes" as unknown)
        ? { id: "hp", label: "Flagged as a honeypot", level: "red", detail: "You may not be able to sell this token." }
        : h === false || h === ("no" as unknown)
          ? { id: "hp", label: "Not flagged as a honeypot", level: "green", detail: "CoinGecko's honeypot check is negative." }
          : { id: "hp", label: "Honeypot check not available", level: "gray", detail: "CoinGecko reports 'unknown' (common on Solana)." },
    );
  }

  if (r.pools.ok && r.pools.data.length) {
    const ages = r.pools.data.map((p) => (p.createdAt ? Date.now() - Date.parse(p.createdAt) : NaN)).filter(Number.isFinite);
    if (ages.length) {
      const days = Math.max(...ages) / 864e5;
      out.push({ id: "age", label: days >= 30 ? "Trading for a while" : days >= 3 ? "Fairly new token" : "Brand-new pools", level: days >= 30 ? "green" : days >= 3 ? "yellow" : "red", detail: `Oldest top pool is ${days >= 1 ? `${Math.floor(days)} days` : days * 24 >= 1 ? `${Math.floor(days * 24)} hours` : `${Math.max(1, Math.round(days * 1440))} minutes`} old.` });
    }
  }

  if (r.trades.ok && r.trades.data.count >= 10) {
    const t = r.trades.data;
    const tot = t.buyVolumeUsd + t.sellVolumeUsd;
    const sellShare = tot > 0 ? (t.sellVolumeUsd / tot) * 100 : 50;
    out.push({ id: "flow", label: sellShare <= 60 ? "Balanced buying and selling" : sellShare <= 75 ? "More selling than buying" : "Heavy selling", level: sellShare <= 60 ? "green" : sellShare <= 75 ? "yellow" : "red", detail: `${pct(sellShare)} of recent 24h trade volume was sells (${t.count} trades sampled).` });
  }

  if (sec && sec.holderCount == null)
    out.push({ id: "holders", label: "Holder data not available yet", level: "yellow", detail: "CoinGecko has no holder snapshot yet, which is typical for very new tokens." });
  if (sec?.holderCount != null) {
    const c = sec.holderCount;
    out.push({ id: "holders", label: c >= 5000 ? "Many holders" : c >= 500 ? "Small holder base" : "Very few holders", level: c >= 5000 ? "green" : c >= 500 ? "yellow" : "red", detail: `${c.toLocaleString("en-US")} wallets hold this token.` });
  }

  if (sec?.developerHoldingPct != null) {
    const d = sec.developerHoldingPct;
    out.push({ id: "dev", label: d < 5 ? "Creator holds little" : d < 15 ? "Creator holds a notable share" : "Creator holds a big share", level: d < 5 ? "green" : d < 15 ? "yellow" : "red", detail: `Developer wallet holds ${pct(d)} of supply.` });
  }

  return out;
}

export function summarize(checks: Check[]) {
  const reds = checks.filter((c) => c.level === "red").length;
  const yellows = checks.filter((c) => c.level === "yellow").length;
  const level: Level = reds >= 2 ? "red" : reds === 1 || yellows >= 3 ? "yellow" : "green";
  const label = level === "red" ? "Many red flags" : level === "yellow" ? "Some caution flags" : "Few red flags";
  return { level, label, reds, yellows, greens: checks.filter((c) => c.level === "green").length };
}
