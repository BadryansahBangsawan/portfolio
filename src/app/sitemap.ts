import type { MetadataRoute } from "next";

const getBaseUrl = () => {
  const domain = process.env.DOMAIN || "https://www.badryansahbangsawan.my.id";
  return domain.startsWith("http") ? domain : `https://${domain}`;
};

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getBaseUrl();
  const now = new Date();

  const routes = [
    "",
    "/en",
    "/id",
    "/en/about",
    "/id/about",
    "/en/projects",
    "/id/projects",
    "/en/dashboard",
    "/id/dashboard",
    "/en/chat",
    "/id/chat",
    "/en/contact",
    "/id/contact",
  ];

  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: route === "" ? 1 : 0.7,
  }));
}
