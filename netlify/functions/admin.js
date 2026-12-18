import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { json } from "../lib/catalog.js";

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
  return json({ error: "Méthode non autorisée" }, 405);
};

export const config = { path: "/api/admin" };
