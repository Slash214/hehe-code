import type { CSSProperties, ReactNode } from "react";

import { cn } from "~/lib/utils";

export function AnimatedShinyText({
  children,
  className,
  shimmerWidth = 96,
}: {
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly shimmerWidth?: number | undefined;
}) {
  return (
    <span
      style={
        {
          "--shiny-width": `${shimmerWidth}px`,
          backgroundImage:
            "linear-gradient(90deg, transparent, color-mix(in srgb, var(--foreground) 85%, var(--primary)) 50%, transparent)",
          backgroundSize: `${shimmerWidth}px 100%`,
        } as CSSProperties
      }
      className={cn(
        "hehe-shiny-text-runner inline-block bg-clip-text bg-no-repeat text-xs font-medium text-muted-foreground/80",
        className,
      )}
    >
      {children}
    </span>
  );
}
