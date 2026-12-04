/** Public URL for an R2 media key (served by /media/[...key]). */
export const mediaUrl = (key: string | null | undefined) =>
  key ? `/media/${key.split("/").map(encodeURIComponent).join("/")}` : null;
