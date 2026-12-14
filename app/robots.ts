import type { MetadataRoute } from "next";

const BASE = "https://pousada-sossego.vercel.app";

// Apenas as páginas públicas de diretório são indexáveis; o painel de gestão não.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/reservar", "/privacidade"], disallow: "/" }],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
