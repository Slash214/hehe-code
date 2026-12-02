import { useSyncExternalStore } from "react";

export type HeheStudioTab = "supervisor" | "bots" | "guardrails" | "automation" | "bark";

interface HeheStudioDialogState {
  readonly open: boolean;
  readonly tab: HeheStudioTab;
}

let dialogState: HeheStudioDialogState = {
  open: false,
  tab: "supervisor",
};

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function openHeheStudioDialog(tab: HeheStudioTab = "supervisor"): void {
  dialogState = { open: true, tab };
  emit();
}

export function setHeheStudioDialogOpen(open: boolean): void {
  if (dialogState.open === open) return;
  dialogState = { ...dialogState, open };
  emit();
}

export function setHeheStudioDialogTab(tab: HeheStudioTab): void {
  if (dialogState.tab === tab) return;
  dialogState = { ...dialogState, tab };
  emit();
}

export function useHeheStudioDialogState(): HeheStudioDialogState {
  return useSyncExternalStore(
    subscribe,
    () => dialogState,
    () => dialogState,
  );
}

export function createTestPushTimestamp(): string {
  return new Date().toISOString();
}

export function suggestCurrentWebOrigin(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}
