import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

const asFile = async (res: Response, name: string, type: string) => {
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) return null;
  const bytes = await res.arrayBuffer();
  return bytes.byteLength ? new File([bytes], name, { type }) : null;
};

/** A 1280×800 WebP screenshot of a live site via Browser Rendering, or null on any failure. */
export const screenshotSite = async (url: string): Promise<File | null> => {
  try {
    const res = await getCloudflareContext().env.BROWSER.quickAction("screenshot", {
      url,
      viewport: { width: 1280, height: 800 },
      screenshotOptions: { type: "webp", quality: 80 },
      gotoOptions: { waitUntil: "networkidle2", timeout: 20_000 },
    });
    const slug = new URL(url).hostname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    return await asFile(res, `${slug || "site"}.webp`, "image/webp");
  } catch {
    return null;
  }
};

/** GitHub's generated social preview card for a repo, or null on any failure. */
export const githubPreview = async (fullName: string): Promise<File | null> => {
  try {
    const res = await fetch(`https://opengraph.githubassets.com/1/${fullName}`, { signal: AbortSignal.timeout(10_000) });
    return await asFile(res, `${fullName.replace("/", "-")}.png`, "image/png");
  } catch {
    return null;
  }
};
