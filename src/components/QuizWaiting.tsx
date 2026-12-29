import { LoaderCircle } from "lucide-react";
import { QUIET_BUTTON } from "@scholarkit/editor/components/Dialog";
import { t, tn } from "@scholarkit/i18n";
import type { QuizCandidate } from "@/lib/quiz";
import type { QuizStyle } from "@/lib/quiz-master";

const WRITING: Record<QuizStyle, () => string> = {
  practice: () => t("Writing your practice quiz"),
  exam: () => t("Writing your exam rehearsal"),
  quick: () => t("Writing your quick check"),
};

/** The width of each answer in the outline. */
const ANSWERS = ["36%", "44%", "29%", "40%"];

/** While a quiz is being written: how it goes, over a grey outline of its first question. */
export function QuizWaiting({
  style,
  sources,
  onStop,
}: {
  style: QuizStyle;
  /** The material of each topic: the topics of an exam can share some. */
  sources: QuizCandidate[][];
  onStop: () => void;
}) {
  const count = new Set(sources.flat().map((one) => one.key)).size;
  return (
    <>
      <div
        className="flex items-center gap-3 rounded-lg bg-[var(--tint-soft)] py-2.5 pr-2 pl-3.5"
        role="status"
      >
        <LoaderCircle
          className="size-4 flex-none animate-spin text-[var(--tint)]"
          aria-hidden
        />
        <p className="min-w-0 flex-1">
          <b className="font-semibold">{WRITING[style]()}</b>
          <span className="block text-xs text-muted-foreground">
            {[
              count > 0 &&
                tn(
                  count,
                  "From one of your notes and readings.",
                  "From {count} of your notes and readings.",
                ),
              t("This takes a minute or two, and goes on if you leave."),
            ]
              .filter(Boolean)
              .join(" ")}
          </span>
        </p>
        <button type="button" className={QUIET_BUTTON} onClick={onStop}>
          {t("Stop")}
        </button>
      </div>
      <div className="quiz-outline" aria-hidden>
        <div className="mt-6 flex items-center gap-1">
          {Array.from({ length: 8 }, (_, n) => (
            <i key={n} className="h-1 flex-1" />
          ))}
          <i className="ml-2 h-4 w-20" />
        </div>
        <i className="mt-4 h-2.5 w-[15%]" />
        <i className="mt-3 h-3.5 w-[94%]" />
        <i className="mt-2 h-3.5 w-[58%]" />
        <div className="mt-5 grid gap-2">
          {ANSWERS.map((width) => (
            <div
              key={width}
              className="flex h-10 items-center gap-3 rounded-lg border px-3"
            >
              <i className="size-3.5 flex-none rounded-full" />
              <i className="h-2.5" style={{ width }} />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <i className="h-7 w-14 rounded-md" />
          <i className="h-7 w-18 rounded-md" />
        </div>
      </div>
    </>
  );
}
