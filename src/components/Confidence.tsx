import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { BARS, type Confidence } from "@scholarkit/degree/audit";
import type { Rating } from "@scholarkit/degree/year";
import { ratingLabel, ratingTone } from "@/lib/labels";

// As Waypoint's Audit shows them (apps/waypoint/src/components/AuditView.tsx).

/** The text color of a rating's tone. */
export const TONE_TEXT = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
} as const;

/** The fill of a rating's tone. */
export const TONE_FILL = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted",
} as const;

/** Four short bars, as many filled as the rating is sure. */
export function ConfidenceBars({ rating }: { rating: Rating | null }) {
  const filled = rating ? BARS[rating] : 0;
  const fill = TONE_FILL[ratingTone(rating)];
  return (
    <span className="flex flex-none gap-[3px]" aria-hidden>
      {[0, 1, 2, 3].map((n) => (
        <span
          key={n}
          className={cn("h-1.5 w-4 rounded-full", n < filled ? fill : "bg-muted")}
        />
      ))}
    </span>
  );
}

/** The rating in words, in its tone, with the trend after it. */
export function ConfidenceLabel({ confidence }: { confidence: Confidence }) {
  const Trend =
    confidence.trend === "up"
      ? TrendingUp
      : confidence.trend === "down"
        ? TrendingDown
        : null;
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1.5",
        TONE_TEXT[ratingTone(confidence.rating)],
      )}
    >
      <span className="truncate">{ratingLabel(confidence.rating)}</span>
      {Trend && (
        <Trend
          className="size-3.5 flex-none"
          aria-label={confidence.trend === "up" ? t("Going up") : t("Going down")}
        />
      )}
    </span>
  );
}

/** What the confidence rests on: "Problem set 3 · 2 of 5", "Self-rated", "No check yet". */
export function basedOn(confidence: Confidence): string {
  const last = confidence.last;
  if (!last) return t("No check yet");
  if (last.rating) return t("Self-rated");
  return t("{source} · {done} of {count}", {
    source: last.source,
    done: last.score?.done ?? 0,
    count: last.score?.total ?? 0,
  });
}
