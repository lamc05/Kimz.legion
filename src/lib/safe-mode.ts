"use client";

import { useSyncExternalStore } from "react";

const KEY = "kl_safe_mode";
let value = false;
const listeners = new Set<() => void>();

function read() {
  if (typeof window === "undefined") return;
  value = window.localStorage.getItem(KEY) === "1";
}

try {
  read();
} catch {
  /* ignore */
}

function emit() {
  for (const l of listeners) l();
}

export function setSafeMode(next: boolean) {
  value = next;
  try {
    window.localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    /* ignore */
  }
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSafeMode() {
  return useSyncExternalStore(
    subscribe,
    () => value,
    () => false,
  );
}
