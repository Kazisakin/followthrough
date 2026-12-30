import { useState } from "react";

export const LOOKS = [
  ["light", "Light", ["#f1f1ef", "#ffffff", "#214bda"]],
  ["graphite", "Graphite", ["#0e0e0f", "#2a2a2d", "#4d7cff"]],
] as const;
export type Look = (typeof LOOKS)[number][0];

const START: Look = "light";

function savedLook(): Look {
  try {
    return LOOKS.find(([id]) => id === localStorage.getItem("look"))?.[0] ?? START;
  } catch {
    return START;
  }
}

export function applyLook(look: Look = savedLook()): void {
  document.documentElement.dataset.look = look;
}

export function useLook(): [Look, (look: Look) => void] {
  const [look, setLook] = useState(savedLook);
  return [look, (next) => {
    setLook(next);
    applyLook(next);
    try {
      localStorage.setItem("look", next);
    } catch {
      // It still changes, but is forgotten on the next visit.
    }
  }];
}
