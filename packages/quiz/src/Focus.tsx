import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { t } from "@scholarkit/i18n";

/**
 * Focus mode: only the questions, over the whole screen. Escape leaves it, in full screen by the
 * browser and elsewhere (an iPhone has no full screen for pages) by the page.
 */
export function useFocusMode(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  const change = useCallback((next: boolean) => {
    setOn(next);
    // Only a click or a key may ask for it; without it the questions still fill the window.
    if (next) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    if (!on) return;
    const left = () => {
      if (!document.fullscreenElement) setOn(false);
    };
    const key = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.fullscreenElement
      )
        change(false);
    };
    document.addEventListener("fullscreenchange", left);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", left);
      window.removeEventListener("keydown", key);
    };
  }, [on, change]);
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  return [on, change];
}

/** Starts focus mode. */
export function FocusButton({
  className,
  onClick,
}: {
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={className}
      title={t("Full screen, with only the questions")}
      onClick={onClick}
    >
      <Maximize2 className="sk-quiz-focus-icon" aria-hidden />
      {t("Focus")}
    </button>
  );
}

/** The questions, on their page or, in focus mode, over the whole screen. */
export function FocusFrame({
  on,
  title,
  onLeave,
  children,
}: {
  on: boolean;
  title: string;
  onLeave: () => void;
  children: ReactNode;
}) {
  const leave = useRef<HTMLButtonElement>(null);
  // The button that started it is under the questions now.
  useEffect(() => {
    if (on) leave.current?.focus({ preventScroll: true });
  }, [on]);
  return (
    <div className={on ? "sk-quiz-focus" : undefined}>
      {on && (
        <div className="sk-quiz-focus-bar">
          <span className="sk-quiz-focus-title">{title}</span>
          <button
            ref={leave}
            type="button"
            className="sk-quiz-focus-leave"
            onClick={onLeave}
          >
            <Minimize2 className="sk-quiz-focus-icon" aria-hidden />
            {t("Leave focus")}
          </button>
        </div>
      )}
      {/* The same element in both, so nothing that was answered is lost. */}
      <div className="sk-quiz-focus-page">{children}</div>
    </div>
  );
}
