"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ActionForm } from "@/components/admin/action-form";
import { Panel } from "@/components/admin/ui";
import { Field, OtpInput, SubmitButton } from "@/components/app/form";
import { Alert, Badge } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { maskEmail } from "@/components/account/auth-ui";
import { MAX_BANKS, type BankDetails } from "@/lib/settings-schema";
import { cn } from "@/lib/utils";
import { confirmBankChange, confirmWalletChange, requestBankChange, requestWalletChange, saveSettings, setRole } from "../actions";
import { CRYPTO_ASSETS, CRYPTO_NETWORKS, NETWORKS_BY_ASSET, type CryptoAsset, type Wallet } from "@/lib/crypto-wallets";

type F = { name: string; label: string; value: string; placeholder?: string; hint?: string; type?: string; wide?: boolean };

export function SectionForm({ section, fields }: { section: "legal" | "contact" | "money"; fields: F[] }) {
  return (
    <ActionForm action={saveSettings} className="flex flex-col gap-4">
      <input type="hidden" name="section" value={section} />
      <div className="grid gap-3.5 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.name} name={f.name} label={f.label} defaultValue={f.value} placeholder={f.placeholder ? `ex. ${f.placeholder}` : undefined} hint={f.hint} type={f.type} className={cn(f.wide && "sm:col-span-2")} />
        ))}
      </div>
      <SubmitButton size="md" block={false} className="self-start" pendingLabel="Enregistrement…">
        Enregistrer
      </SubmitButton>
    </ActionForm>
  );
}

const maskIban = (iban: string) => (iban.length > 8 ? `${iban.slice(0, 4)} •••• ${iban.slice(-4)}` : iban);

