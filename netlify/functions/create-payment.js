import { getStore } from "@netlify/blobs";
import { PRODUITS, LIVRAISON, METHODES, json, JEKO, jekoHeaders } from "../lib/catalog.js";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }

  const manquantes = ["JEKO_API_KEY", "JEKO_API_KEY_ID", "JEKO_STORE_ID"].filter(k => !process.env[k] || !process.env[k].trim());
  if (manquantes.length) {
    console.error("Variables manquantes :", manquantes.join(", "));
    return json({ error: "Configuration incomplète", detail: "variable manquante : " + manquantes.join(", ") }, 500);
  }

  const nom = String(b.nom || "").trim().slice(0, 80);
  const tel = String(b.tel || "").trim().slice(0, 30);
  const adr = String(b.adr || "").trim().slice(0, 200);
  const note = String(b.note || "").trim().slice(0, 300);
  const liv = String(b.liv || "");
  const method = String(b.method || "");
  if (!nom || !tel || !adr) return json({ error: "Coordonnées incomplètes" }, 400);
  if (!(liv in LIVRAISON)) return json({ error: "Livraison inconnue" }, 400);
  if (!(method in METHODES)) return json({ error: "Moyen de paiement inconnu" }, 400);

  // Total recalculé côté serveur à partir des prix officiels
  const items = Object.entries(b.cart || {})
    .filter(([k, q]) => PRODUITS[k] && Number.isInteger(q) && q > 0 && q <= 50)
    .map(([k, q]) => ({ id: k, n: PRODUITS[k].n, p: PRODUITS[k].p, q }));
  if (!items.length) return json({ error: "Panier vide" }, 400);
  const fee = LIVRAISON[liv];
  const total = items.reduce((a, i) => a + i.p * i.q, 0) + fee;

  const d = new Date();
  const ref = "NG-" + String(d.getUTCDate()).padStart(2, "0") + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  const site = process.env.URL || new URL(req.url).origin;

  const r = await fetch(`${JEKO}/payment_requests`, {
    method: "POST",
    headers: jekoHeaders(),
    body: JSON.stringify({
      storeId: process.env.JEKO_STORE_ID.trim(),
      amountCents: total * 100,
      currency: "XOF",
      reference: ref,
      paymentDetails: {
        type: "redirect",
        data: {
          paymentMethod: method,
          successUrl: `${site}/?commande=${ref}&etat=ok`,
          errorUrl: `${site}/?commande=${ref}&etat=echec`
        }
      }
    })
  });
  const pr = await r.json().catch(() => ({}));
  if (!r.ok || !pr.redirectUrl) {
    console.error("Jèko a refusé la demande", r.status, pr);
    const code = pr.code || pr.error || pr.message || "";
    return json({ error: "Le paiement n'a pas pu démarrer. Réessayez dans un instant.", detail: "Jèko " + r.status + (code ? " : " + (typeof code === "string" ? code : JSON.stringify(code)).slice(0, 120) : "") }, 502);
  }

  const order = { ref, items, liv, fee, total, nom, tel, adr, note, method, jekoId: pr.id, status: "pending", createdAt: d.toISOString() };
  await getStore("commandes").setJSON(ref, order);
  return json({ ref, redirectUrl: pr.redirectUrl, total });
};

export const config = { path: "/api/create-payment" };
