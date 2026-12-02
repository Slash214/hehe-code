import { type MotionValue, useMotionValue, useSpring, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { createContext, type ReactNode, use, useRef } from "react";

import { cn } from "~/lib/utils";

const DockMouseXContext = createContext<MotionValue<number> | null>(null);

export function Dock({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string | undefined;
}) {
  const mouseX = useMotionValue(Number.POSITIVE_INFINITY);

  return (
    <DockMouseXContext value={mouseX}>
      <m.div
        onMouseMove={(event) => mouseX.set(event.pageX)}
        onMouseLeave={() => mouseX.set(Number.POSITIVE_INFINITY)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-2xl border border-border/70 bg-card/85 px-2 py-1.5 backdrop-blur-md",
          className,
        )}
      >
        {children}
      </m.div>
    </DockMouseXContext>
  );
}

export function DockItem({
  children,
  onClick,
  active = false,
  ariaLabel,
  className,
}: {
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly active?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly className?: string | undefined;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const fallbackMouseX = useMotionValue(Number.POSITIVE_INFINITY);
  const contextMouseX = use(DockMouseXContext);
  const mouseX = contextMouseX ?? fallbackMouseX;

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds) return Number.POSITIVE_INFINITY;
    return val - bounds.x - bounds.width / 2;
  });

  const rawScale = useTransform(distance, [-110, 0, 110], [1, 1.12, 1]);
  const scale = useSpring(rawScale, {
    mass: 0.15,
    stiffness: 260,
    damping: 18,
  });

  return (
    <m.button
      ref={ref}
      type="button"
      aria-label={ariaLabel}
      style={{ scale }}
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      className={cn(
        "inline-flex origin-bottom items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors",
        active
          ? "border-primary/40 bg-primary/12 text-primary"
          : "border-transparent bg-muted/60 text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      {children}
    </m.button>
  );
}
