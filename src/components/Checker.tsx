"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Holder, MintReport, TokenReport } from "@/lib/types";
import { buildChecklist, summarize, type Level } from "@/lib/heuristics";
import { age, fmtNum, fmtPct, fmtUsd, short } from "@/lib/format";
import { Sparkline } from "./Sparkline";
import { WalletButton, useWallet } from "./Wallet";

const EXAMPLES = [
  { label: "USDC", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { label: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
];

const DOT: Record<Level, string> = {
  green: "bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400/60",
  yellow: "bg-amber-400 shadow-[0_0_10px] shadow-amber-400/60",
  red: "bg-rose-500 shadow-[0_0_10px] shadow-rose-500/60",
  gray: "bg-zinc-500",
};
const BADGE: Record<Level, string> = {
  green: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  yellow: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  red: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  gray: "border-zinc-600 bg-zinc-800 text-zinc-300",
};

type State =
  | { kind: "idle" }
  | { kind: "loading"; mint: string }
  | { kind: "error"; mint: string; message: string }
  | { kind: "done"; report: TokenReport; mintAcc: MintReport | null; mintErr: string | null };

export function Checker({ initialMint }: { initialMint?: string }) {
  const [input, setInput] = useState(initialMint ?? "");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [newLoading, setNewLoading] = useState(false);

  const run = useCallback(async (raw: string) => {
    const mint = raw.trim();
    if (!mint) return;
    setInput(mint);
    setState({ kind: "loading", mint });
    const url = new URL(window.location.href);
    url.searchParams.set("mint", mint);
    window.history.replaceState(null, "", url);
    try {
      const [tr, mr] = await Promise.all([fetch(`/api/token/${mint}`), fetch(`/api/mint/${mint}`)]);
      const tj = await tr.json();
      if (!tr.ok) {
        setState({ kind: "error", mint, message: tj.error ?? `Error ${tr.status}` });
        return;
      }
      const mj = await mr.json().catch(() => ({ error: "RPC error" }));
      setState({ kind: "done", report: tj, mintAcc: mr.ok ? mj : null, mintErr: mr.ok ? null : mj.error });
    } catch {
      setState({ kind: "error", mint, message: "Network error. Check your connection and try again." });
    }
  }, []);

  useEffect(() => {
    if (!initialMint) return;
    const id = setTimeout(() => void run(initialMint), 0);
    return () => clearTimeout(id);
  }, [initialMint, run]);

  async function tryNew() {
    setNewLoading(true);
    try {
      const r = await fetch("/api/new-token");
      const j = await r.json();
      if (r.ok && j.mint) await run(j.mint);
      else setState({ kind: "error", mint: "", message: j.error ?? "Couldn't load a new token" });
    } finally {
      setNewLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:pt-10">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-violet-500 text-lg font-black text-zinc-950">✓</div>
          <div>
            <h1 className="text-base font-semibold leading-tight text-zinc-100 sm:text-lg">Solana Token Safety Checker</h1>
            <p className="text-xs text-zinc-500">Check a token before you swap</p>
          </div>
        </div>
        <WalletButton />
      </header>

      <section className="mt-8 sm:mt-12">
        <h2 className="max-w-2xl text-2xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
          Paste a Solana token address. <span className="text-zinc-500">Get a plain-English risk card.</span>
        </h2>
        <form
          className="mt-5 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void run(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Token mint address, e.g. JUPyiwrYJFsk…"
            spellCheck={false}
            className="h-12 flex-1 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 font-mono text-sm text-zinc-100 outline-none ring-emerald-400/40 placeholder:font-sans placeholder:text-zinc-600 focus:border-emerald-500/60 focus:ring-4"
          />
          <button
            type="submit"
            disabled={state.kind === "loading"}
            className="h-12 rounded-xl bg-emerald-400 px-6 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-60"
          >
            {state.kind === "loading" ? "Checking…" : "Check token"}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500">Try:</span>
          {EXAMPLES.map((e) => (
            <button key={e.label} onClick={() => void run(e.mint)} className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-zinc-300 transition hover:border-zinc-600 hover:text-white">
              {e.label}
            </button>
          ))}
          <button onClick={() => void tryNew()} disabled={newLoading} className="rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-violet-300 transition hover:bg-violet-500/20 disabled:opacity-60">
            {newLoading ? "Finding…" : "⚡ A brand-new token"}
          </button>
        </div>
      </section>

      <div className="mt-8">
        {state.kind === "loading" && <Skeleton />}
        {state.kind === "error" && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 text-sm text-rose-200">
            <p className="font-medium">Couldn&apos;t check this token</p>
            <p className="mt-1 text-rose-300/80">{state.message}</p>
          </div>
        )}
        {state.kind === "done" && <Report report={state.report} mintAcc={state.mintAcc} mintErr={state.mintErr} />}
        {state.kind === "idle" && <Intro />}
      </div>

      <Footer />
    </div>
  );
}

function Intro() {
  const items = [
    ["Can more be minted?", "Mint and freeze authority, read live from Solana and from CoinGecko."],
    ["Can I get out?", "Liquidity across DEX pools, pool age and honeypot flag."],
    ["Who holds it?", "Holder count, top-10 concentration and the top 40 wallets."],
    ["What's happening now?", "Buys vs sells in the last 24h and a 7-day price chart."],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([t, d]) => (
        <div key={t} className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <p className="font-medium text-zinc-200">{t}</p>
          <p className="mt-1 text-sm text-zinc-500">{d}</p>
        </div>
      ))}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-40 rounded-2xl bg-zinc-900" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-72 rounded-2xl bg-zinc-900" />
        <div className="h-72 rounded-2xl bg-zinc-900" />
      </div>
    </div>
  );
}

