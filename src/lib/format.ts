export function fmtUsd(n: number | null | undefined, opts: { price?: boolean } = {}) {
  if (n == null || !Number.isFinite(n)) return "–";
  if (opts.price) {
    if (n === 0) return "$0";
    if (n < 0.0001) {
      const s = n.toExponential(3);
      return `$${s}`;
    }
    if (n < 1) return `$${n.toPrecision(4)}`;
    return `$${n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 4 : 2 })}`;
  }
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}
export function fmtNum(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
}
export function fmtPct(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "–";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}
export function short(a: string, n = 4) {
  return a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a;
}
export function age(iso: string | null) {
  if (!iso) return "–";
  const ms = Date.now() - Date.parse(iso);
  const d = ms / 864e5;
  if (d >= 365) return `${(d / 365).toFixed(1)}y`;
  if (d >= 1) return `${Math.floor(d)}d`;
  const h = ms / 36e5;
  return h >= 1 ? `${Math.floor(h)}h` : `${Math.max(1, Math.floor(ms / 6e4))}m`;
}
