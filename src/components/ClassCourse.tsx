import { useState } from "react";
import { Link2, LoaderCircle } from "lucide-react";
import type {
  ClassCourse,
  PrimerClassResponse,
  QuizTopic,
} from "@scholarkit/contracts";
import { projectPage } from "@scholarkit/account-menu/addresses";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import type { ServerProject } from "@scholarkit/editor/lib/account";
import { t } from "@scholarkit/i18n";
import { quizTopicOf } from "@/lib/class-course";
import { useAllCourses } from "@/lib/degree";
import { courseColor } from "@/lib/labels";
import { server } from "@/lib/server";
import { FIELD } from "./CardDialog";

/** Over a class's work: the Waypoint course it follows, or how to let it follow one. */
export function CourseBar({
  group,
  onPick,
}: {
  group: PrimerClassResponse;
  onPick: () => void;
}) {
  const { waypoint, template } = group;
  return (
    <div className="course-bar">
      <Link2 className="size-3.5 flex-none text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1">
        {waypoint ? (
          <>
            <span>
              {t("Follows {course} in Waypoint.", { course: waypoint.title })}
            </span>{" "}
            <span className="text-muted-foreground">
              {template
                ? t(
                    "Weeks and topics come from the course, and due dates show in the study plans of students who follow it.",
                  )
                : t(
                    "Weeks and topics come from the course. Publish it as a template, and due dates show in the study plans of students who follow it.",
                  )}
            </span>{" "}
            {template ? (
              <a href={template.url} target="_blank" rel="noreferrer">
                {t("See the template")}
              </a>
            ) : (
              <a href={projectPage("waypoint", waypoint.project)}>
                {t("Open Waypoint")}
              </a>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">
            {t(
              "Is this class a course in Waypoint? Then its quizzes go by week and topic.",
            )}
          </span>
        )}
      </p>
      <button type="button" className="course-bar-pick" onClick={onPick}>
        {waypoint ? t("Change") : t("Pick the course…")}
      </button>
    </div>
  );
}

/** Picks the course of a study plan a class follows. */
export function CourseDialog({
  group,
  plans,
  onSaved,
  onClose,
}: {
  group: { id: string; name: string; waypoint: ClassCourse | null };
  /** The teacher's study plans. */
  plans: ServerProject[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [plan, setPlan] = useState(
    plans.find((one) => one.id === group.waypoint?.project)?.id ?? plans[0]?.id ?? "",
  );
  const [picked, setPicked] = useState<string | null>(group.waypoint?.course ?? null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { state, courses } = useAllCourses(plan || null);
  const course = courses.find((one) => one.course.path === picked)?.course;
  const save = (waypoint: ClassCourse | null) => {
    setBusy(true);
    setProblem(null);
    server.changeClass(group.id, { waypoint }).then(onSaved, (error: unknown) => {
      setProblem(messageOf(error));
      setBusy(false);
    });
  };
  return (
    <Dialog
      title={t("Course of {name} in Waypoint", { name: group.name })}
      className="share-dialog"
      onClose={onClose}
    >
      <div className="mt-3 grid gap-3 text-[13px]">
        <p className="text-muted-foreground">
          {t(
            "Quizzes then show the week they belong to, and you can say which topic each is about. Your study plan doesn't change.",
          )}
        </p>
        {plans.length > 1 && (
          <div className="share-row">
            <span>{t("Study plan")}</span>
            <Select
              className={FIELD}
              aria-label={t("Study plan")}
              value={plan}
              options={plans.map((one) => ({ value: one.id, label: one.name }))}
              onChange={(value) => {
                setPlan(value);
                setPicked(null);
              }}
            />
          </div>
        )}
        <div className="share-row">
          <span>{t("Course")}</span>
          {state === "loading" ? (
            <LoaderCircle className="size-4 animate-spin" aria-label={t("Loading")} />
          ) : (
            <Select
              className={FIELD}
              aria-label={t("Course")}
              placeholder={
                courses.length || state === "failed"
                  ? t("Pick a course")
                  : t("No courses in this study plan")
              }
              disabled={!courses.length}
              value={course ? course.path : ""}
              options={courses.map(({ year, course: one }) => ({
                value: one.path,
                label: one.title,
                note: year.name,
                icon: (
                  <span
                    className="course-dot"
                    style={{ background: courseColor(one.color) }}
                  />
                ),
              }))}
              onChange={setPicked}
            />
          )}
        </div>
        {(problem || state === "failed") && (
          <p className="text-xs text-destructive" role="alert">
            {problem ?? t("This study plan didn't open. Try again in a moment.")}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2">
          {group.waypoint && (
            <button
              type="button"
              className={`${BUTTON} mr-auto`}
              disabled={busy}
              onClick={() => save(null)}
            >
              {t("Stop following")}
            </button>
          )}
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={busy || !course}
            onClick={() =>
              course &&
              save({ project: plan, course: course.path, title: course.title })
            }
          >
            {t("Follow this course")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

const NONE = "";

/** The topic of the class's course a quiz is about. */
export function TopicSelect({
  waypoint,
  value,
  disabled,
  onChange,
}: {
  waypoint: ClassCourse;
  value: QuizTopic | null;
  disabled: boolean;
  onChange: (topic: QuizTopic | null) => void;
}) {
  const { courses } = useAllCourses(waypoint.project);
  const topics = (
    courses.find((one) => one.course.path === waypoint.course)?.course.topics ?? []
  ).map(quizTopicOf);
  // A topic that was renamed or removed since stays picked.
  const kept =
    value &&
    (topics.find((one) => value.id && one.id === value.id) ??
      topics.find((one) => one.title === value.title));
  const all = value && !kept ? [value, ...topics] : topics;
  return (
    <Select
      className={FIELD}
      aria-label={t("Topic")}
      disabled={disabled || !all.length}
      value={(kept ?? value)?.title ?? NONE}
      options={[
        {
          value: NONE,
          label: all.length ? t("No topic") : t("No topics in the course"),
        },
        ...all.map(({ title }) => ({ value: title, label: title })),
      ]}
      onChange={(title) => onChange(all.find((one) => one.title === title) ?? null)}
    />
  );
}
