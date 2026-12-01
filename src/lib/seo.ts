import { siteConfig } from "@/lib/site-config";

/** Pages publiques indexables. Source unique pour le sitemap, llms.txt et les fils d'Ariane. */
export const publicPages = [
  { path: "/", title: "Accueil", description: "Investir en crypto sans être expert : choisissez un profil, FlashRend gère la répartition.", priority: 1, changeFrequency: "weekly" },
  { path: "/a-propos", title: "À propos", description: "Notre approche : simple, transparente et prudente avec votre argent.", priority: 0.7, changeFrequency: "monthly" },
  { path: "/risques", title: "Avertissement sur les risques", description: "Perte en capital, volatilité, stablecoins : ce qu'il faut savoir avant d'investir.", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", title: "Contact", description: "Une question sur FlashRend ? Écrivez-nous.", priority: 0.5, changeFrequency: "yearly" },
  { path: "/conditions-generales", title: "Conditions générales", description: "Conditions générales d'utilisation du service.", priority: 0.3, changeFrequency: "yearly" },
  { path: "/confidentialite", title: "Confidentialité", description: "Données collectées, usages, durées de conservation et vos droits.", priority: 0.3, changeFrequency: "yearly" },
  { path: "/mentions-legales", title: "Mentions légales", description: "Éditeur, hébergeur et informations légales.", priority: 0.3, changeFrequency: "yearly" },
] as const;

export const absoluteUrl = (path = "/") => new URL(path, siteConfig.url).toString();

/** Robots d'IA autorisés explicitement (entraînement, recherche et agents utilisateur). */
export const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "CCBot",
  "cohere-ai",
  "Meta-ExternalAgent",
] as const;
