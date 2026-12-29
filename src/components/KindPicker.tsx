import { useState } from "react";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { ASKED_KINDS, KINDS } from "@scholarkit/quiz";

const LABELS = { ...ASKED_KINDS, ...KINDS };
type Kind = keyof typeof LABELS;

/** Which kinds of question to ask: those that fit the course, and the rest behind a button. */
export interface KindPicker<K extends Kind> {
  /** The kinds that are on. */
  kinds: K[];
  /** The kinds to show: those that fit first. */
  shown: K[];
  /** Whether there are kinds that don't fit, and whether they show. */
  more: boolean;
  open: boolean;
  onOpen: (open: boolean) => void;
  onKind: (kind: K) => void;
}

/**
 * The kinds that fit are on at first, but for those that can't be answered here. The course can
 * change meanwhile: what a person turned on or off stays that way.
 */
export function useKinds<K extends Kind>(
  offered: readonly K[],
  fitting: readonly Kind[],
  answerable: readonly Kind[] = offered,
): KindPicker<K> {
  const [chosen, setChosen] = useState<Partial<Record<Kind, boolean>>>({});
  const [open, setOpen] = useState(false);
  const fits = (kind: K) => fitting.includes(kind);
  const isOn = (kind: K) => chosen[kind] ?? (fits(kind) && answerable.includes(kind));
  const rest = offered.filter((kind) => !fits(kind));
  return {
    kinds: offered.filter(isOn),
    shown: [...offered.filter(fits), ...rest.filter((kind) => open || isOn(kind))],
    more: rest.some((kind) => !isOn(kind)),
    open,
    onOpen: setOpen,
    onKind: (kind) => setChosen({ ...chosen, [kind]: !isOn(kind) }),
  };
}

export function KindPills<K extends Kind>({
  picker: { kinds, shown, more, open, onOpen, onKind },
  className,
}: {
  picker: KindPicker<K>;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {shown.map((kind) => {
        const { label, icon: Icon } = LABELS[kind];
        const on = kinds.includes(kind);
        return (
          <button
            key={kind}
            type="button"
            className={cn("quiz-pill", on && "quiz-pill-on")}
            aria-pressed={on}
            // At least one kind stays on.
            disabled={on && kinds.length === 1}
            onClick={() => onKind(kind)}
          >
            <Icon aria-hidden />
            {t(label)}
          </button>
        );
      })}
      {(more || open) && (
        <button
          type="button"
          className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={open}
          onClick={() => onOpen(!open)}
        >
          {open ? t("Fewer kinds") : t("More kinds")}
        </button>
      )}
    </div>
  );
}
