import { useEffect, useState } from "react";
import { FileUp, FileText, LoaderCircle } from "lucide-react";
import type { ServerProject } from "@scholarkit/editor/lib/account";
import { BUTTON, Dialog, messageOf } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { IMPORT_MOST_MB, readImport } from "@/lib/import";
import { readCursive } from "@/lib/import/cursive";
import type { Found } from "@/lib/import/found";
import { server } from "@/lib/server";
import { readProject } from "@/lib/sources";
import { FIELD } from "./CardDialog";
import { FoundQuestions, type KeepQuestions } from "./FoundQuestions";

/** Questions from a file of another tool, or from the question blocks in a Cursive project. */
export function ImportQuestions({
  room,
  onKeep,
  onClose,
}: {
  /** How many more questions the quiz takes. */
  room: number;
  onKeep: KeepQuestions;
  onClose: () => void;
}) {
  const [projects, setProjects] = useState<ServerProject[] | null>(null);
  const [project, setProject] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<{ from: string; found: Found } | null>(null);

  useEffect(() => {
    let live = true;
    server.projectsIn("cursive").then(
      (found) => {
        if (!live) return;
        setProjects(found);
        setProject(found[0]?.id ?? "");
      },
      () => live && setProjects([]),
    );
    return () => {
      live = false;
    };
  }, []);

  /** Shows what `read` finds, or why there is nothing. */
  const show = async (from: string, read: () => Promise<Found>, none: string) => {
    setBusy(true);
    setProblem(null);
    try {
      const found = await read();
      if (!found.questions.length && !found.left.length) setProblem(none);
      else setResult({ from, found });
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const count = result.found.questions.length;
    return (
      <Dialog
        title={t("Import questions")}
        className="questions-dialog"
        onBack={() => setResult(null)}
        onClose={onClose}
      >
        <FoundQuestions
          intro={
            count === 0
              ? t("Nothing in {name} can come along.", { name: result.from })
              : tn(
                  count,
                  "One question from {name}. Only what you keep goes in the quiz.",
                  "{count} questions from {name}. Only what you keep goes in the quiz.",
                  { name: result.from },
                )
          }
          found={result.found}
          room={room}
          onKeep={onKeep}
          onClose={onClose}
        />
      </Dialog>
    );
  }

  return (
    <Dialog
      title={t("Import questions")}
      className="questions-dialog"
      onClose={onClose}
    >
      <p className="mt-1 text-[13px] text-muted-foreground">
        {t("You check every question before it goes in the quiz.")}
      </p>
      <section className="found-from">
        <FileUp aria-hidden />
        <div>
          <h3>{t("From a file")}</h3>
          <p>
            {t(
              "GIFT or Moodle XML. In Moodle, open the question bank, choose Export and pick one of the two.",
            )}
          </p>
          <label
            className={cn(
              BUTTON,
              "mt-2 inline-flex cursor-pointer items-center gap-1.5",
              busy && "pointer-events-none opacity-60",
            )}
          >
            {t("Choose a file")}
            <input
              type="file"
              accept=".xml,.txt,.gift,text/xml,application/xml,text/plain"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (file.size > IMPORT_MOST_MB * 1024 * 1024)
                  return setProblem(
                    t(
                      "That file is over {size} MB. Export fewer questions at a time.",
                      {
                        size: IMPORT_MOST_MB,
                      },
                    ),
                  );
                void show(
                  file.name,
                  async () => readImport(await file.text()),
                  t("No questions in that file."),
                );
              }}
            />
          </label>
        </div>
      </section>
      <section className="found-from">
        <FileText aria-hidden />
        <div>
          <h3>{t("From Cursive")}</h3>
          <p>{t("The quiz, blanks, order and exercise blocks in a project.")}</p>
          {projects === null ? (
            <LoaderCircle
              className="mt-2 size-4 animate-spin text-muted-foreground"
              aria-label={t("Loading")}
            />
          ) : projects.length === 0 ? (
            <p className="mt-2">{t("You have no projects in Cursive yet.")}</p>
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <Select
                className={FIELD}
                aria-label={t("Project")}
                value={project}
                options={projects.map((one) => ({ value: one.id, label: one.name }))}
                onChange={setProject}
              />
              <button
                type="button"
                className={cn(BUTTON, "flex-none")}
                disabled={busy || !project}
                onClick={() =>
                  void show(
                    projects.find((one) => one.id === project)!.name,
                    async () => readCursive(await readProject(project)),
                    t(
                      "No question blocks in that project yet. Add one in Cursive with /quiz.",
                    ),
                  )
                }
              >
                {t("Find questions")}
              </button>
            </div>
          )}
        </div>
      </section>
      <div aria-live="polite" className="min-h-5 text-[13px]">
        {problem ? (
          <p className="mt-3 text-destructive">{problem}</p>
        ) : (
          busy && (
            <LoaderCircle
              className="mt-3 size-4 animate-spin text-muted-foreground"
              aria-label={t("Loading")}
            />
          )
        )}
      </div>
      <div className="mt-2 flex justify-end">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
      </div>
    </Dialog>
  );
}
