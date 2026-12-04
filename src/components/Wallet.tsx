"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { short } from "@/lib/format";

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toBase58(): string } | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toBase58(): string } }>;
  disconnect(): Promise<void>;
};

function getProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { phantom?: { solana?: PhantomProvider }; solana?: PhantomProvider };
  return w.phantom?.solana ?? (w.solana?.isPhantom ? w.solana : null);
}

const Ctx = createContext<{ publicKey: string | null; connect(): Promise<void>; disconnect(): Promise<void>; hasProvider: boolean }>({
  publicKey: null,
  connect: async () => {},
  disconnect: async () => {},
  hasProvider: false,
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [publicKey, setPk] = useState<string | null>(null);
  const [hasProvider, setHas] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      const p = getProvider();
      setHas(!!p);
      p?.connect({ onlyIfTrusted: true }).then((r) => setPk(r.publicKey.toBase58())).catch(() => {});
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const connect = useCallback(async () => {
    const p = getProvider();
    if (!p) {
      window.open("https://phantom.app/", "_blank", "noopener");
      return;
    }
    const r = await p.connect();
    setPk(r.publicKey.toBase58());
  }, []);
  const disconnect = useCallback(async () => {
    await getProvider()?.disconnect();
    setPk(null);
  }, []);

  return <Ctx.Provider value={{ publicKey, connect, disconnect, hasProvider }}>{children}</Ctx.Provider>;
}

export const useWallet = () => useContext(Ctx);

export function WalletButton() {
  const { publicKey, connect, disconnect, hasProvider } = useWallet();
  return publicKey ? (
    <button onClick={() => void disconnect()} className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-3 py-2 font-mono text-xs text-violet-200 hover:bg-violet-500/20">
      ● {short(publicKey, 4)}
    </button>
  ) : (
    <button onClick={() => void connect().catch(() => {})} className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500">
      {hasProvider ? "Connect Phantom" : "Get Phantom"}
    </button>
  );
}
