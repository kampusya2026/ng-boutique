import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import { notifier } from "../lib/catalog.js";

export default async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const raw = await req.text();
  const sig = req.headers.get("jeko-signature") || "";
  const attendu = crypto.createHmac("sha256", process.env.JEKO_WEBHOOK_SECRET || "").update(raw).digest("hex");
  const ok = sig.length === attendu.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(attendu));
  if (!ok) return new Response("signature invalide", { status: 401 });

  const evt = req.headers.get("jeko-event");
  const tx = JSON.parse(raw);
  const ref = tx?.transactionDetails?.reference;
  if (evt !== "TRANSACTION_COMPLETED" || tx.transactionType !== "payment" || !ref) return new Response("ignoré");

  const store = getStore("commandes");
  const order = await store.get(ref, { type: "json" });
  if (!order) return new Response("commande inconnue");
  if (order.status === "paid") return new Response("déjà traité");

  if (tx.status === "success") {
    const recu = Math.round((tx.amount?.amount ?? 0));
    order.status = "paid";
    order.paidAt = tx.executedAt;
    order.transactionId = tx.id;
    order.montantRecu = recu;
    await store.setJSON(ref, order);
    await notifier(order);
  } else if (tx.status === "error") {
    order.status = "failed";
    await store.setJSON(ref, order);
  }
  return new Response("ok");
};

export const config = { path: "/api/jeko-webhook" };
