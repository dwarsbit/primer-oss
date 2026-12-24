import { useEffect, useState } from "react";
import { server } from "./server";

let asked: Promise<boolean> | null = null;

/**
 * Whether this server asks questions that the engines of Automata and Logic check: automata,
 * truth tables, proofs. Null while we ask it; asked once, and again after it couldn't be reached.
 */
export function useWorked(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let current = true;
    asked ??= server.worked();
    asked.then(
      (answer) => current && setOn(answer),
      () => {
        asked = null;
        if (current) setOn(false);
      },
    );
    return () => {
      current = false;
    };
  }, []);
  return on;
}
