/**
 * Runs before paint: marks <html> with `motion` when JS is on and the
 * visitor has not asked for reduced motion. CSS only hides [data-reveal]
 * content under `.motion`, so no-JS and reduced-motion visitors always see
 * everything.
 */
const script = `try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("motion")}catch(e){}`;

export const MotionScript = () => (
  <script dangerouslySetInnerHTML={{ __html: script }} />
);
