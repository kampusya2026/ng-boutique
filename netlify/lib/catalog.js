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
export const LIVRAISON = { "Abidjan": 1500, "Hors Abidjan (expédition)": 3000, "Retrait sur place": 0 };
export const METHODES = { wave: "Wave", orange: "Orange Money", mtn: "MTN MoMo", moov: "Moov Money", djamo: "Djamo" };
export const F = n => n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ") + " F";
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export const JEKO = "https://api.jeko.africa/partner_api";
export const jekoHeaders = () => ({
  "X-API-KEY": (process.env.JEKO_API_KEY || "").trim(),
  "X-API-KEY-ID": (process.env.JEKO_API_KEY_ID || "").trim(),
  "Content-Type": "application/json"
});

// Notifications gratuites (facultatives) : Telegram et Google Sheet
export async function notifier(order) {
  const lignes = order.items.map(i => `• ${i.q} x ${i.n} = ${F(i.q * i.p)}`).join("\n");
  const txt = `✅ COMMANDE PAYÉE ${order.ref}\n\n${lignes}\nLivraison (${order.liv}) : ${F(order.fee)}\nTOTAL : ${F(order.total)}\nPayé via ${METHODES[order.method] || order.method}\n\nClient : ${order.nom}\nTél : ${order.tel}\nAdresse : ${order.adr}${order.note ? "\nMessage : " + order.note : ""}`;
  const jobs = [];
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    jobs.push(fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: txt })
    }));
  }
  if (process.env.SHEET_WEBHOOK) {
    jobs.push(fetch(process.env.SHEET_WEBHOOK, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...order, produits: order.items.map(i => `${i.q} x ${i.n}`).join(", ") })
    }));
  }
  await Promise.allSettled(jobs);
}
