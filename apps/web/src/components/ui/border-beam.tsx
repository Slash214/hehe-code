import type { CSSProperties } from "react";

import { cn } from "~/lib/utils";

export function BorderBeam({
  className,
  size = 110,
  duration = 5.5,
  delay = 0,
}: {
  readonly className?: string | undefined;
  readonly size?: number | undefined;
  readonly duration?: number | undefined;
  readonly delay?: number | undefined;
}) {
  return (
    <div
      aria-hidden="true"
      style={
        {
          "--border-beam-duration": `${duration}s`,
        } as CSSProperties
      }
      className={cn(
        "pointer-events-none absolute inset-0 z-20 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(black,black)]",
        className,
      )}
    >
      <div
        style={{
          width: size,
          height: size,
          animationDelay: `${delay}s`,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          background:
            "linear-gradient(to left, var(--primary), color-mix(in srgb, var(--primary) 45%, var(--ring)), transparent)",
        }}
        className="hehe-border-beam-runner absolute aspect-square"
      />
    </div>
  );
}
