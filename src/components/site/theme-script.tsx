/**
 * Applied before paint so the page never flashes the wrong theme. Dark is the
 * design's default; a stored choice wins. Lives in a server module: a <script>
 * rendered by a client component makes React warn on hydration.
 */
const script = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`;

export const ThemeScript = () => <script dangerouslySetInnerHTML={{ __html: script }} />;
