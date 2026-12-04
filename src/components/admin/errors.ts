/** zod errors arrive as JSON in ActionResult.error; map them to { field: message }. */
export const fieldErrors = (error: string): Record<string, string> | null => {
  try {
    const issues = JSON.parse(error) as { path: (string | number)[]; message: string }[];
    if (!Array.isArray(issues)) return null;
    return Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));
  } catch {
    return null;
  }
};
