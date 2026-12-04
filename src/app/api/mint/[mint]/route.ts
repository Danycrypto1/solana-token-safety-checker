import { PublicKey } from "@solana/web3.js";
import { connection, isValidMint } from "@/lib/solana";
import type { MintReport } from "@/lib/types";


const PROGRAMS: Record<string, string> = {
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: "SPL Token",
  TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb: "Token-2022",
};

/** Reads the mint account straight from Solana mainnet (independent of CoinGecko). */
export async function GET(_req: Request, ctx: { params: Promise<{ mint: string }> }) {
  const { mint } = await ctx.params;
  if (!isValidMint(mint)) return Response.json({ error: "Invalid Solana address" }, { status: 400 });
  try {
    const res = await connection().getParsedAccountInfo(new PublicKey(mint), "confirmed");
    const acc = res.value;
    if (!acc) return Response.json({ error: "No account at this address on Solana mainnet" }, { status: 404 });
    const data = acc.data as { parsed?: { type?: string; info?: Record<string, unknown> } } | Buffer;
    const parsed = !Buffer.isBuffer(data) ? data.parsed : undefined;
    if (!parsed || parsed.type !== "mint" || !parsed.info) {
      return Response.json({ error: "This account is not a token mint" }, { status: 422 });
    }
    const info = parsed.info as {
      decimals: number; supply: string; mintAuthority: string | null; freezeAuthority: string | null; isInitialized: boolean;
    };
    const report: MintReport = {
      program: PROGRAMS[acc.owner.toBase58()] ?? acc.owner.toBase58(),
      decimals: info.decimals,
      supply: info.supply,
      uiSupply: Number(info.supply) / 10 ** info.decimals,
      mintAuthority: info.mintAuthority ?? null,
      freezeAuthority: info.freezeAuthority ?? null,
      isInitialized: info.isInitialized,
      slot: Number(res.context.slot),
    };
    return Response.json(report);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "RPC error";
    const status = /429/.test(msg) ? 429 : 502;
    return Response.json({ error: status === 429 ? "Solana RPC rate limited, try again shortly" : "Solana RPC request failed" }, { status });
  }
}
