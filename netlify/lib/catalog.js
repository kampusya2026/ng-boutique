// Prix officiels (le serveur recalcule toujours le total : impossible de payer moins cher en trichant)
// À garder identiques aux prix affichés dans index.html
export const PRODUITS = {
  elixir:    { n: "L'Élixir Pousse",      p: 2500 },
  lotion:    { n: "La Lotion Capillaire", p: 2500 },
  baume:     { n: "Le Baume Capillaire",  p: 2500 },
  creme:     { n: "La Crème Capillaire",  p: 3500 },
  masque:    { n: "Le Masque Capillaire", p: 5000 },
  shampoing: { n: "Le Shampoing",         p: 2500 },
  gamme:     { n: "La Gamme Complète",    p: 18500 }
};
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
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    jobs.push(fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: txt })
    }));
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
