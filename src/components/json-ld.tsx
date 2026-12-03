import { absoluteUrl, publicPages } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

/** Données structurées. Le `<` est échappé pour qu'aucune valeur ne puisse fermer la balise script. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function BreadcrumbJsonLd({ path }: { path: string }) {
  const page = publicPages.find((p) => p.path === path);
  if (!page) return null;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: siteConfig.name, item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: page.title, item: absoluteUrl(path) },
        ],
      }}
    />
  );
}

export function SiteJsonLd() {
  const url = siteConfig.url;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${url}/#organization`,
            name: siteConfig.name,
            url,
            logo: { "@type": "ImageObject", url: absoluteUrl("/icons/icon-512.png"), width: 512, height: 512 },
            email: siteConfig.contact.email,
            description: "Plateforme française d'investissement en crypto pour débutants : un profil, un virement, FlashRend gère la répartition.",
            contactPoint: { "@type": "ContactPoint", email: siteConfig.contact.email, contactType: "customer support", availableLanguage: "French" },
          },
          {
            "@type": "WebSite",
            "@id": `${url}/#website`,
            url,
            name: siteConfig.name,
            inLanguage: "fr-FR",
            publisher: { "@id": `${url}/#organization` },
          },
          {
            "@type": "FinancialService",
            "@id": `${url}/#service`,
            name: siteConfig.name,
            url,
            provider: { "@id": `${url}/#organization` },
            areaServed: "FR",
            serviceType: "Investissement en cryptomonnaies par profil (Prudent, Équilibré, Dynamique)",
            description: "Choisissez un profil et un montant : FlashRend répartit votre argent sur les cryptos qui vous correspondent et suit tout pour vous. Investir en crypto comporte un risque de perte en capital.",
          },
        ],
      }}
    />
  );
}
