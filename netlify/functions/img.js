import { getStore } from "@netlify/blobs";

// Photos de produits envoyées depuis /admin
export default async (req) => {
  const k = new URL(req.url).searchParams.get("k") || "";
  if (!/^[A-Za-z0-9._-]{6,80}$/.test(k)) return new Response("Introuvable", { status: 404 });
  const r = await getStore("images").getWithMetadata(k, { type: "arrayBuffer" });
  if (!r) return new Response("Introuvable", { status: 404 });
  return new Response(r.data, { headers: { "Content-Type": (r.metadata && r.metadata.type) || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
};

export const config = { path: "/api/img" };
