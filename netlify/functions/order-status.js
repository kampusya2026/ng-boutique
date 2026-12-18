import { getStore } from "@netlify/blobs";
import { json, JEKO, jekoHeaders, notifier } from "../lib/catalog.js";

// Renvoie l'état d'une commande. Si le webhook n'est pas encore arrivé, on interroge Jèko directement.
export default async (req) => {
  const ref = new URL(req.url).searchParams.get("ref") || "";
  if (!/^NG-[0-9A-Z-]{4,20}$/.test(ref)) return json({ error: "Référence invalide" }, 400);
  const store = getStore("commandes");
  const order = await store.get(ref, { type: "json" });
  if (!order) return json({ error: "Commande introuvable" }, 404);

  if (order.status === "pending" && order.jekoId) {
    const r = await fetch(`${JEKO}/payment_requests/${order.jekoId}`, { headers: jekoHeaders() });
    const pr = await r.json().catch(() => ({}));
    if (r.ok && pr.status === "success") {
      order.status = "paid"; order.paidAt = new Date().toISOString();
      await store.setJSON(ref, order);
      await notifier(order);
    } else if (r.ok && pr.status === "error") {
      order.status = "failed"; await store.setJSON(ref, order);
    }
  }
  // On ne renvoie au navigateur que le strict nécessaire
  return json({ ref, status: order.status, total: order.total, liv: order.liv, items: order.items.map(i => ({ n: i.n, q: i.q, p: i.p })), nom: order.nom });
};

export const config = { path: "/api/order-status" };
