import { getProduits, json } from "../lib/catalog.js";

// Catalogue public (produits visibles), modifiable depuis /admin
export default async (req) => {
  if (req.method !== "GET") return json({ error: "Méthode non autorisée" }, 405);
  const r = json({ produits: await getProduits() });
  r.headers.set("Cache-Control", "no-store");
  return r;
};

export const config = { path: "/api/products" };
