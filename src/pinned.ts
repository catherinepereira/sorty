import { useSyncExternalStore } from "react";
import { getPinHeader, setPinHeader } from "./settings";

// one pin state for the whole app, persisted in localStorage
const listeners = new Set<() => void>();
let pinned = getPinHeader();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePinned(): [boolean, () => void] {
  const value = useSyncExternalStore(subscribe, () => pinned);
  const toggle = () => {
    pinned = !pinned;
    setPinHeader(pinned);
    listeners.forEach((l) => l());
  };
  return [value, toggle];
}
