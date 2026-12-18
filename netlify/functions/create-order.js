import { getStore } from "@netlify/blobs";
import { PRODUITS, LIVRAISON, AUTRES, CODZONES, json, notifier } from "../lib/catalog.js";

// Commande sans paiement en ligne : paiement à la livraison, mobile money manuel ou paiement à l'avance
export default async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }

  const nom = String(b.nom || "").trim().slice(0, 80);
  const tel = String(b.tel || "").trim().slice(0, 30);
  const adr = String(b.adr || "").trim().slice(0, 200);
  const note = String(b.note || "").trim().slice(0, 300);
  const tx = String(b.tx || "").trim().slice(0, 80);
  const liv = String(b.liv || "");
  const method = String(b.method || "");
  if (!nom || !tel || !adr) return json({ error: "Coordonnées incomplètes" }, 400);
  if (!(liv in LIVRAISON)) return json({ error: "Livraison inconnue" }, 400);
  if (!(method in AUTRES)) return json({ error: "Mode de paiement inconnu" }, 400);
  if (method === "cod" && !CODZONES.includes(liv)) return json({ error: "Paiement à la livraison indisponible pour cette zone" }, 400);

  const items = Object.entries(b.cart || {})
    .filter(([k, q]) => PRODUITS[k] && Number.isInteger(q) && q > 0 && q <= 50)
    .map(([k, q]) => ({ id: k, n: PRODUITS[k].n, p: PRODUITS[k].p, q }));
  if (!items.length) return json({ error: "Panier vide" }, 400);
  const fee = LIVRAISON[liv];
  const total = items.reduce((a, i) => a + i.p * i.q, 0) + fee;

  const d = new Date();
  const ref = "NG-" + String(d.getUTCDate()).padStart(2, "0") + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  const status = method === "cod" ? "a_livrer" : method === "avance" ? "avance" : "a_verifier";
  const order = { ref, items, liv, fee, total, nom, tel, adr, note, method, tx, status, createdAt: d.toISOString() };

  await getStore("commandes").setJSON(ref, order);
  await notifier(order);
  return json({ ref, total, status });
};

export const config = { path: "/api/create-order" };
