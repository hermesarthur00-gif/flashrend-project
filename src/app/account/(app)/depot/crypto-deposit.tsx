"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import QRCode from "qrcode";
import { IconAlertTriangle, IconCamera, IconCheck, IconCircleCheck, IconCopy, IconRefresh } from "@tabler/icons-react";
import { toast } from "sonner";
import { Alert, Card } from "@/components/app/primitives";
import { Field } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { CRYPTO_ASSETS, CRYPTO_NETWORKS, NETWORKS_BY_ASSET, formatCrypto, type CryptoAsset, type CryptoRates, type Wallet } from "@/lib/crypto-wallets";
import { cn, formatEUR } from "@/lib/utils";
import { refreshCryptoRates, submitCryptoDeposit } from "./actions";
import { Head, prepare } from "./flow-ui";

const parse = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
const fmtInput = (n: number, d: number) => (n > 0 ? String(Number(n.toFixed(d))).replace(".", ",") : "");

function since(iso: string | null, now: number) {
  if (!iso) return "";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return s < 60 ? `il y a ${s} s` : `il y a ${Math.round(s / 60)} min`;
}

function TokenDot({ asset, size = 40 }: { asset: CryptoAsset; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-black text-white" style={{ width: size, height: size, background: CRYPTO_ASSETS[asset].color, fontSize: size * 0.3 }}>
      {asset === "BTC" ? "₿" : asset === "USDT" ? "₮" : "$"}
    </span>
  );
}

function Qr({ value }: { value: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111110", light: "#00000000" } }).then(setSvg, () => setSvg(""));
  }, [value]);
  return <div aria-hidden className="size-full [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Paiement en crypto : choix de l'actif et du réseau, adresse, convertisseur en euros, puis déclaration avec preuve. */
