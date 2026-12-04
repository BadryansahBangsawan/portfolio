import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      // The MCP SDK picks its default JSON-schema validator by export
      // condition and Next bundles with "node", which selects Ajv. Ajv
      // compiles validators with new Function(), which workerd forbids, so
      // always use the SDK's workerd shim (@cfworker/json-schema) instead.
      "@modelcontextprotocol/server/_shims":
        "./node_modules/@modelcontextprotocol/server/dist/shimsWorkerd.mjs",
    },
  },
  // No page is meant to be framed; this blocks clickjacking of the admin and chat.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    },
  ],
  images: {
    // R2 media is served by /media/*; next/image optimises it through the
    // Workers Images binding in production (OpenNext) and sharp in dev.
    localPatterns: [{ pathname: "/media/**" }],
    formats: ["image/avif", "image/webp"],
  },
};

export default withNextIntl(nextConfig);

// Exposes D1/R2/etc. bindings to `next dev` through getCloudflareContext().
initOpenNextCloudflareForDev();
