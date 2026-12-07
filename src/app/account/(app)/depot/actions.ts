"use server";
import { redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/server/session";
import { db } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { notify, notifyAdmins } from "@/lib/server/notify";
import { uploadPrivate } from "@/lib/server/uploads";
import { formatMoney, formatEUR } from "@/lib/utils";
import { getCryptoRates } from "@/lib/server/crypto-rates";
import { formatCrypto, walletLabel, type CryptoRates } from "@/lib/crypto-wallets";

const METHOD_LABEL = { STANDARD: "virement classique", INSTANT: "virement instantané" } as const;

/** Le client déclare son virement : mode, devise, montant et preuve. */
export async function submitDeposit(form: FormData): Promise<{ error?: string }> {
  const user = await requireOnboardedUser();
  if (user.kycStatus !== "APPROVED") return { error: "Votre identité doit être vérifiée avant un dépôt." };
  const method = form.get("method") === "INSTANT" ? "INSTANT" : "STANDARD";
  const currency = "EUR" as const;
  const amount = Math.round(Number(String(form.get("amount") ?? "").replace(/\s/g, "").replace(",", ".")) * 100) / 100;
  const proof = form.get("proof");

  const settings = await getSettings();
  const banks = settings.banks.filter((b) => b.iban);
  if (banks.length === 0) return { error: "Les coordonnées bancaires ne sont pas encore disponibles." };
  const bank = banks.find((b) => b.id === String(form.get("bankId") ?? "")) ?? banks[0];
  const bankLabel = `${[bank.bankName, bank.country].filter(Boolean).join(", ") || "compte"} (${bank.iban.slice(0, 4)} •••• ${bank.iban.slice(-4)})`;
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Indiquez le montant viré." };
  if (amount < settings.money.depositMin) return { error: `Le dépôt minimum est de ${formatEUR(settings.money.depositMin)}.` };
  if (!(proof instanceof File) || proof.size === 0) return { error: "Ajoutez la preuve du virement." };

  const open = await db.deposit.count({ where: { userId: user.id, status: "ANNOUNCED" } });
  if (open >= 3) return { error: "Vous avez déjà 3 dépôts en vérification. Patientez jusqu'à leur traitement." };

  let proofId: string;
  try {
    proofId = await uploadPrivate(proof, `preuves/${user.id}`);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Envoi de la preuve impossible." };
  }

  const deposit = await db.$transaction(async (tx) => {
    const d = await tx.deposit.create({ data: { userId: user.id, reference: user.reference!, currency, method, declaredAmount: amount, proofId } });
    await tx.activity.create({ data: { userId: user.id, type: "DEPOSIT", title: "Dépôt en vérification", subtitle: `${formatMoney(amount, currency)} · ${METHOD_LABEL[method]} · réf. ${user.reference}`, pending: true, href: `/account/depot/${d.id}` } });
    return d;
  });

  const delay = method === "INSTANT" ? settings.money.depositDelayInstant : settings.money.depositDelayStandard;
  await notify(user.id, { kind: "deposit", title: "Dépôt reçu, vérification en cours", body: `${formatMoney(amount, currency)} par ${METHOD_LABEL[method]}. Délai indicatif : ${delay}.`, url: `/account/depot/${deposit.id}` });
  await notifyAdmins({
    title: `Nouveau dépôt à vérifier : ${formatMoney(amount, currency)}`,
    lines: [`${user.firstName ?? ""} ${user.lastName ?? ""} (${user.email}) déclare un ${METHOD_LABEL[method]} de ${formatMoney(amount, currency)}.`, `Référence : ${user.reference}.`, `Compte utilisé : ${bankLabel}.`, "La preuve du virement est jointe au dépôt dans l'admin."],
    path: `/admin/depots?id=${deposit.id}`,
    cta: "Vérifier le dépôt",
  });
  redirect(`/account/depot/${deposit.id}`);
}

/** Cours actuels pour le convertisseur (actualisés côté client chaque minute). */
export async function refreshCryptoRates(): Promise<CryptoRates> {
  await requireOnboardedUser();
  return getCryptoRates();
}

/**
 * Le client déclare un paiement crypto : actif, réseau, montant envoyé, preuve.
 * Le cours en euros est relu côté serveur et figé : c'est lui qui sert au crédit (montant reçu × cours).
 */
export async function submitCryptoDeposit(form: FormData): Promise<{ error?: string }> {
  const user = await requireOnboardedUser();
  if (user.kycStatus !== "APPROVED") return { error: "Votre identité doit être vérifiée avant un dépôt." };
  const settings = await getSettings();
  const wallet = settings.wallets.find((w) => w.active && w.id === String(form.get("walletId") ?? ""));
  if (!wallet) return { error: "Cette adresse n'est plus disponible. Rechargez la page." };
  const cryptoAmount = Number(String(form.get("cryptoAmount") ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(cryptoAmount) || cryptoAmount <= 0) return { error: "Indiquez le montant envoyé." };
  const txHash = String(form.get("txHash") ?? "").trim().slice(0, 140) || null;
  const proof = form.get("proof");
  if (!(proof instanceof File) || proof.size === 0) return { error: "Ajoutez la preuve du paiement." };

  const { rates } = await getCryptoRates();
  const rate = rates[wallet.asset];
  if (!rate) return { error: "Le cours est momentanément indisponible. Réessayez dans une minute." };
  const eur = Math.round(cryptoAmount * rate * 100) / 100;
  if (eur < settings.money.depositMin) return { error: `Le dépôt minimum est de ${formatEUR(settings.money.depositMin)} (environ ${formatCrypto(settings.money.depositMin / rate, wallet.asset)}).` };

  const open = await db.deposit.count({ where: { userId: user.id, status: "ANNOUNCED" } });
  if (open >= 3) return { error: "Vous avez déjà 3 dépôts en vérification. Patientez jusqu'à leur traitement." };

  let proofId: string;
  try {
    proofId = await uploadPrivate(proof, `preuves/${user.id}`);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Envoi de la preuve impossible." };
  }

  const label = walletLabel(wallet.asset, wallet.network);
  const deposit = await db.$transaction(async (tx) => {
    const d = await tx.deposit.create({
      data: { userId: user.id, reference: user.reference!, currency: "EUR", method: "CRYPTO", declaredAmount: eur, proofId, cryptoAsset: wallet.asset, cryptoNetwork: wallet.network, cryptoAddress: wallet.address, cryptoAmount, cryptoRateEur: rate, txHash },
    });
    await tx.activity.create({ data: { userId: user.id, type: "DEPOSIT", title: "Dépôt en vérification", subtitle: `${formatCrypto(cryptoAmount, wallet.asset)} (${formatEUR(eur)}) · ${label} · réf. ${user.reference}`, pending: true, href: `/account/depot/${d.id}` } });
    return d;
  });

  await notify(user.id, { kind: "deposit", title: "Paiement crypto reçu, vérification en cours", body: `${formatCrypto(cryptoAmount, wallet.asset)} sur ${label}, soit ${formatEUR(eur)} au cours figé de votre déclaration.`, url: `/account/depot/${deposit.id}` });
  await notifyAdmins({
    title: `Nouveau dépôt crypto à vérifier : ${formatCrypto(cryptoAmount, wallet.asset)}`,
    lines: [
      `${user.firstName ?? ""} ${user.lastName ?? ""} (${user.email}) déclare ${formatCrypto(cryptoAmount, wallet.asset)} sur ${label}.`,
      `Cours figé : 1 ${wallet.asset} = ${formatEUR(rate)}, soit ${formatEUR(eur)} à créditer.`,
      txHash ? `Transaction : ${txHash}` : "Pas de hash de transaction indiqué.",
      `Référence : ${user.reference}. La preuve est jointe au dépôt dans l'admin.`,
    ],
    path: `/admin/depots?id=${deposit.id}`,
    cta: "Vérifier le dépôt",
  });
  redirect(`/account/depot/${deposit.id}`);
}
