// Prix officiels (le serveur recalcule toujours le total : impossible de payer moins cher en trichant)
// À garder identiques aux prix affichés dans index.html
// Catalogue par défaut. Les produits modifiés depuis /admin sont lus dans Netlify Blobs (clé reglages/produits).
// p = prix actuel, old = ancien prix barré (0 = pas de promo), on = visible sur le site.
export const PRODUITS_DEFAUT = [
 {
  "id": "elixir",
  "n": "L'Élixir Pousse",
  "t": "Pousse",
  "p": 2500,
  "old": 0,
  "b": "Stimule et accélère la pousse, lutte contre l'alopécie.",
  "d": "Stimule et accélère la pousse des cheveux. Lutte contre l'alopécie et la calvitie. Composé de plus de 10 graines et plantes naturelles ainsi que d'huiles essentielles. Sans effets secondaires.",
  "u": "Chaque soir pour les adultes, après avoir bien remué le flacon. Utilisable par les enfants dès 1 an, avec 2 jours d'intervalle entre deux applications.",
  "img": "img/elixir.webp",
  "on": true
 },
 {
  "id": "lotion",
  "n": "La Lotion Capillaire",
  "t": "Cuir chevelu",
  "p": 2500,
  "old": 0,
  "b": "Contre les pellicules et les démangeaisons.",
  "d": "Une formule conçue pour assainir le cuir chevelu de façon 100% naturelle. Lutte contre les pellicules et les démangeaisons.",
  "u": "2 à 3 fois par semaine, de préférence le matin.",
  "img": "img/lotion.webp",
  "on": true
 },
 {
  "id": "baume",
  "n": "Le Baume Capillaire",
  "t": "Anti-chute",
  "p": 2500,
  "old": 0,
  "b": "Stoppe la chute et la casse, fait repousser les devantures.",
  "d": "Lutte contre les chutes et pertes de cheveux. Favorise la pousse rapide des devantures arrachées. Stoppe la casse et rend les cheveux résistants.",
  "u": "2 à 3 fois par semaine, au coucher.",
  "img": "img/baume.webp",
  "on": true
 },
 {
  "id": "creme",
  "n": "La Crème Capillaire",
  "t": "Brillance",
  "p": 3500,
  "old": 0,
  "b": "Apporte brillance et douceur au quotidien.",
  "d": "Apporte de la brillance aux cheveux. S'utilise comme une pommade.",
  "u": "Sur cheveux propres, après le shampoing.",
  "img": "img/creme.webp",
  "on": true
 },
 {
  "id": "masque",
  "n": "Le Masque Capillaire",
  "t": "Nutrition",
  "p": 5000,
  "old": 0,
  "b": "Ramollit, adoucit et nourrit intensément.",
  "d": "Ramollit et adoucit les cheveux. Nourrit intensément la fibre capillaire.",
  "u": "Appliquer et laisser poser 15 à 20 minutes sous charlotte, puis rincer.",
  "img": "img/masque.webp",
  "on": true
 },
 {
  "id": "shampoing",
  "n": "Le Shampoing",
  "t": "Lavage",
  "p": 2500,
  "old": 0,
  "b": "Lavage en profondeur, tous types de cheveux.",
  "d": "Conçu avec des ingrédients 100% naturels. Lavage en profondeur, adapté à tous les types de cheveux.",
  "u": "Au minimum une fois par mois.",
  "img": "img/shampoing.webp",
  "on": true
 },
 {
  "id": "gamme",
  "n": "La Gamme Complète",
  "t": "Pack 6 soins",
  "p": 18500,
  "old": 0,
  "b": "Les 6 soins essentiels réunis.",
  "d": "Les 6 soins essentiels pour des cheveux en parfaite santé : élixir, lotion, baume, crème, masque et shampoing.",
  "u": "Suivez la routine indiquée sur chaque produit.",
  "img": "img/gamme.webp",
  "on": true
 }
];
export async function getProduits(tous = false) {
  let l;
  try { const z = await _gs("reglages").get("produits", { type: "json" }); if (Array.isArray(z) && z.length) l = z; } catch {}
  l = l || PRODUITS_DEFAUT;
  return tous ? l : l.filter(p => p.on !== false);
}
import { getStore as _gs } from "@netlify/blobs";
// Zones de livraison : g = abj (commune d'Abidjan), int (intérieur du pays, ville à préciser), ret (retrait). f = frais en F, cod = paiement à la livraison autorisé.
const abj = (n, f = 1500) => ({ n, f, g: "abj", cod: true });
export const ZONES_DEFAUT = [
  abj("Abobo"), abj("Adjamé"), abj("Anyama", 2000), abj("Attécoubé"), abj("Bingerville", 2000), abj("Cocody"), abj("Koumassi"),
  abj("Marcory"), abj("Plateau"), abj("Port-Bouët"), abj("Songon", 2000), abj("Treichville"), abj("Yopougon"),
  { n: "Intérieur du pays", f: 3000, g: "int", cod: false },
  { n: "Retrait sur place", f: 0, g: "ret", cod: true }
];
// Les zones modifiées depuis l'espace boutique sont lues dans Netlify Blobs ; sinon valeurs par défaut.
export async function getZones() {
  try { const z = await _gs("reglages").get("zones", { type: "json" }); if (Array.isArray(z) && z.length) return z; } catch {}
  return ZONES_DEFAUT;
}
export const METHODES = { wave: "Wave", orange: "Orange Money", mtn: "MTN MoMo", moov: "Moov Money", djamo: "Djamo" };
// Modes sans Jèko : paiement à la livraison, mobile money manuel, paiement à l'avance
export const AUTRES = { cod: "Paiement à la livraison", avance: "Paiement à l'avance", ...METHODES };
// Zones où le paiement à la livraison est autorisé (à garder identique à CONFIG.cod dans index.html)
export const F = n => n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ") + " F";
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export const JEKO = "https://api.jeko.africa/partner_api";
export const jekoHeaders = () => ({
  "X-API-KEY": (process.env.JEKO_API_KEY || "").trim(),
  "X-API-KEY-ID": (process.env.JEKO_API_KEY_ID || "").trim(),
  "Content-Type": "application/json"
});

