"use client";

import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string; tone: "ink" | "alert" };

let items: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function toast(text: string, tone: Toast["tone"] = "ink") {
  const id = ++seq;
  items = [...items, { id, text, tone }];
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, 3600);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useToasts() {
  return useSyncExternalStore(
    subscribe,
    () => items,
    () => items,
  );
}
