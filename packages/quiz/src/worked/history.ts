import { useRef, useState } from "react";

/** Steps back in a piece of work. Changes with the same key are one step, such as a drag. */
export function useSteps<T>(value: T, onChange: (value: T) => void) {
  const [past, setPast] = useState<readonly T[]>([]);
  const last = useRef<string | undefined>(undefined);
  return {
    change: (next: T, key?: string) => {
      if (key === undefined || key !== last.current)
        setPast((before) => [...before.slice(-99), value]);
      last.current = key;
      onChange(next);
    },
    /** Null when there is nothing to undo. */
    undo: past.length
      ? () => {
          last.current = undefined;
          setPast(past.slice(0, -1));
          onChange(past.at(-1)!);
        }
      : null,
  };
}
