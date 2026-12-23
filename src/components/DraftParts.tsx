import { useEffect, useRef, useState } from "react";
import { BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { t } from "@scholarkit/i18n";
import type { QuizSaver, SaveState } from "@/lib/quiz-saver";

/** What the pages of a quiz and of an assignment share: saving, and publishing changes. */

/** Saves what is waiting when someone looks away or leaves, and then says that it changed. */
export function useKeepSaved(
  saver: Pick<QuizSaver, "flush" | "stop" | "dirty">,
  onChanged: () => void,
) {
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  });
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    const leave = (event: BeforeUnloadEvent) => {
      if (!saver.dirty) return;
      void saver.flush();
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", leave);
      void saver.flush().then(() => {
        saver.stop();
        changed.current();
      });
    };
  }, [saver]);
  return changed;
}

/** Students get the work as it was shared until its changes are published. */
export function Publish({
  waiting,
  onPublish,
}: {
  /** What has to be done first, or null. */
  waiting: string | null;
  onPublish: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="quiz-notice quiz-behind">
      <span>{problem ?? waiting ?? t("Students don't have your changes yet.")}</span>
      <button
        type="button"
        className={BUTTON}
        disabled={busy || waiting !== null}
        onClick={() => {
          setBusy(true);
          setProblem(null);
          onPublish().then(
            () => setBusy(false),
            (error: unknown) => {
              setProblem(messageOf(error));
              setBusy(false);
            },
          );
        }}
      >
        {t("Publish changes")}
      </button>
    </div>
  );
}

export function Saved({ state }: { state: SaveState }) {
  const text =
    state.kind === "saved"
      ? t("Saved")
      : state.kind === "saving"
        ? t("Saving…")
        : state.kind === "offline"
          ? t("Not saved yet. Trying again…")
          : t("Not saved");
  return (
    <span className="text-xs text-muted-foreground" role="status">
      {text}
    </span>
  );
}

/** Why nothing is saved any more: another window changed it, or the server refused. */
export function SaveNotice({
  state,
  onReload,
}: {
  state: SaveState;
  onReload: () => void;
}) {
  return (
    <>
      {state.kind === "outdated" && (
        <div className="quiz-notice" role="alert">
          <span>
            {t(
              "This was changed in another window. Load it again to go on: what you wrote here since isn't in it.",
            )}
          </span>
          <button type="button" className={BUTTON} onClick={onReload}>
            {t("Load again")}
          </button>
        </div>
      )}
      {state.kind === "refused" && (
        <div className="quiz-notice" role="alert">
          <span>{t("Not saved: {reason}", { reason: state.message })}</span>
        </div>
      )}
    </>
  );
}
