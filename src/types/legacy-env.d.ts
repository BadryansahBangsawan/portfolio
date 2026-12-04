// Secrets the production worker already has from the previous deployment,
// read as fallbacks so they don't have to be set again (see src/lib/env.ts).
interface CloudflareEnv {
  NEXTAUTH_SECRET?: string;
  GITHUB_READ_USER_TOKEN_PERSONAL?: string;
  XAI_API_KEY?: string;
  XAI_MODEL?: string;
}