function Card({ title, children, right, className = "" }: { title: string; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Unavailable({ error }: { error: string }) {
  return <p className="text-sm text-zinc-500">Not available: {error}</p>;
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-xl bg-zinc-950/60 p-3">
      <p className="text-[11px] uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-1 truncate font-mono text-base font-semibold ${tone === "up" ? "text-emerald-300" : tone === "down" ? "text-rose-300" : "text-zinc-100"}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-zinc-500">{sub}</p>}
    </div>
  );
}

function Report({ report, mintAcc, mintErr }: { report: TokenReport; mintAcc: MintReport | null; mintErr: string | null }) {
  const checks = useMemo(() => buildChecklist(report, mintAcc), [report, mintAcc]);
  const sum = summarize(checks);
  const ov = report.overview.ok ? report.overview.data : null;
  const sec = report.security.ok ? report.security.data : null;
  const name = ov?.name ?? "Unknown token";
  const symbol = ov?.symbol ?? "";

  return (
    <div className="space-y-4">
      {/* Header card */}
      <section className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-gradient-to-br from-zinc-900 via-zinc-900/80 to-zinc-950 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {ov?.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ov.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-full bg-zinc-800" />
            ) : (
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-zinc-800 text-sm font-bold text-zinc-400">{symbol.slice(0, 3) || "?"}</div>
            )}
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-zinc-50">
                {name} <span className="text-zinc-500">{symbol}</span>
                {sec?.gtVerified && <span className="ml-2 rounded-md bg-sky-500/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-sky-300">GT VERIFIED</span>}
              </p>
              <a href={`https://solscan.io/token/${report.mint}`} target="_blank" rel="noreferrer" className="font-mono text-xs text-zinc-500 hover:text-zinc-300">
                {short(report.mint, 6)} ↗
              </a>
            </div>
          </div>
          <div className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 ${BADGE[sum.level]}`}>
            <span className={`h-3 w-3 rounded-full ${DOT[sum.level]}`} />
            <div>
              <p className="text-sm font-semibold">{sum.label}</p>
              <p className="text-[11px] opacity-80">
                {sum.reds} red · {sum.yellows} yellow · {sum.greens} green
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Price" value={fmtUsd(ov?.priceUsd, { price: true })} sub={`24h ${fmtPct(ov?.change24h)}`} tone={ov?.change24h == null ? undefined : ov.change24h >= 0 ? "up" : "down"} />
          <Stat label="Liquidity" value={fmtUsd(ov?.totalReserveUsd)} sub="total in DEX pools" />
          <Stat label={ov?.marketCapUsd ? "Market cap" : "FDV"} value={fmtUsd(ov?.marketCapUsd ?? ov?.fdvUsd)} sub={ov?.marketCapUsd ? `FDV ${fmtUsd(ov?.fdvUsd)}` : "fully diluted"} />
          <Stat label="24h volume" value={fmtUsd(ov?.volume24hUsd)} sub="across pools" />
        </div>

        {report.chart.ok && report.chart.data.length > 1 && (
          <div className="mt-4">
            <Sparkline points={report.chart.data} />
            <p className="mt-1 text-[11px] text-zinc-500">7-day price, 4h candles from the most liquid pool</p>
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Checklist */}
        <Card title="Safety checklist" right={<span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">our heuristic</span>}>
          <ul className="space-y-3">
            {checks.map((c) => (
              <li key={c.id} className="flex gap-3">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[c.level]}`} />
                <div>
                  <p className="text-sm font-medium text-zinc-100">{c.label}</p>
                  <p className="text-xs text-zinc-500">{c.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-zinc-800 pt-3 text-[11px] leading-relaxed text-zinc-500">
            Flags and thresholds are this app&apos;s own heuristic, not CoinGecko fields. Not financial advice. Always do your own research.
          </p>
        </Card>

        {/* Authorities: API vs RPC */}
        <Card title="Mint account · CoinGecko vs Solana RPC" right={mintAcc ? <span className="text-[10px] text-zinc-500">slot {mintAcc.slot.toLocaleString("en-US")}</span> : null}>
          <div className="overflow-hidden rounded-xl border border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-950/60 text-[11px] uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Field</th>
                  <th className="px-3 py-2 text-left font-medium">CoinGecko API</th>
                  <th className="px-3 py-2 text-left font-medium">Solana RPC (live)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                <AuthRow label="Mint authority" api={sec?.mintAuthority ?? null} rpc={mintAcc ? mintAcc.mintAuthority : undefined} />
                <AuthRow label="Freeze authority" api={sec?.freezeAuthority ?? null} rpc={mintAcc ? mintAcc.freezeAuthority : undefined} />
                <tr>
                  <td className="px-3 py-2 text-zinc-400">Supply</td>
                  <td className="px-3 py-2 font-mono text-zinc-300">–</td>
                  <td className="px-3 py-2 font-mono text-zinc-100">{mintAcc ? fmtNum(mintAcc.uiSupply) : "–"}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-zinc-400">Decimals</td>
                  <td className="px-3 py-2 font-mono text-zinc-300">{ov?.decimals ?? "–"}</td>
                  <td className="px-3 py-2 font-mono text-zinc-100">{mintAcc?.decimals ?? "–"}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-zinc-400">Program</td>
                  <td className="px-3 py-2 font-mono text-zinc-300">–</td>
                  <td className="px-3 py-2 font-mono text-zinc-100">{mintAcc?.program ?? "–"}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {mintErr && <p className="mt-2 text-xs text-amber-300">Solana RPC: {mintErr}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <Stat label="Holders" value={fmtNum(sec?.holderCount)} />
            <Stat label="Top 10 hold" value={sec?.distribution?.top_10 != null ? `${sec.distribution.top_10.toFixed(1)}%` : "–"} />
            <Stat label="GT Score" value={sec?.gtScore != null ? sec.gtScore.toFixed(1) : "–"} />
            <Stat label="Honeypot" value={sec ? String(sec.isHoneypot ?? "–") : "–"} />
          </dl>
          <WalletBalance mint={report.mint} symbol={symbol} />
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Top DEX pools">
          {report.pools.ok ? (
            report.pools.data.length ? (
              <ul className="divide-y divide-zinc-800">
                {report.pools.data.map((p) => (
                  <li key={p.address} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">{p.name}</p>
                      <p className="text-xs text-zinc-500">
                        {p.dex} · age {age(p.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm text-zinc-100">{fmtUsd(p.reserveUsd)}</p>
                      <p className="text-[11px] text-zinc-500">vol {fmtUsd(p.volume24h)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">No pools found.</p>
            )
          ) : (
            <Unavailable error={report.pools.error} />
          )}
        </Card>

        <Card title="Last 24h: buys vs sells">
          {report.trades.ok ? <Flow t={report.trades.data} /> : <Unavailable error={report.trades.error} />}
        </Card>
      </div>

      <Card title="Top holders" right={report.holders.ok ? <span className="text-[11px] text-zinc-500">top {report.holders.data.length}</span> : null}>
        {report.holders.ok ? <Holders holders={report.holders.data} /> : <Unavailable error={report.holders.error} />}
      </Card>

      <p className="text-center text-[11px] text-zinc-600">Fetched {new Date(report.fetchedAt).toLocaleString()} · data cached up to 60s</p>
    </div>
  );
}

function AuthRow({ label, api, rpc }: { label: string; api: string | null; rpc: string | null | undefined }) {
  const apiTxt = api === "no" ? "Revoked" : api === "yes" ? "Active" : api ?? "–";
  const rpcTxt = rpc === undefined ? "–" : rpc === null ? "Revoked" : short(rpc, 4);
  const tone = (t: string) => (t === "Revoked" ? "text-emerald-300" : t === "–" ? "text-zinc-500" : "text-amber-300");
  return (
    <tr>
      <td className="px-3 py-2 text-zinc-400">{label}</td>
      <td className={`px-3 py-2 font-mono ${tone(apiTxt)}`}>{apiTxt}</td>
      <td className={`px-3 py-2 font-mono ${tone(rpcTxt)}`} title={rpc ?? undefined}>
        {rpcTxt}
      </td>
    </tr>
  );
}

function Flow({ t }: { t: { count: number; buys: number; sells: number; buyVolumeUsd: number; sellVolumeUsd: number; capped: boolean } }) {
  const tot = t.buyVolumeUsd + t.sellVolumeUsd;
  const buyPct = tot > 0 ? (t.buyVolumeUsd / tot) * 100 : 50;
  if (!t.count) return <p className="text-sm text-zinc-500">No trades in the last 24h.</p>;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-zinc-800">
        <div className="bg-emerald-400" style={{ width: `${buyPct}%` }} />
        <div className="bg-rose-500" style={{ width: `${100 - buyPct}%` }} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat label="Buys" value={`${t.buys}`} sub={fmtUsd(t.buyVolumeUsd)} tone="up" />
        <Stat label="Sells" value={`${t.sells}`} sub={fmtUsd(t.sellVolumeUsd)} tone="down" />
      </div>
      <p className="mt-3 text-[11px] text-zinc-500">
        Based on the {t.count} most recent trades across all pools{t.capped ? " (latest 300 in the last 24h)" : ""}. Anomalous trades excluded.
      </p>
    </div>
  );
}

function Holders({ holders }: { holders: Holder[] }) {
  const [all, setAll] = useState(false);
  if (!holders.length) return <p className="text-sm text-zinc-500">No holder list yet. CoinGecko hasn&apos;t indexed holders for this token (common for brand-new tokens).</p>;
  const list = all ? holders : holders.slice(0, 10);
  const max = Math.max(...holders.map((h) => h.percentage ?? 0), 1);
  return (
    <div>
      <ul className="space-y-1.5">
        {list.map((h) => (
          <li key={h.address} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 text-sm">
            <span className="text-right font-mono text-xs text-zinc-500">#{h.rank}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <a href={`https://solscan.io/account/${h.address}`} target="_blank" rel="noreferrer" className="truncate font-mono text-xs text-zinc-300 hover:text-white">
                  {short(h.address, 6)}
                </a>
                {h.label && <span className="truncate rounded bg-zinc-800 px-1.5 text-[10px] text-zinc-400">{h.label}</span>}
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-zinc-800">
                <div className="h-1.5 rounded-full bg-violet-400/80" style={{ width: `${((h.percentage ?? 0) / max) * 100}%` }} />
              </div>
            </div>
            <span className="w-20 text-right font-mono text-xs text-zinc-200">{h.percentage != null ? `${h.percentage.toFixed(2)}%` : "–"}</span>
          </li>
        ))}
      </ul>
      {holders.length > 10 && (
        <button onClick={() => setAll(!all)} className="mt-3 text-xs text-zinc-400 hover:text-white">
          {all ? "Show top 10" : `Show all ${holders.length}`}
        </button>
      )}
      <p className="mt-3 text-[11px] text-zinc-500">Top wallets can include exchanges, liquidity pools and treasuries.</p>
    </div>
  );
}

function WalletBalance({ mint, symbol }: { mint: string; symbol: string }) {
  const { publicKey } = useWallet();
  const [bal, setBal] = useState<string | null>(null);
  useEffect(() => {
    if (!publicKey) return;
    let live = true;
    fetch(`/api/wallet-balance?owner=${publicKey}&mint=${mint}`)
      .then((r) => r.json())
      .then((j) => live && setBal(j.error ? "unavailable" : `${fmtNum(j.balance)} ${symbol}`))
      .catch(() => live && setBal("unavailable"));
    return () => {
      live = false;
    };
  }, [publicKey, mint, symbol]);
  if (!publicKey) return <p className="mt-4 text-xs text-zinc-500">Connect a wallet to see how much of this token you hold.</p>;
  return (
    <p className="mt-4 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-200">
      Your wallet {short(publicKey, 4)} holds <span className="font-mono font-semibold">{bal ?? "…"}</span>
    </p>
  );
}

function Footer() {
  return (
    <footer className="mt-12 flex flex-col items-center gap-1 text-center text-xs text-zinc-500">
      <p>
        Data by{" "}
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="font-medium text-emerald-300 hover:underline">
          CoinGecko API
        </a>{" "}
        · Mint account read live from Solana mainnet
      </p>
      <p className="text-zinc-600">Built for the Long Tail hackathon (CoinGecko API × Superteam), Dec 2026. Not financial advice.</p>
    </footer>
  );
}
