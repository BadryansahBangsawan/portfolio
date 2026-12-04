/** Moves the item at `from` to index `to` (both indexes in the original list). */
export const moveTo = <T,>(items: T[], from: number, to: number) => {
  const next = [...items];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
};
