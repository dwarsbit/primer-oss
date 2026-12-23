import type { QuizMasterKey } from "@scholarkit/contracts";
import { GripVertical } from "lucide-react";
import { arrayMove, SortableRows, useSortableRow } from "../Sortable";
import { TextWithMath } from "../Tex";

function Step({
  item,
  text,
  place,
  disabled,
  right,
}: {
  item: number;
  text: string;
  place: number;
  disabled?: boolean;
  right?: boolean;
}) {
  const { row, handle } = useSortableRow(`step-${item}`, disabled);
  return (
    <li
      {...row}
      className="sk-quiz-step"
      data-right={right === undefined ? undefined : String(right)}
      {...handle}
    >
      <span className="sk-quiz-step-number">{place + 1}</span>
      <span className="sk-quiz-grow">
        <TextWithMath text={text} />
      </span>
      {!disabled && <GripVertical size={14} aria-hidden className="sk-quiz-muted" />}
    </li>
  );
}

/** Put in order: drag the steps, or pick one with Space and move it with the arrow keys. */
export function Order({
  items,
  order,
  onChange,
  disabled,
  answer,
}: {
  items: string[];
  /** The items' places as shown now, first to last. */
  order: number[];
  onChange: (order: number[]) => void;
  disabled?: boolean;
  /** After marking: the right order. */
  answer?: Extract<QuizMasterKey, { kind: "order" }>;
}) {
  return (
    <SortableRows
      ids={order.map((item) => `step-${item}`)}
      nameOf={(id) => items[Number(id.slice(5))] ?? ""}
      onMove={(from, to) => onChange(arrayMove(order, from, to))}
    >
      <ol className="sk-quiz-steps">
        {order.map((item, place) => (
          <Step
            key={item}
            item={item}
            text={items[item]!}
            place={place}
            disabled={disabled}
            right={answer ? answer.order[place] === item : undefined}
          />
        ))}
      </ol>
    </SortableRows>
  );
}
