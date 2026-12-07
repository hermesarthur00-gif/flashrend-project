import { z } from "zod";
import { siteConfig } from "./site-config";
import { CRYPTO_ASSETS, CRYPTO_NETWORKS, DEFAULT_WALLETS, type Wallet } from "./crypto-wallets";

const bankSchema = z.object({
  id: z.string().trim().max(40),
  beneficiary: z.string().trim().max(120).default(""),
  iban: z.string().trim().max(64).default(""),
  swift: z.string().trim().max(20).default(""),
  bankName: z.string().trim().max(120).default(""),
  bankAddress: z.string().trim().max(200).default(""),
  country: z.string().trim().max(80).default(""),
});

const walletSchema = z.object({
  id: z.string().trim().max(40),
  asset: z.enum(Object.keys(CRYPTO_ASSETS) as [keyof typeof CRYPTO_ASSETS]),
  network: z.enum(Object.keys(CRYPTO_NETWORKS) as [keyof typeof CRYPTO_NETWORKS]),
  address: z.string().trim().max(120),
  active: z.boolean(),
});
export const MAX_WALLETS = 12;

/** Nombre maximum de comptes de dépôt affichés aux clients. */
export const MAX_BANKS = 5;

export const settingsSchema = z.object({
  contact: z.object({
    email: z.string().trim().email().default(siteConfig.contact.email),
    phone: z.string().trim().max(40).default(""),
    address: z.string().trim().max(200).default(""),
  }),
  legal: z.object({
    companyName: z.string().trim().max(120).default(""),
    legalForm: z.string().trim().max(80).default(""),
    shareCapital: z.string().trim().max(80).default(""),
    address: z.string().trim().max(200).default(""),
    registration: z.string().trim().max(120).default(""),
    vatNumber: z.string().trim().max(40).default(""),
    director: z.string().trim().max(120).default(""),
    host: z.string().trim().max(200).default(""),
    mediator: z.string().trim().max(200).default(""),
    lastUpdated: z.string().trim().max(40).default(siteConfig.legal.lastUpdated),
  }),
  /** Comptes en euros sur lesquels les clients déposent. Le premier est le compte principal. */
  banks: z.array(bankSchema).max(MAX_BANKS),
  /** Adresses crypto sur lesquelles les clients peuvent payer. */
  wallets: z.array(walletSchema).max(MAX_WALLETS),
  money: z.object({
    managementFee: z.string().trim().max(80).default(""),
    depositFee: z.string().trim().max(80).default(""),
    withdrawalFee: z.coerce.number().min(0).max(1000).default(0),
    depositMin: z.coerce.number().min(0).max(100000).default(50),
    withdrawalMin: z.coerce.number().min(0).max(100000).default(20),
    eurUsdRate: z.coerce.number().min(0.1).max(10).default(1.08),
    depositDelayStandard: z.string().trim().max(80).default("1 à 3 jours ouvrés"),
    depositDelayInstant: z.string().trim().max(80).default("quelques minutes à quelques heures"),
    investMin: z.coerce.number().min(0).max(100000).default(10),
    withdrawalDelay: z.string().trim().max(80).default(""),
    kycDelay: z.string().trim().max(80).default(""),
  }),
});

export type Settings = z.infer<typeof settingsSchema>;
export type BankDetails = Settings["banks"][number];

const emptyBank = { beneficiary: "", iban: "", swift: "", bankName: "", bankAddress: "", country: "" };

export const DEFAULT_SETTINGS: Settings = {
  contact: { email: siteConfig.contact.email, phone: "", address: "" },
  legal: { companyName: "", legalForm: "", shareCapital: "", address: "", registration: "", vatNumber: "", director: "", host: "", mediator: "", lastUpdated: siteConfig.legal.lastUpdated },
  banks: [],
  wallets: DEFAULT_WALLETS,
  money: { managementFee: "", depositFee: "", withdrawalFee: 0, depositMin: 50, withdrawalMin: 20, eurUsdRate: 1.08, depositDelayStandard: "1 à 3 jours ouvrés", depositDelayInstant: "quelques minutes à quelques heures", investMin: 10, withdrawalDelay: "", kycDelay: "" },
};

/** Fusionne une valeur stockée avec les valeurs par défaut (champs ajoutés plus tard). */
export function mergeSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Partial<Settings> & { bank?: { EUR?: Partial<BankDetails> } };
  const d = DEFAULT_SETTINGS;
  // Ancien format : un seul compte EUR, repris comme compte principal.
  const legacy = r.bank?.EUR?.iban ? [{ id: "principal", ...r.bank.EUR }] : [];
  const banks = (Array.isArray(r.banks) ? r.banks : legacy)
    .filter((b) => b && typeof b === "object" && b.id)
    .slice(0, MAX_BANKS)
    .map((b) => ({ ...emptyBank, ...b }) as BankDetails);
  return {
    contact: { ...d.contact, ...r.contact },
    legal: { ...d.legal, ...r.legal },
    banks,
    wallets: Array.isArray(r.wallets) ? (r.wallets.filter((w) => w && w.id && w.address && w.asset in CRYPTO_ASSETS && w.network in CRYPTO_NETWORKS).slice(0, MAX_WALLETS) as Wallet[]) : DEFAULT_WALLETS,
    money: { ...d.money, ...r.money },
  };
}

/** Texte de remplacement visible tant que l'admin n'a pas renseigné le champ. */
export const orPlaceholder = (value: string, placeholder: string) => (value.trim() ? value : placeholder);

/** Phrase de frais affichée sur le site public. */
export function feesSentence(s: Settings) {
  const parts: string[] = [];
  if (s.money.managementFee) parts.push(`Frais de gestion : ${s.money.managementFee}`);
  if (s.money.depositFee) parts.push(`frais de dépôt : ${s.money.depositFee}`);
  parts.push(`frais de retrait : ${s.money.withdrawalFee > 0 ? `${s.money.withdrawalFee.toLocaleString("fr-FR")} $` : "aucun"}`);
  const t = parts.join(", ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
