import { connection } from "next/server";
import { cg, CgError } from "@/lib/coingecko";


/* eslint-disable @typescript-eslint/no-explicit-any */
/** Picks a base token from Solana's newest pools, for demoing a fresh, riskier token. */
export async function GET() {
  await connection(); // always run at request time
  try {
    const r = await cg<any>("/onchain/networks/solana/new_pools?include=base_token");
    const SKIP = new Set(["So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
    const tokens = (r.data ?? [])
      .map((p: any) => p.relationships?.base_token?.data?.id?.replace(/^solana_/, ""))
      .filter((a: string | undefined) => a && !SKIP.has(a));
    if (!tokens.length) return Response.json({ error: "No new pools right now" }, { status: 404 });
    return Response.json({ mint: tokens[0], candidates: tokens.slice(0, 5) });
  } catch (e) {
    const status = e instanceof CgError ? e.status : 500;
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status });
  }
}
