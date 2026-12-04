import type { MetadataRoute } from "next";

const getBaseUrl = () => {
  const domain = process.env.DOMAIN || "https://www.badryansahbangsawan.my.id";
  return domain.startsWith("http") ? domain : `https://${domain}`;
};

export default function robots(): MetadataRoute.Robots {
  const base = getBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
