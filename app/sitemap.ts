import type { MetadataRoute } from "next";

const BASE = "https://pousada-sossego.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/reservar`, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/privacidade`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
