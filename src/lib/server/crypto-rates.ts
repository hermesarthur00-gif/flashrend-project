import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CRYPTO_ASSETS, type CryptoAsset, type CryptoRates } from "../crypto-wallets";

export const CRYPTO_RATES_TAG = "crypto-rates";

async function fetchRates(): Promise<CryptoRates> {
  const ids = Object.values(CRYPTO_ASSETS).map((a) => a.coingeckoId);
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=eur`, { headers, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
  const data = (await res.json()) as Record<string, { eur?: number }>;
  const rates: CryptoRates["rates"] = {};
  for (const [sym, a] of Object.entries(CRYPTO_ASSETS)) {
    const eur = data[a.coingeckoId]?.eur;
    if (eur && eur > 0) rates[sym as CryptoAsset] = eur;
  }
  return { rates, at: new Date().toISOString() };
}

/** Cours en euros des cryptos acceptées, mis en cache 60 secondes. */
export async function getCryptoRates(): Promise<CryptoRates> {
  "use cache";
  cacheTag(CRYPTO_RATES_TAG);
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  try {
    return await fetchRates();
  } catch (e) {
    console.warn("[crypto] Cours indisponibles.", e instanceof Error ? e.message : e);
    return { rates: {}, at: null };
  }
}
