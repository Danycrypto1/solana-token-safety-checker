import { PublicKey } from "@solana/web3.js";
import { connection, isValidMint } from "@/lib/solana";


/** Balance of `mint` held by `owner` (the connected wallet), read from Solana RPC. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const owner = u.searchParams.get("owner") ?? "";
  const mint = u.searchParams.get("mint") ?? "";
  if (!isValidMint(owner) || !isValidMint(mint)) return Response.json({ error: "Invalid address" }, { status: 400 });
  try {
    const r = await connection().getParsedTokenAccountsByOwner(new PublicKey(owner), { mint: new PublicKey(mint) });
    let ui = 0;
    for (const a of r.value) {
      const amt = (a.account.data as { parsed: { info: { tokenAmount: { uiAmount: number | null } } } }).parsed.info.tokenAmount.uiAmount;
      ui += amt ?? 0;
    }
    return Response.json({ owner, mint, balance: ui, accounts: r.value.length });
  } catch {
    return Response.json({ error: "Could not read wallet balance from Solana RPC" }, { status: 502 });
  }
}
