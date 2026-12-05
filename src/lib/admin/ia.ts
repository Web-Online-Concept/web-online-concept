import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

// Modèle d'IA du back-office (traductions, rédaction d'articles, idées de sujets, prompts d'image, posts X).
// Si ANTHROPIC_API_KEY est définie (Vercel), l'appel va directement à l'API Anthropic et utilise le crédit du compte
// Claude Console. Sinon, il passe par Vercel AI Gateway (authentification OIDC automatique sur Vercel).
export function modeleIA(): LanguageModel {
  const cle = process.env.ANTHROPIC_API_KEY;
  if (cle) return createAnthropic({ apiKey: cle })(process.env.MODELE_IA_ANTHROPIC || process.env.MODELE_TRADUCTION_ANTHROPIC || "claude-sonnet-5-5");
  return process.env.MODELE_TRADUCTION || "anthropic/claude-sonnet-5.5";
}

// Extrait l'objet ou le tableau JSON d'une réponse de modèle (éventuellement entourée de ```json … ```)
export function lireJson<T>(texte: string): T {
  const brut = texte.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const premier = brut.search(/[[{]/);
  const fermant = brut[premier] === "[" ? "]" : "}";
  const dernier = brut.lastIndexOf(fermant);
  if (premier < 0 || dernier < premier) throw new Error("Réponse du modèle illisible (JSON introuvable).");
  return JSON.parse(brut.slice(premier, dernier + 1)) as T;
}

// Message d'erreur court et lisible pour l'administrateur (nom et message de l'erreur, sans données)
export function causeErreur(e: unknown) {
  return e instanceof Error ? `${e.name} : ${e.message}`.replace(/\s+/g, " ").slice(0, 300) : "erreur inconnue";
}
