import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";

export const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

let conn: Connection | null = null;
export function connection() {
  if (!conn) conn = new Connection(RPC_URL, "confirmed");
  return conn;
}

export function isValidMint(s: string) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false;
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}