// Notifications gratuites (facultatives) : Telegram et Google Sheet
const TITRES = {
  paid: "COMMANDE PAYEE EN LIGNE",
  a_livrer: "NOUVELLE COMMANDE : A ENCAISSER A LA LIVRAISON",
  a_verifier: "NOUVELLE COMMANDE : PAIEMENT MOBILE MONEY A VERIFIER",
  avance: "NOUVELLE COMMANDE : PAIEMENT A L'AVANCE A ORGANISER"
};
export async function envoyer(txt, extra) {
  const jobs = [];
  // TELEGRAM_CHAT_ID peut contenir plusieurs identifiants séparés par des virgules : chacun reçoit le message
  const ids = String(process.env.TELEGRAM_CHAT_ID || "").split(",").map(x => x.trim()).filter(Boolean);
  if (process.env.TELEGRAM_BOT_TOKEN) {
    for (const id of ids) {
      jobs.push(fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN.trim()}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: id, text: txt })
      }));
    }
  }
  if (process.env.SHEET_WEBHOOK && extra) {
    jobs.push(fetch(process.env.SHEET_WEBHOOK, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(extra)
    }));
  }
  await Promise.allSettled(jobs);
}
export async function notifier(order) {
  const lignes = order.items.map(i => `- ${i.q} x ${i.n} = ${F(i.q * i.p)}`).join("\n");
  const txt = `${TITRES[order.status] || "COMMANDE"} ${order.ref}\n\n${lignes}\nLivraison (${order.liv}) : ${F(order.fee)}\nTOTAL : ${F(order.total)}\nMode : ${AUTRES[order.method] || order.method}${order.tx ? "\nTransaction : " + order.tx : ""}\n\nClient : ${order.nom}\nTel : ${order.tel}\nAdresse : ${order.adr}${order.note ? "\nMessage : " + order.note : ""}`;
  await envoyer(txt, { type: "commande", ...order, produits: order.items.map(i => `${i.q} x ${i.n}`).join(", ") });
}

export function construireItems(cart, produits) {
  const map = Object.fromEntries(produits.map(p => [p.id, p]));
  const e = Object.entries(cart || {}).filter(([, q]) => Number.isInteger(q) && q > 0 && q <= 50);
  const items = e.filter(([k]) => map[k]).map(([k, q]) => ({ id: k, n: map[k].n, p: map[k].p, q }));
  return { items, manquants: e.length - items.length };
}
