import { Suspense } from "react";
import { Checker } from "@/components/Checker";

async function WithMint({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const { mint } = await searchParams;
  return <Checker key={mint ?? ""} initialMint={typeof mint === "string" ? mint : undefined} />;
}

export default function Page({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  return (
    <Suspense fallback={<Checker />}>
      <WithMint searchParams={searchParams} />
    </Suspense>
  );
}
