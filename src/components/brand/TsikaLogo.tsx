import { cn } from "@/lib/utils";

interface TsikaLogoProps {
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const iconSizes = {
  sm: "size-7",
  md: "size-9",
  lg: "size-11",
} as const;

const textSizes = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl",
} as const;

/**
 * Original Tsika brand mark: two overlapping rounded speech-bubble arcs
 * forming a subtle T/spark motif without copying existing messaging logos.
 */
export function TsikaLogo({
  showWordmark = true,
  size = "md",
  className,
}: TsikaLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(iconSizes[size], "shrink-0")}
      >
        <defs>
          <linearGradient
            id="tsika-brand-grad"
            x1="4"
            y1="4"
            x2="36"
            y2="36"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        {/* Outer rounded chat bubble */}
        <path
          d="M8 10C8 6.68629 10.6863 4 14 4H28C32.4183 4 36 7.58172 36 12V22C36 26.4183 32.4183 30 28 30H18L10.5 35.5C9.51228 36.2243 8.125 35.519 8.125 34.294V30H8C5.79086 30 4 28.2091 4 26V14C4 11.7909 5.79086 10 8 10Z"
          fill="url(#tsika-brand-grad)"
        />
        {/* Inner overlapping T / spark arc */}
        <path
          d="M14 14.5H26M20 14.5V23.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="28.5" cy="11.5" r="2" fill="#FFFFFF" fillOpacity="0.9" />
      </svg>

      {showWordmark && (
        <span
          className={cn(
            "font-bold tracking-tight text-foreground",
            textSizes[size]
          )}
        >
          Tsika
        </span>
      )}
    </div>
  );
}
