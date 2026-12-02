import confetti from "canvas-confetti";

let lastConfettiAt = 0;

export function triggerSubtleConfetti(origin?: { readonly x: number; readonly y: number }): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - lastConfettiAt < 1_500) return;
  lastConfettiAt = now;

  void confetti({
    particleCount: 36,
    spread: 58,
    startVelocity: 26,
    scalar: 0.85,
    ticks: 130,
    origin: origin ?? { x: 0.5, y: 0.72 },
    disableForReducedMotion: true,
  });
}
