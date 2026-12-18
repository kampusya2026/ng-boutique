import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { json, AUTRES, getZones, getProduits } from "../lib/catalog.js";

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

  const route = new URL(req.url).searchParams.get("r");
  const commandes = getStore("commandes");
  if (req.method === "GET") {
    const keys = await tout(commandes);
    const orders = (await Promise.all(keys.map(k => commandes.get(k, { type: "json" })))).filter(Boolean)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const ab = getStore("abonnes");
    const ak = await tout(ab);
    const subs = (await Promise.all(ak.map(k => ab.get(k, { type: "json" })))).filter(Boolean)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    return json({ orders, subs, zones: await getZones(), produits: await getProduits(true) });
  }
  if (req.method === "POST" && !route) {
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
    const zone = (await getZones()).find(z => z.n === b.liv);
    if (!zone && b.liv !== o.liv) return json({ error: "Zone inconnue" }, 400);
    if (!(b.method in AUTRES)) return json({ error: "Mode de paiement inconnu" }, 400);
    if (!STATUTS.includes(b.status)) return json({ error: "Statut inconnu" }, 400);
    const prods = await getProduits(true), pm = Object.fromEntries(prods.map(p => [p.id, p]));
    const avant = Object.fromEntries((o.items || []).map(i => [i.id, i]));
    const items = Object.entries(b.cart || {}).filter(([k, q]) => (pm[k] || avant[k]) && Number.isInteger(q) && q > 0 && q <= 50)
      .map(([k, q]) => pm[k] ? { id: k, n: pm[k].n, p: pm[k].p, q } : { ...avant[k], q });   // produit supprimé : on garde la ligne d'origine
    if (!items.length) return json({ error: "Une commande doit contenir au moins un produit" }, 400);
    const fee = zone ? Number(zone.f) || 0 : o.fee;   // ancienne zone supprimée : on garde les frais d'origine
    Object.assign(o, { nom, tel, adr, note: String(b.note || "").trim().slice(0, 300), liv: b.liv, fee, method: b.method, status: b.status, items,
      total: items.reduce((a, i) => a + i.p * i.q, 0) + fee, updatedAt: new Date().toISOString() });
    await commandes.setJSON(o.ref, o);
    return json({ ok: true, total: o.total });
  }
  if (route === "produits" && req.method === "PATCH") {
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    const l = Array.isArray(b.produits) ? b.produits : [], out = [], ids = new Set();
    const ok = (s, max) => String(s ?? "").trim().slice(0, max);
    for (const x of l) {
      const n = ok(x.n, 80), p = Number(x.p), old = Number(x.old || 0);
      if (!n) return json({ error: "Un produit n'a pas de nom" }, 400);
      if (!Number.isInteger(p) || p < 0 || p > 10000000) return json({ error: "Prix invalide pour " + n }, 400);
      if (!Number.isInteger(old) || old < 0 || (old && old <= p)) return json({ error: "L'ancien prix de " + n + " doit être plus élevé que le prix actuel (ou vide)" }, 400);
      let id = ok(x.id, 40).toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(id)) id = (n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "produit") + "-" + Math.random().toString(36).slice(2, 6);
      if (ids.has(id)) return json({ error: "Identifiant en double : " + id }, 400);
      ids.add(id);
      const img = ok(x.img, 120);
      if (img && !/^(img\/[a-z0-9-]+\.webp|\/api\/img\?k=[A-Za-z0-9._-]{6,80})$/.test(img)) return json({ error: "Photo invalide pour " + n }, 400);
      out.push({ id, n, t: ok(x.t, 30), p, old, b: ok(x.b, 200), d: ok(x.d, 800), u: ok(x.u, 400), img, on: x.on !== false });
    }
    if (!out.length) return json({ error: "Gardez au moins un produit" }, 400);
    await getStore("reglages").setJSON("produits", out);
    return json({ ok: true, produits: out });
  }
  if (route === "image" && req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
    if (!m) return json({ error: "Image non reconnue" }, 400);
    if (m[2].length > 2_500_000) return json({ error: "Image trop lourde" }, 413);
    const key = "p-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + "." + (m[1] === "jpeg" ? "jpg" : m[1]);
    await getStore("images").set(key, Buffer.from(m[2], "base64"), { metadata: { type: "image/" + m[1] } });
    return json({ ok: true, img: "/api/img?k=" + key });
  }
  if (req.method === "PATCH") {   // enregistrement des zones et frais de livraison
    let b; try { b = await req.json(); } catch { return json({ error: "Requête invalide" }, 400); }
    const z = Array.isArray(b.zones) ? b.zones : [];
    const out = [], vus = new Set();
    for (const x of z) {
      const n = String(x.n || "").trim().slice(0, 60), f = Number(x.f);
      if (!n || !Number.isInteger(f) || f < 0 || f > 200000 || !["abj", "int", "ret"].includes(x.g)) return json({ error: "Zone invalide : " + (n || "sans nom") }, 400);
      if (vus.has(n.toLowerCase())) return json({ error: "Nom en double : " + n }, 400);
      vus.add(n.toLowerCase()); out.push({ n, f, g: x.g, cod: !!x.cod });
    }
    if (!out.length) return json({ error: "Au moins une zone est nécessaire" }, 400);
    await getStore("reglages").setJSON("zones", out);
    return json({ ok: true });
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
