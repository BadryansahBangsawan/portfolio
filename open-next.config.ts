import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Pages render dynamically from D1, so no incremental cache is configured.
export default defineCloudflareConfig({});
