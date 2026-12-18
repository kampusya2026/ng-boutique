import { getStore } from "@netlify/blobs";
import { json, envoyer } from "../lib/catalog.js";

// Inscription e-mail (avec consentement). Stockée côté serveur et signalée à la boutique.
export default async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  if (b.site) return json({ ok: true });                       // champ piège anti-robots
  const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "E-mail invalide" }, 400);
  if (!b.consent) return json({ error: "Consentement requis" }, 400);

  const store = getStore("abonnes");
  const deja = await store.get(email);
  if (!deja) {
    await store.set(email, JSON.stringify({ email, date: new Date().toISOString(), source: "site" }));
    await envoyer(`NOUVEL ABONNE : ${email}`, { type: "abonne", email, date: new Date().toISOString() });
  }
  return json({ ok: true });
};

export const config = { path: "/api/subscribe" };
