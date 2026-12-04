import { cn } from "@/lib/cn";

/** Four bouncing Spotify-green bars (heights from the design: 6/12/8/10). */
export const Equalizer = ({ small = false }: { small?: boolean }) => (
  <span
    aria-hidden
    className={cn("flex items-end gap-[2px]", small ? "h-2.5" : "h-3")}
  >
    {[0.5, 1, 0.66, 0.83].map((h, i) => (
      <span
        key={i}
        className="eq-bar w-[2px] rounded-[1px] bg-[#1DB954]"
        style={{ height: `${h * 100}%`, animationDelay: `${i * -0.27}s` }}
      />
    ))}
  </span>
);
