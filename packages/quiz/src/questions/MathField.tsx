import { t } from "@scholarkit/i18n";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Tex } from "../Tex";

export type Field = HTMLElement & {
  value: string;
  setValue: (latex: string, options?: { silenceNotifications?: boolean }) => void;
  insert: (
    latex: string,
    options?: { focus?: boolean; selectionMode?: string; format?: string },
  ) => boolean;
  readOnly: boolean;
  menuItems: unknown[];
  inlineShortcuts: Record<string, unknown>;
  macros: Record<string, unknown>;
  mathVirtualKeyboardPolicy: string;
};

let loading: Promise<unknown> | null = null;
let loaded = false;

/** MathLive, loaded the first time a formula is asked for, with its fonts from our CSS. */
const loadMathLive = () =>
  (loading ??= import("mathlive").then(
    (module) => {
      module.MathfieldElement.fontsDirectory = null;
      module.MathfieldElement.soundsDirectory = null;
      loaded = true;
      return module;
    },
    (error: unknown) => {
      loading = null;
      throw error;
    },
  ));

/**
 * Puts the cursor in a field. MathLive's own focus() waits a moment, and gives up when the field
 * that had the cursor lets go meanwhile.
 */
export function focusOn(field: Field) {
  const sink = field.shadowRoot?.querySelector<HTMLElement>('[part="keyboard-sink"]');
  if (sink) sink.focus();
  else field.focus();
}

/** "x = 1 or x = 5" with the word in the reader's language, where it is a sign. */
export const withOr = (latex: string): string =>
  latex.replace(/\s*\\lor(?![a-zA-Z])\s*/g, () => `\\text{ ${t("or")} }`);

export interface Key {
  /** For MathLive: #@ is what stands before, #0 what is selected and #? a place to fill in. */
  insert: string;
  show: string;
  name: string;
}

/** A formula to type in. Until MathLive is there it shows the formula as it will look. */
export function MathField(props: {
  value: string;
  onChange: (latex: string) => void;
  /** What the field is, for a screen reader. */
  label: string;
  disabled?: boolean;
  /** Gets what the field holds: its last change can still be on its way. */
  onEnter?: (latex: string) => void;
  /** Backspace in an empty field. */
  onRemove?: () => void;
  /** The arrow keys leave the field. */
  onLeave?: (way: "up" | "down") => void;
  onFocus?: (field: Field) => void;
  /** Gets the field once it is there, and null when it goes. */
  onReady?: (field: Field | null) => void;
}) {
  const { value, label, disabled = false } = props;
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<Field | null>(null);
  const now = useRef(props);
  const [ready, setReady] = useState(loaded);
  useLayoutEffect(() => {
    now.current = props;
  });

  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadMathLive().then(
      () => live && setReady(true),
      // The next field tries again.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [ready]);

  useLayoutEffect(() => {
    if (!ready || !host.current) return;
    const own = document.createElement("math-field") as Field;
    own.className = "sk-quiz-math";
    own.mathVirtualKeyboardPolicy = "auto";
    own.setValue(now.current.value, { silenceNotifications: true });
    // It has to be in the page before it takes these.
    host.current.replaceChildren(own);
    own.menuItems = [];
    const or = t("or");
    // The sign between answers shows as a word, as people write it.
    own.macros = {
      ...own.macros,
      lor: { def: `\\;\\text{${or}}\\;`, args: 0, expand: false },
    };
    own.inlineShortcuts = {
      ...own.inlineShortcuts,
      // MathLive opens a place for the base, and log(100) would land in it.
      log: "\\log",
      ...(or.length > 1 ? { [or]: "\\lor" } : {}),
    };
    field.current = own;

    const keys = (event: KeyboardEvent) => {
      const { onEnter, onRemove } = now.current;
      const plain =
        !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey;
      const act =
        event.key === "Enter" && plain
          ? onEnter
          : event.key === "Backspace" && !own.value && !event.repeat
            ? onRemove
            : undefined;
      if (!act) return;
      event.preventDefault();
      event.stopPropagation();
      act(own.value);
    };
    const leave = (event: Event) => {
      const { direction } = (event as CustomEvent<{ direction: string }>).detail;
      if (direction !== "upward" && direction !== "downward") return;
      if (!now.current.onLeave) return;
      event.preventDefault();
      now.current.onLeave(direction === "upward" ? "up" : "down");
    };
    own.addEventListener("keydown", keys, { capture: true });
    own.addEventListener("move-out", leave);
    own.addEventListener("input", () => now.current.onChange(own.value));
    own.addEventListener("focusin", () => now.current.onFocus?.(own));
    now.current.onReady?.(own);
    return () => {
      now.current.onReady?.(null);
      own.remove();
      field.current = null;
    };
  }, [ready]);

  // A change that came from elsewhere.
  useLayoutEffect(() => {
    const own = field.current;
    if (own && own.value !== value) own.setValue(value, { silenceNotifications: true });
  }, [value, ready]);
  useLayoutEffect(() => {
    const own = field.current;
    if (!own) return;
    own.setAttribute("aria-label", label);
    own.readOnly = disabled;
  }, [label, disabled, ready]);

  if (!ready)
    return (
      <div className="sk-quiz-math sk-quiz-loading">
        {value ? <Tex latex={value} /> : t("Loading the math field…")}
      </div>
    );
  // The field goes in here, outside React's own children.
  return <div ref={host} className="sk-quiz-math-host" />;
}

/** The keys under a field, for what is hard to type. */
export function MathKeys({
  keys,
  field,
}: {
  keys: readonly Key[];
  /** The field they type in, or null while there is none. */
  field: () => Field | null;
}) {
  return (
    <div className="sk-quiz-keys" role="group" aria-label={t("Math keys")}>
      {keys.map((key) => (
        <button
          key={key.insert}
          type="button"
          className="sk-quiz-key"
          title={key.name}
          aria-label={key.name}
          // The field keeps the cursor.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const own = field();
            if (!own) return;
            own.insert(key.insert, {
              focus: true,
              selectionMode: "placeholder",
              format: "latex",
            });
            // Inserting this way tells nobody.
            own.dispatchEvent(new Event("input", { bubbles: true }));
          }}
        >
          <Tex latex={key.show} />
        </button>
      ))}
    </div>
  );
}
