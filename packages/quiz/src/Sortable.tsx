import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { t } from "@scholarkit/i18n";
import type { ReactNode } from "react";

export { arrayMove } from "@dnd-kit/sortable";

/**
 * Rows that can be put in another order: dragged, or picked up with Space and moved with the
 * arrow keys, with what happens said to screen readers. Each row uses `useSortableRow`.
 */
export function SortableRows({
  ids,
  nameOf,
  onMove,
  children,
}: {
  /** The rows' ids in the order shown. */
  ids: string[];
  /** What a row is called when it moves. */
  nameOf: (id: string) => string;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const step = (id: string | number) => nameOf(String(id));
  const placeOf = (id: string | number) => ids.indexOf(String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      t("Picked up {step}, at {place} of {count}.", {
        step: step(active.id),
        place: placeOf(active.id),
        count: ids.length,
      }),
    onDragOver: ({ active, over }) =>
      over
        ? t("{step} moved to {place} of {count}.", {
            step: step(active.id),
            place: placeOf(over.id),
            count: ids.length,
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      t("{step} put at {place} of {count}.", {
        step: step(active.id),
        place: placeOf(over?.id ?? active.id),
        count: ids.length,
      }),
    onDragCancel: ({ active }) =>
      t("{step} put back at {place}.", {
        step: step(active.id),
        place: placeOf(active.id),
      }),
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: t(
            "Press Space to pick up a step, the arrow keys to move it, and Space again to put it down. Escape puts it back.",
          ),
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** A row of `SortableRows`: `row` goes on the row, `handle` on what it is dragged by. */
export function useSortableRow(id: string, disabled?: boolean) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });
  return {
    row: {
      ref: setNodeRef,
      // Moved, never stretched to another row's height.
      style: { transform: CSS.Translate.toString(transform), transition },
      "data-lifted": isDragging || undefined,
    },
    handle: { ...attributes, ...listeners },
  };
}
