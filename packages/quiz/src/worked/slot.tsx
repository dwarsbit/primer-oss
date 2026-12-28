import { createContext, useContext, useState, type ReactNode } from "react";

/**
 * The place under the question for what belongs to the work, such as boxes to pick from. Null
 * where the question doesn't stand beside the work: then that stands over the work.
 */
export const SideSlot = createContext<HTMLElement | null>(null);
const SideSlotSet = createContext<(place: HTMLElement | null) => void>(() => {});

/** Around a question and its work. */
export function SideSlotHost({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  return (
    <SideSlotSet value={setPlace}>
      <SideSlot value={place}>{children}</SideSlot>
    </SideSlotSet>
  );
}

export const SideSlotPlace = () => <div ref={useContext(SideSlotSet)} />;
