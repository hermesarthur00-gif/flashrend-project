/** Paiements en crypto : actifs, réseaux, explorateurs et contrôle des adresses (partagé client et serveur). */

export const CRYPTO_ASSETS = {
  USDT: { name: "Tether", coingeckoId: "tether", decimals: 2, color: "#26A17B" },
  USDC: { name: "USD Coin", coingeckoId: "usd-coin", decimals: 2, color: "#2775CA" },
  BTC: { name: "Bitcoin", coingeckoId: "bitcoin", decimals: 8, color: "#F7931A" },
} as const;
export type CryptoAsset = keyof typeof CRYPTO_ASSETS;

export const CRYPTO_NETWORKS = {
  TRC20: { label: "TRC20", chain: "Tron", explorer: (h: string) => `https://tronscan.org/#/transaction/${h}`, address: /^T[1-9A-HJ-NP-Za-km-z]{33}$/ },
  BEP20: { label: "BEP20", chain: "BNB Smart Chain", explorer: (h: string) => `https://bscscan.com/tx/${h}`, address: /^0x[0-9a-fA-F]{40}$/ },
  ERC20: { label: "ERC20", chain: "Ethereum", explorer: (h: string) => `https://etherscan.io/tx/${h}`, address: /^0x[0-9a-fA-F]{40}$/ },
  BTC: { label: "Bitcoin", chain: "Bitcoin", explorer: (h: string) => `https://mempool.space/tx/${h}`, address: /^(bc1[02-9ac-hj-np-z]{25,87}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/ },
} as const;
export type CryptoNetwork = keyof typeof CRYPTO_NETWORKS;

/** Réseaux possibles pour chaque actif. */
export const NETWORKS_BY_ASSET: Record<CryptoAsset, CryptoNetwork[]> = {
  USDT: ["TRC20", "BEP20", "ERC20"],
  USDC: ["ERC20", "BEP20", "TRC20"],
  BTC: ["BTC"],
};

export type Wallet = { id: string; asset: CryptoAsset; network: CryptoNetwork; address: string; active: boolean };
export type CryptoRates = { rates: Partial<Record<CryptoAsset, number>>; at: string | null };

export const isCryptoAsset = (v: unknown): v is CryptoAsset => typeof v === "string" && v in CRYPTO_ASSETS;
export const isCryptoNetwork = (v: unknown): v is CryptoNetwork => typeof v === "string" && v in CRYPTO_NETWORKS;

export function validAddress(network: CryptoNetwork, address: string) {
  return CRYPTO_NETWORKS[network].address.test(address.trim());
}

/** Libellé court : « USDT · TRC20 », « BTC · Bitcoin ». */
export const walletLabel = (asset: string, network: string) => `${asset} · ${isCryptoNetwork(network) ? CRYPTO_NETWORKS[network].label : network}`;

/** Montant crypto lisible en français, sans zéros inutiles. */
export function formatCrypto(amount: number, asset: string) {
  const max = isCryptoAsset(asset) ? (CRYPTO_ASSETS[asset].decimals === 8 ? 8 : 4) : 8;
  return `${amount.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: max })} ${asset}`;
}

export const maskAddress = (a: string) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a);

/** Adresses fournies par FlashRend (reprises par défaut dans les réglages). */
export const DEFAULT_WALLETS: Wallet[] = [
  { id: "usdt-trc20", asset: "USDT", network: "TRC20", address: "TXY5NJaPMhGup7Hv4FXng979eJQZ7AmDJU", active: true },
  { id: "usdt-bep20", asset: "USDT", network: "BEP20", address: "0x97CcdaC82F44452Bb9FA252295aaD89B8E700D07", active: true },
  { id: "usdt-erc20", asset: "USDT", network: "ERC20", address: "0x97CcdaC82F44452Bb9FA252295aaD89B8E700D07", active: true },
  { id: "usdc-erc20", asset: "USDC", network: "ERC20", address: "0x97CcdaC82F44452Bb9FA252295aaD89B8E700D07", active: true },
  { id: "btc", asset: "BTC", network: "BTC", address: "bc1q7hjhqul96fw628867eu3weg0kup5x50plxj4s9", active: true },
];
