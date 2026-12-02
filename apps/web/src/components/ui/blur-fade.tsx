import * as m from "motion/react-m";
import type { ReactNode } from "react";

import { cn } from "~/lib/utils";

export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.24,
  yOffset = 6,
}: {
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly delay?: number | undefined;
  readonly duration?: number | undefined;
  readonly yOffset?: number | undefined;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: yOffset, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        delay,
        duration,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn(className)}
    >
      {children}
    </m.div>
  );
}