/** Comptes de dépôt affichés aux clients : plusieurs possibles, le premier est le compte principal. */
export function BankSettings({ banks, email }: { banks: BankDetails[]; email: string }) {
  const [editing, setEditing] = useState<string | null>(banks.length === 0 ? "new" : null); // id, "new" ou null
  const [closed, setClosed] = useState<string | null>(null);
  const [reqState, reqAction] = useActionState(requestBankChange, undefined);
  const router = useRouter();
  const codeId = reqState?.codeId && reqState.codeId !== closed ? reqState.codeId : null;
  const closeCode = () => setClosed(reqState?.codeId ?? null);
  const current = editing && editing !== "new" ? banks.find((b) => b.id === editing) : undefined;

  useEffect(() => {
    if (reqState?.error) toast.error(reqState.error);
    if (reqState?.codeId) toast.success(reqState.ok);
  }, [reqState]);

  return (
    <Panel title="Coordonnées bancaires" right={<Badge tone="flash">Affichées aux clients</Badge>} className="max-w-[760px]">
      <p className="m-0 text-sm text-ink-muted">
        Comptes en euros sur lesquels les clients font leurs dépôts. S&apos;il y en a plusieurs, le client choisit celui qu&apos;il utilise. Le pays est affiché avec les coordonnées pour éviter toute confusion.
      </p>

      {codeId ? (
        <ActionForm
          action={confirmBankChange}
          className="flex flex-col gap-4 rounded-lg border border-line p-4"
          onDone={() => {
            closeCode();
            setEditing(null);
            router.refresh();
          }}
        >
          <input type="hidden" name="codeId" value={codeId} />
          <p className="m-0 font-semibold">Code envoyé à {maskEmail(email)}</p>
          <OtpInput />
          <div className="flex gap-2">
            <SubmitButton size="md" block={false} pendingLabel="Vérification…">
              Confirmer
            </SubmitButton>
            <Button variant="ghost" onClick={closeCode}>
              Annuler
            </Button>
          </div>
        </ActionForm>
      ) : editing ? (
        <form action={reqAction} key={editing} className="flex flex-col gap-3.5 rounded-lg border border-line p-4">
          <input type="hidden" name="op" value="save" />
          <input type="hidden" name="id" value={current?.id ?? ""} />
          <p className="m-0 font-bold">{current ? "Modifier les coordonnées" : banks.length ? "Nouvelles coordonnées" : "Compte principal"}</p>
          <Field label="Bénéficiaire" name="beneficiary" defaultValue={current?.beneficiary} placeholder="ex. FlashRend SAS" required />
          <Field label="IBAN" name="iban" defaultValue={current?.iban} placeholder="ex. FR76 3000 6000 0112 3456 7890 189" spellCheck={false} required />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="BIC / SWIFT" name="swift" defaultValue={current?.swift} placeholder="ex. AGRIFRPP" spellCheck={false} />
            <Field label="Banque (facultatif)" name="bankName" defaultValue={current?.bankName} placeholder="ex. Nom de la banque" />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-[minmax(0,1fr)_220px]">
            <Field label="Adresse de la banque (facultatif)" name="bankAddress" defaultValue={current?.bankAddress} placeholder="ex. 12 rue de la Banque, 75002 Paris" />
            <Field label="Pays (facultatif)" name="country" defaultValue={current?.country} placeholder="ex. Belgique" autoComplete="off" />
          </div>
          <Alert tone="warning" title="Changement sensible">
            Toute modification est confirmée par un code envoyé par e-mail et notée dans le journal.
          </Alert>
          <div className="flex gap-2">
            <SubmitButton size="md" block={false} pendingLabel="Envoi du code…">
              Enregistrer
            </SubmitButton>
            {banks.length > 0 && (
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Annuler
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2.5">
          {banks.map((b, i) => (
            <div key={b.id} className="fx-field flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center">
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-flash text-sm font-black text-on-flash">{i + 1}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-bold">{b.bankName || b.beneficiary}</span>
                  {i === 0 && <Badge tone="flash">Principal</Badge>}
                  {b.country && <Badge>{b.country}</Badge>}
                </div>
                <span className="font-mono text-sm text-ink-muted tabular-nums">{maskIban(b.iban)}</span>
                {b.bankName && <span className="truncate text-sm text-ink-muted">{b.beneficiary}</span>}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(b.id)}>
                  Modifier
                </Button>
                {banks.length > 1 && (
                  <form action={reqAction}>
                    <input type="hidden" name="op" value="delete" />
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton variant="ghost" size="sm" block={false} pendingLabel="Envoi…">
                      Supprimer
                    </SubmitButton>
                  </form>
                )}
              </div>
            </div>
          ))}
          {banks.length < MAX_BANKS && (
            <Button variant="ghost" className="self-start" onClick={() => setEditing("new")}>
              + Ajouter des coordonnées
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Adresses crypto affichées aux clients pour les dépôts. */
export function WalletSettings({ wallets, email }: { wallets: Wallet[]; email: string }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [reqState, reqAction] = useActionState(requestWalletChange, undefined);
  const router = useRouter();
  const codeId = reqState?.codeId && reqState.codeId !== closed ? reqState.codeId : null;
  const closeCode = () => setClosed(reqState?.codeId ?? null);
  const current = editing && editing !== "new" ? wallets.find((w) => w.id === editing) : undefined;
  const [asset, setAsset] = useState<CryptoAsset>("USDT");
  const nets = NETWORKS_BY_ASSET[current?.asset ?? asset];

  useEffect(() => {
    if (reqState?.error) toast.error(reqState.error);
    if (reqState?.codeId) toast.success(reqState.ok);
  }, [reqState]);

  const sel = "h-11 rounded-md border border-line-strong bg-surface px-3 text-[15px] font-medium";
  return (
    <Panel title="Adresses crypto" right={<Badge tone="flash">Affichées aux clients</Badge>} className="max-w-[760px]">
      <p className="m-0 text-sm text-ink-muted">
        Le client choisit la crypto puis le réseau, et voit l&apos;adresse correspondante avec son QR code. Une adresse désactivée n&apos;est plus proposée. Vérifiez chaque caractère : un envoi sur une mauvaise adresse est perdu.
      </p>
      {codeId ? (
        <ActionForm
          action={confirmWalletChange}
          className="flex flex-col gap-4 rounded-lg border border-line p-4"
          onDone={() => {
            closeCode();
            setEditing(null);
            router.refresh();
          }}
        >
          <input type="hidden" name="codeId" value={codeId} />
          <p className="m-0 font-semibold">Code envoyé à {maskEmail(email)}</p>
          <OtpInput />
          <div className="flex gap-2">
            <SubmitButton size="md" block={false} pendingLabel="Vérification…">
              Confirmer
            </SubmitButton>
            <Button variant="ghost" onClick={closeCode}>
              Annuler
            </Button>
          </div>
        </ActionForm>
      ) : editing ? (
        <form action={reqAction} key={editing} className="flex flex-col gap-3.5 rounded-lg border border-line p-4">
          <input type="hidden" name="op" value="save" />
          <input type="hidden" name="id" value={current?.id ?? ""} />
          <input type="hidden" name="active" value={String(current?.active ?? true)} />
          <p className="m-0 font-bold">{current ? "Modifier l'adresse" : "Nouvelle adresse"}</p>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-label">Crypto</span>
              <select name="asset" defaultValue={current?.asset ?? asset} onChange={(e) => setAsset(e.target.value as CryptoAsset)} className={sel} disabled={!!current}>
                {(Object.keys(CRYPTO_ASSETS) as CryptoAsset[]).map((a) => (
                  <option key={a} value={a}>
                    {a} · {CRYPTO_ASSETS[a].name}
                  </option>
                ))}
              </select>
              {current && <input type="hidden" name="asset" value={current.asset} />}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label">Réseau</span>
              <select name="network" defaultValue={current?.network} key={current?.asset ?? asset} className={sel} disabled={!!current}>
                {nets.map((n) => (
                  <option key={n} value={n}>
                    {CRYPTO_NETWORKS[n].label} · {CRYPTO_NETWORKS[n].chain}
                  </option>
                ))}
              </select>
              {current && <input type="hidden" name="network" value={current.network} />}
            </label>
          </div>
          <Field label="Adresse du wallet" name="address" defaultValue={current?.address} placeholder="Collez l'adresse depuis votre wallet" spellCheck={false} autoComplete="off" className="[&_input]:font-mono" required />
          <Alert tone="warning" title="Changement sensible">
            Confirmé par un code envoyé par e-mail et noté dans le journal. L&apos;adresse est contrôlée selon le réseau choisi.
          </Alert>
          <div className="flex gap-2">
            <SubmitButton size="md" block={false} pendingLabel="Envoi du code…">
              Enregistrer
            </SubmitButton>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Annuler
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2.5">
          {wallets.length === 0 && <p className="m-0 text-sm text-ink-muted">Aucune adresse : le paiement en crypto n&apos;est pas proposé aux clients.</p>}
          {wallets.map((w) => (
            <div key={w.id} className={cn("fx-field flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center", !w.active && "opacity-60")}>
              <span className="grid size-11 shrink-0 place-items-center rounded-full text-base font-black text-white" style={{ background: CRYPTO_ASSETS[w.asset].color }}>
                {w.asset === "BTC" ? "₿" : w.asset === "USDT" ? "₮" : "$"}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{w.asset}</span>
                  <Badge>{CRYPTO_NETWORKS[w.network].label}</Badge>
                  {!w.active && <Badge tone="warning">Désactivée</Badge>}
                </div>
                <span className="font-mono text-sm break-all text-ink-muted">{w.address}</span>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => setEditing(w.id)}>
                  Modifier
                </Button>
                <form action={reqAction}>
                  <input type="hidden" name="op" value="toggle" />
                  <input type="hidden" name="id" value={w.id} />
                  <SubmitButton variant="ghost" size="sm" block={false} pendingLabel="Envoi…">
                    {w.active ? "Désactiver" : "Activer"}
                  </SubmitButton>
                </form>
                <form action={reqAction}>
                  <input type="hidden" name="op" value="delete" />
                  <input type="hidden" name="id" value={w.id} />
                  <SubmitButton variant="ghost" size="sm" block={false} pendingLabel="Envoi…">
                    Supprimer
                  </SubmitButton>
                </form>
              </div>
            </div>
          ))}
          <Button variant="ghost" className="self-start" onClick={() => setEditing("new")}>
            + Ajouter une adresse
          </Button>
        </div>
      )}
    </Panel>
  );
}

export function TeamForm({ email, remove }: { email?: string; remove?: boolean }) {
  if (remove)
    return (
      <ActionForm action={setRole}>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="role" value="CLIENT" />
        <Button type="submit" variant="ghost" size="sm" className="text-down">
          Retirer
        </Button>
      </ActionForm>
    );
  return (
    <ActionForm action={setRole} className="flex flex-col gap-3" resetOnOk>
      <input type="hidden" name="role" value="ADMIN" />
      <Field label="E-mail" name="email" type="email" required />
      <SubmitButton size="md" pendingLabel="Ajout…">
        Ajouter
      </SubmitButton>
    </ActionForm>
  );
}
