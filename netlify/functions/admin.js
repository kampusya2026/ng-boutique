import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { json, PRODUITS, LIVRAISON, AUTRES } from "../lib/catalog.js";

// Tableau de bord boutique : liste des commandes et des abonnés, changement de statut.
// Protégé par la variable Netlify ADMIN_PASSWORD (aucun mot de passe dans le code).
const STATUTS = ["a_livrer", "avance", "a_verifier", "paid", "livree", "annulee"];

function autorise(req) {
  const pw = (process.env.ADMIN_PASSWORD || "").trim();
  if (pw.length < 8) return "non_configure";
  const k = String(req.headers.get("x-admin-key") || "");
  const a = crypto.createHash("sha256").update(k).digest();
  const b = crypto.createHash("sha256").update(pw).digest();
  return crypto.timingSafeEqual(a, b) ? "ok" : "refuse";
}

async function tout(store) {
  const out = [];
  let cursor;
  do {
    const page = await store.list(cursor ? { cursor } : undefined);
    for (const b of page.blobs) out.push(b.key);
    cursor = page.cursor;
  } while (cursor);
  return out;
}

export default async (req) => {
  const auth = autorise(req);
  if (auth === "non_configure") return json({ error: "ADMIN_PASSWORD absent ou trop court (8 caractères minimum) dans les variables Netlify" }, 503);
  if (auth !== "ok") { await new Promise(r => setTimeout(r, 800)); return json({ error: "Mot de passe incorrect" }, 401); }

  const commandes = getStore("commandes");
  if (req.method === "GET") {
    const keys = await tout(commandes);
    const orders = (await Promise.all(keys.map(k => commandes.get(k, { type: "json" })))).filter(Boolean)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const ab = getStore("abonnes");
    const ak = await tout(ab);
    const subs = (await Promise.all(ak.map(k => ab.get(k, { type: "json" })))).filter(Boolean)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    return json({ orders, subs });
  }
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    if (!STATUTS.includes(b.status)) return json({ error: "Statut inconnu" }, 400);
    const o = await commandes.get(String(b.ref || ""), { type: "json" });
    if (!o) return json({ error: "Commande introuvable" }, 404);
    o.status = b.status; o.updatedAt = new Date().toISOString();
    await commandes.setJSON(o.ref, o);
    return json({ ok: true });
  }
  if (req.method === "PUT") {   // modification complète d'une commande (le total est recalculé ici)
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    const o = await commandes.get(String(b.ref || ""), { type: "json" });
    if (!o) return json({ error: "Commande introuvable" }, 404);
    const nom = String(b.nom || "").trim().slice(0, 80), tel = String(b.tel || "").trim().slice(0, 30), adr = String(b.adr || "").trim().slice(0, 200);
    if (!nom || !tel || !adr) return json({ error: "Nom, téléphone et adresse obligatoires" }, 400);
    if (!(b.liv in LIVRAISON)) return json({ error: "Livraison inconnue" }, 400);
    if (!(b.method in AUTRES)) return json({ error: "Mode de paiement inconnu" }, 400);
    if (!STATUTS.includes(b.status)) return json({ error: "Statut inconnu" }, 400);
    const items = Object.entries(b.cart || {}).filter(([k, q]) => PRODUITS[k] && Number.isInteger(q) && q > 0 && q <= 50)
      .map(([k, q]) => ({ id: k, n: PRODUITS[k].n, p: PRODUITS[k].p, q }));
    if (!items.length) return json({ error: "Une commande doit contenir au moins un produit" }, 400);
    const fee = LIVRAISON[b.liv];
    Object.assign(o, { nom, tel, adr, note: String(b.note || "").trim().slice(0, 300), liv: b.liv, fee, method: b.method, status: b.status, items,
      total: items.reduce((a, i) => a + i.p * i.q, 0) + fee, updatedAt: new Date().toISOString() });
    await commandes.setJSON(o.ref, o);
    return json({ ok: true, total: o.total });
  }
  if (req.method === "DELETE") {
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    const ref = String(b.ref || "");
    if (!/^[A-Za-z0-9-]{4,40}$/.test(ref)) return json({ error: "Référence invalide" }, 400);
    await commandes.delete(ref);
    return json({ ok: true });
  }
  return json({ error: "Méthode non autorisée" }, 405);
};

export const config = { path: "/api/admin" };
