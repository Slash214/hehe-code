import { useSpring } from "motion/react";
import { useEffect, useRef } from "react";

import { cn } from "~/lib/utils";

export function NumberTicker({
  value,
  format,
  className,
}: {
  readonly value: number;
  readonly format?: ((current: number) => string) | undefined;
  readonly className?: string | undefined;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const formatRef = useRef(format);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps latest formatter ref without restarting the spring subscription
  useEffect(() => {
    formatRef.current = format;
  }, [format]);

  const spring = useSpring(value, {
    damping: 34,
    stiffness: 240,
    mass: 0.7,
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- retargets MotionValue spring and writes formatted text directly to the DOM span with zero React re-renders
  useEffect(() => {
    spring.set(value);
    const renderValue = (latest: number) => {
      const node = spanRef.current;
      if (!node) return;
      const clamped = Math.abs(latest - value) < 0.005 ? value : latest;
      node.textContent = formatRef.current
        ? formatRef.current(clamped)
        : String(Math.round(clamped));
    };
    renderValue(spring.get());
    return spring.on("change", renderValue);
  }, [spring, value]);

  const initialText = format ? format(value) : String(Math.round(value));

  return (
    <span ref={spanRef} className={cn("inline-block tabular-nums", className)}>
      {initialText}
    </span>
  );
}
