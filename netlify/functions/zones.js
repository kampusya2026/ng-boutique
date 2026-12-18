import { getZones, json } from "../lib/catalog.js";

// Zones et frais de livraison publics (modifiables depuis /admin)
export default async (req) => {
  if (req.method !== "GET") return json({ error: "Méthode non autorisée" }, 405);
  const r = json({ zones: await getZones() });
  r.headers.set("Cache-Control", "no-store");
  return r;
};

export const config = { path: "/api/zones" };
