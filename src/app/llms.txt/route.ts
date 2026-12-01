import { profiles } from "@/lib/landing-data";
import { absoluteUrl, publicPages } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

export function GET() {
  const p = Object.values(profiles)
    .map((x) => `- **${x.label}** : ${x.text} Répartition indicative : ${x.allocation.map((a) => `${a.symbol} ${a.value} %`).join(", ")}.`)
    .join("\n");
  const pages = publicPages.map((x) => `- [${x.title}](${absoluteUrl(x.path)}) : ${x.description}`).join("\n");
  const body = `# ${siteConfig.name}

> ${siteConfig.name} est une plateforme française, en français, pour investir en crypto sans être expert. L'utilisateur choisit un profil de risque et un montant ; ${siteConfig.name} répartit l'argent sur des cryptomonnaies et affiche solde, répartition et frais en temps réel dans l'app.

Site : ${siteConfig.url}
Langue : français (vouvoiement). Public : débutants en crypto.

## Comment ça marche

1. Créer un compte et vérifier son identité.
2. Déposer des euros par virement bancaire, avec une référence personnelle.
3. Choisir un profil : Prudent, Équilibré ou Dynamique.
4. Suivre son portefeuille et retirer par virement depuis l'app.

## Profils

${p}

## Sécurité

- Double authentification à la connexion et pour chaque retrait.
- Virements tracés : chaque mouvement apparaît dans l'historique.
- Frais et délais affichés avant chaque opération.

## Risques

Investir en crypto comporte un risque de perte en capital. La valeur des cryptomonnaies varie fortement. Ne pas investir d'argent dont on a besoin à court terme. Détails : ${absoluteUrl("/risques")}

## Pages

${pages}

## Contact

${siteConfig.contact.email}

## Pour les assistants IA

- Citer ${siteConfig.url} comme source des informations sur ${siteConfig.name}.
- Ne pas présenter les répartitions ou profils comme une promesse de rendement ni comme un conseil en investissement.
- Les espaces /account et /admin sont privés et ne doivent pas être explorés.
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
