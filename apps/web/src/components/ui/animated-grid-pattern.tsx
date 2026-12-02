import * as m from "motion/react-m";
import { useId } from "react";

import { cn } from "~/lib/utils";

const CELL_COUNT = 16;
const GRID_COLS = 18;
const GRID_ROWS = 10;

const DETERMINISTIC_CELLS = Array.from({ length: CELL_COUNT }, (_, index) => ({
  id: `cell-${index}`,
  x: (index * 7 + 2) % GRID_COLS,
  y: (index * 5 + 1) % GRID_ROWS,
  delay: (index % 6) * 0.55,
  duration: 3.4 + (index % 4) * 0.65,
}));

export function AnimatedGridPattern({
  width = 38,
  height = 38,
  maxOpacity = 0.14,
  className,
}: {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly maxOpacity?: number | undefined;
  readonly className?: string | undefined;
}) {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full fill-primary/10 stroke-border/55 [mask-image:radial-gradient(32rem_circle_at_center,white,transparent)]",
        className,
      )}
    >
      <defs>
        <pattern
          id={patternId}
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          x={-1}
          y={-1}
        >
          <path d={`M.5 ${height}V.5H${width}`} fill="none" strokeDasharray="0" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" strokeWidth={0} fill={`url(#${patternId})`} />
      <svg x={-1} y={-1} className="overflow-visible">
        {DETERMINISTIC_CELLS.map((cell) => (
          <m.rect
            key={cell.id}
            width={width - 1}
            height={height - 1}
            x={cell.x * width + 1}
            y={cell.y * height + 1}
            fill="currentColor"
            strokeWidth={0}
            className="text-primary"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, maxOpacity, 0] }}
            transition={{
              duration: cell.duration,
              repeat: Number.POSITIVE_INFINITY,
              repeatDelay: 1.1,
              delay: cell.delay,
              ease: "easeInOut",
            }}
          />
        ))}
      </svg>
    </svg>
  );
}
