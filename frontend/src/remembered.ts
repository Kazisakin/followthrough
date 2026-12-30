import { useState } from "react";

/** An on or off choice that this browser keeps, such as whether a panel is open. */
export function useRemembered(name: string, start: boolean): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      return (localStorage.getItem(name) ?? String(start)) === "true";
    } catch {
      return start;
    }
  });
  return [value, (next) => {
    setValue(next);
    try {
      localStorage.setItem(name, String(next));
    } catch {
      // It still works, but is forgotten on the next visit.
    }
  }];
}
