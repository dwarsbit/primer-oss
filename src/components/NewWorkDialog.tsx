import { useState } from "react";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { t } from "@scholarkit/i18n";
import { FIELD } from "./CardDialog";

/** A new quiz or assignment: its title, and then its page. */
export function NewWorkDialog({
  title: heading,
  placeholder,
  action,
  onMake,
  onClose,
}: {
  title: string;
  placeholder: string;
  action: string;
  /** Makes it and opens its page. */
  onMake: (title: string) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog title={heading} onClose={onClose}>
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!title.trim()) return;
          setBusy(true);
          try {
            await onMake(title.trim());
          } catch (error) {
            setProblem(messageOf(error));
            setBusy(false);
          }
        }}
      >
        <input
          autoFocus
          className={FIELD}
          aria-label={t("Title")}
          placeholder={placeholder}
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        {problem && <p className="text-xs text-destructive">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || !title.trim()}
          >
            {action}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