export function CryptoDeposit({ wallets, initialRates, min, onBack }: { wallets: Wallet[]; initialRates: CryptoRates; min: number; onBack: () => void }) {
  const assets = useMemo(() => (Object.keys(CRYPTO_ASSETS) as CryptoAsset[]).filter((a) => wallets.some((w) => w.asset === a)), [wallets]);
  const [asset, setAsset] = useState<CryptoAsset>(assets[0]);
  const networks = NETWORKS_BY_ASSET[asset].filter((n) => wallets.some((w) => w.asset === asset && w.network === n));
  const [network, setNetwork] = useState(networks[0]);
  const wallet = wallets.find((w) => w.asset === asset && w.network === network) ?? wallets.find((w) => w.asset === asset)!;
  const net = CRYPTO_NETWORKS[wallet.network];

  const [rates, setRates] = useState(initialRates);
  const [now, setNow] = useState(() => Date.now());
  const rate = rates.rates[asset];
  const dec = CRYPTO_ASSETS[asset].decimals === 8 ? 8 : 2;

  const [cryptoRaw, setCryptoRaw] = useState("");
  const [eurRaw, setEurRaw] = useState("");
  const [lead, setLead] = useState<"crypto" | "eur">("crypto");
  const cryptoAmount = lead === "crypto" ? parse(cryptoRaw) : rate ? parse(eurRaw) / rate : 0;
  const eur = lead === "eur" ? parse(eurRaw) : rate ? parse(cryptoRaw) * rate : 0;
  const tooLow = eur > 0 && eur < min;

  const [step, setStep] = useState<2 | 3>(2);
  const [copied, setCopied] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  // Cours actualisés chaque minute, horloge chaque seconde pour « mis à jour il y a… ».
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const r = setInterval(() => refreshCryptoRates().then(setRates, () => {}), 60_000);
    return () => {
      clearInterval(t);
      clearInterval(r);
    };
  }, []);

  // Le champ saisi reste fixe, l'autre suit le cours.
  const cryptoShown = lead === "crypto" ? cryptoRaw : fmtInput(cryptoAmount, dec);
  const eurShown = lead === "eur" ? eurRaw : fmtInput(eur, 2);

  const pickAsset = (a: CryptoAsset) => {
    setAsset(a);
    setNetwork(NETWORKS_BY_ASSET[a].find((n) => wallets.some((w) => w.asset === a && w.network === n))!);
    setCryptoRaw("");
    setEurRaw("");
    setCopied(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopied(true);
      toast.success("Adresse copiée");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Copie impossible sur cet appareil. Sélectionnez l'adresse pour la copier.");
    }
  };

  if (step === 2)
    return (
      <>
        <Head title="Payer en crypto" onBack={onBack} step={2} />
        <div className="flex flex-col gap-5 px-4 pt-1 pb-6 lg:px-0">
          <div className="flex flex-col gap-2">
            <span className="text-label">Crypto</span>
            <div role="radiogroup" aria-label="Crypto" className="grid grid-cols-3 gap-2">
              {assets.map((a) => {
                const on = a === asset;
                return (
                  <button key={a} type="button" role="radio" aria-checked={on} onClick={() => pickAsset(a)} className={cn("flex flex-col items-center gap-1.5 rounded-lg border-2 px-2 py-3 transition-colors", on ? "border-ink bg-flash-soft" : "border-line bg-surface-raised hover:border-line-strong")}>
                    <TokenDot asset={a} size={36} />
                    <span className="font-bold">{a}</span>
                    <span className="text-caption -mt-1 text-ink-muted">{CRYPTO_ASSETS[a].name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-label">Réseau</span>
            <div role="radiogroup" aria-label="Réseau" className="flex flex-wrap gap-2">
              {networks.map((n) => {
                const on = n === wallet.network;
                return (
                  <button key={n} type="button" role="radio" aria-checked={on} onClick={() => setNetwork(n)} className={cn("flex items-center gap-2 rounded-full border-2 py-2 pr-4 pl-3 text-sm font-bold transition-colors", on ? "border-ink bg-ink text-ink-inverse" : "border-line bg-surface-raised hover:border-line-strong")}>
                    <span className={cn("size-2 rounded-full", on ? "bg-flash" : "bg-ink/25")} />
                    {CRYPTO_NETWORKS[n].label}
                    <span className={cn("font-medium", on ? "opacity-70" : "text-ink-muted")}>{CRYPTO_NETWORKS[n].chain}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-3 rounded-lg border-2 border-warning bg-warning-soft p-3.5">
            <IconAlertTriangle size={22} stroke={1.75} className="mt-0.5 shrink-0 text-warning" />
            <p className="m-0 text-sm">
              Envoyez uniquement des <b>{asset}</b> sur le réseau <b>{net.label === net.chain ? net.chain : `${net.chain} (${net.label})`}</b>. Une autre crypto ou un autre réseau entraîne la perte définitive des fonds.
            </p>
          </div>

          <Card key={wallet.id} className="fx-field flex flex-col items-center gap-4 text-center">
            <div className="flex items-center gap-2 text-sm font-bold">
              <TokenDot asset={asset} size={24} /> Adresse {asset} · {net.label}
            </div>
            <div className="relative size-44 rounded-lg bg-white p-3 shadow-[0_0_0_1px_var(--line)]">
              <Qr value={wallet.address} />
            </div>
            <p className="m-0 w-full rounded-md bg-surface-sunken px-3 py-2.5 font-mono text-[15px] leading-6 font-semibold break-all select-all">{wallet.address}</p>
            <Button size="lg" block onClick={copy} variant={copied ? "dark" : "primary"}>
              {copied ? <IconCheck size={20} stroke={2.2} /> : <IconCopy size={20} stroke={1.9} />}
              {copied ? "Adresse copiée" : "Copier l'adresse"}
            </Button>
          </Card>

          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label">Convertisseur</span>
              <button type="button" onClick={() => refreshCryptoRates().then(setRates, () => {})} className="flex items-center gap-1 text-[13px] text-ink-muted hover:text-ink">
                <IconRefresh size={14} stroke={2} /> {rate ? `1 ${asset} ≈ ${formatEUR(rate)} · ${since(rates.at, now)}` : "Cours indisponible"}
              </button>
            </div>
            <label className="flex items-baseline gap-2 border-b-2 border-ink pb-1">
              <input inputMode="decimal" autoComplete="off" placeholder="0" aria-label={`Montant en ${asset}`} value={cryptoShown} onChange={(e) => (setLead("crypto"), setCryptoRaw(e.target.value.replace(/[^\d.,\s]/g, "")))} className="text-amount-lg w-full min-w-0 bg-transparent outline-none placeholder:text-ink-muted/50" />
              <span className="text-h3 font-bold">{asset}</span>
            </label>
            <span className="text-center text-sm text-ink-muted">≈</span>
            <label className="flex items-baseline gap-2 border-b-2 border-line-strong pb-1">
              <input inputMode="decimal" autoComplete="off" placeholder="0" aria-label="Montant en euros" value={eurShown} onChange={(e) => (setLead("eur"), setEurRaw(e.target.value.replace(/[^\d.,\s]/g, "")))} className="text-amount-lg w-full min-w-0 bg-transparent outline-none placeholder:text-ink-muted/50" />
              <span className="text-h3 font-bold text-ink-muted">€</span>
            </label>
            <p className={cn("m-0 text-sm", tooLow ? "text-down" : "text-ink-muted")}>
              Minimum {formatEUR(min)}
              {rate ? ` (environ ${formatCrypto(min / rate, asset)})` : ""}. Le cours est figé au moment où vous déclarez le paiement : c&apos;est lui qui sert au crédit.
            </p>
          </Card>

          <Button size="lg" block disabled={!rate || !cryptoAmount || tooLow} onClick={() => setStep(3)}>
            J&apos;ai envoyé les fonds
          </Button>
        </div>
      </>
    );

  return (
    <>
      <Head title="Déclarer le paiement" onBack={() => setStep(2)} step={3} />
      <form
        className="flex flex-col gap-5 px-4 pt-2 pb-6 lg:px-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (!proof) return toast.error("Ajoutez la preuve du paiement.");
          start(async () => {
            const fd = new FormData();
            fd.set("walletId", wallet.id);
            fd.set("cryptoAmount", String(cryptoAmount));
            fd.set("txHash", txHash);
            fd.set("proof", proof);
            const res = await submitCryptoDeposit(fd);
            if (res?.error) toast.error(res.error);
          });
        }}
      >
        <Card className="flex items-center gap-3.5">
          <TokenDot asset={asset} size={48} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-caption text-ink-muted">Vous avez envoyé · {net.label}</span>
            <span className="text-h3 font-bold tabular-nums">{formatCrypto(cryptoAmount, asset)}</span>
            <span className="text-sm text-ink-muted">≈ {formatEUR(eur)} au cours actuel</span>
          </div>
          <button type="button" onClick={() => setStep(2)} className="text-sm font-semibold underline underline-offset-2">
            Modifier
          </button>
        </Card>

        <Field label="Hash de la transaction (facultatif)" placeholder="ex. 0x5c…e91a" value={txHash} onChange={(e) => setTxHash(e.target.value.trim())} spellCheck={false} autoComplete="off" hint="Copiez-le depuis votre wallet : la vérification est plus rapide." />

        <div className="flex flex-col gap-2">
          <span className="text-label">Preuve du paiement</span>
          <label className={cn("relative flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg p-4 text-center", proof ? "bg-band text-on-band" : "border-2 border-dashed border-line-strong bg-surface-raised")}>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setBusy(true);
                const ready = await prepare(f);
                setBusy(false);
                if (ready.size > 4 * 1024 * 1024) return toast.error("Fichier trop lourd (4 Mo maximum). Une capture d'écran suffit.");
                setProof(ready);
              }}
            />
            {proof ? (
              <>
                <IconCircleCheck size={28} stroke={1.75} className="text-flash" />
                <span className="text-sm font-bold">Preuve ajoutée</span>
                <span className="text-caption max-w-[90%] truncate opacity-75">{proof.name} · touchez pour changer</span>
              </>
            ) : (
              <>
                <span className="grid size-11 place-items-center rounded-md bg-flash text-on-flash">
                  <IconCamera size={22} stroke={1.75} />
                </span>
                <span className="text-sm font-bold">{busy ? "Préparation…" : "Ajouter la preuve"}</span>
                <span className="text-caption text-ink-muted">Capture d&apos;écran de la transaction dans votre wallet</span>
              </>
            )}
          </label>
        </div>
        <Alert tone="info" title="Cours figé à l'envoi de ce formulaire">
          Votre dépôt est converti en euros au cours du moment de votre déclaration. Après vérification de la réception, votre solde est crédité de ce montant, et vous êtes prévenu par notification et par e-mail.
        </Alert>
        <Button type="submit" size="lg" block disabled={pending || busy || !proof}>
          {pending ? "Envoi…" : "Envoyer pour vérification"}
        </Button>
      </form>
    </>
  );
}
