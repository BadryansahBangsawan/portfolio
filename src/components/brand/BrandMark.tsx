import { cn } from "@/lib/cn";

interface BrandMarkProps {
  size?: number;
  className?: string;
  title?: string;
  small?: boolean;
}

// "Switch B": a capital B whose two bowls are toggle switches, both ON.
// The B uses currentColor; the knobs use --brand-accent (falls back to ember).
const MARK = {
  regular: {
    body: "M50 38 H148 A42 42 0 0 1 148 122 H106 V130 H164 A42 42 0 0 1 164 214 H50 Z M148 56 A24 24 0 1 0 148 104 A24 24 0 1 0 148 56 Z M164 148 A24 24 0 1 0 164 196 A24 24 0 1 0 164 148 Z",
    knobs: [
      { cx: 148, cy: 80, r: 24 },
      { cx: 164, cy: 172, r: 24 },
    ],
  },
  // Simplified cut for 16–32 px: wider waist, slightly smaller knobs.
  small: {
    body: "M50 38 H146 A42 42 0 0 1 146 122 H100 V138 H162 A38 38 0 0 1 162 214 H50 Z M146 59 A21 21 0 1 0 146 101 A21 21 0 1 0 146 59 Z M162 157 A19 19 0 1 0 162 195 A19 19 0 1 0 162 157 Z",
    knobs: [
      { cx: 146, cy: 80, r: 21 },
      { cx: 162, cy: 176, r: 19 },
    ],
  },
};

const BrandMark = ({
  size = 32,
  className,
  title = "Badryansah Bangsawan",
  small = size <= 32,
}: BrandMarkProps) => {
  const mark = small ? MARK.small : MARK.regular;

  return (
    <svg
      width={size}
      height={size}
      viewBox="24 24 208 208"
      role="img"
      aria-label={title}
      className={cn("shrink-0", className)}
    >
      <path fill="currentColor" fillRule="evenodd" d={mark.body} />
      {mark.knobs.map((knob) => (
        <circle
          key={knob.cy}
          {...knob}
          style={{ fill: "var(--brand-accent, #FF5A1F)" }}
        />
      ))}
    </svg>
  );
};

export default BrandMark;
