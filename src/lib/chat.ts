/** Reactions offered in the chat UI; the API rejects anything else. */
export const REACTIONS = ["👍", "❤️", "🔥", "😂", "🙌", "👀"] as const;

/** Quick-insert emoji for the composer. */
export const COMPOSER_EMOJI = ["😀", "😂", "🔥", "🙌", "👍", "❤️", "🎉", "🤔", "👀", "🚀", "💯", "🙏"] as const;

/**
 * Avatar URLs are shown to every visitor, so only Google profile photos
 * (and GitHub ones from the legacy import) are kept; anything else is
 * dropped rather than letting a profile point other viewers at any host.
 */
const AVATAR_HOST = /^https:\/\/(lh\d\.googleusercontent\.com|avatars\.githubusercontent\.com)\//;
export const safeAvatar = (url?: string | null) => (url && AVATAR_HOST.test(url) ? url : null);

/** Display names are copied into every message row; keep them short. */
export const safeName = (name: string) => name.trim().slice(0, 60) || "Guest";
