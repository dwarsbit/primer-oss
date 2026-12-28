// Setting up a statistical test, with Chart's engine. This file loads when a question needs it.

import "@scholarkit/chart-editor/chart.css";
import { fitsIn, saidOf, SORTS, testOfSmall } from "@scholarkit/chart";
import { Letters, MarginLine, Pick, SAY, TypeIcon } from "@scholarkit/chart-editor";
import type { ChartTable, TestLook, TestSort } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import {
  CircleHelp,
  Grid2x2,
  Repeat,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useMemo } from "react";
import type { TestDraft } from "./answers";
import { DataTable } from "./Data";
import { sortName } from "./words";
import type { WorkProps } from "./Worked";

const ICONS: Record<TestSort, LucideIcon> = {
  groups: Users,
  moments: Repeat,
  numbers: TrendingUp,
  categories: Grid2x2,
};

/** What the places of a test are called. */
const placesOf = (
  sort: TestSort,
): Array<{ place: "first" | "second"; label: string }> =>
  (
    ({
      groups: [t("Compare"), t("Between")],
      moments: [t("First moment"), t("Second moment")],
      numbers: [t("One number"), t("The other")],
      categories: [t("One column"), t("The other")],
    }) satisfies Record<TestSort, string[]>
  )[sort].map((label, n) => ({ place: n ? "second" : "first", label }));

/** Another sort of question keeps the columns that still fit. */
function withSort(look: TestDraft, sort: TestSort, columns: ChartTable): TestDraft {
  const kept = (place: "first" | "second") =>
    look[place] !== null && fitsIn(columns, sort, place).includes(look[place])
      ? look[place]
      : null;
  return { ...look, sort, first: kept("first"), second: kept("second") };
}

/** What a test says of the question's table: the answer, and the sentence for a paper. */
export function TestShown({ columns, look }: { columns: ChartTable; look: TestLook }) {
  const said = useMemo(() => {
    const found = testOfSmall(columns, look);
    return found && found.result.is !== "refusal"
      ? saidOf(found.chart, found.result, SAY)
      : null;
  }, [columns, look]);
  return said ? (
    <div className="sk-quiz-result">
      <p>
        <b>{said.answer}</b> {said.why}
      </p>
      {said.margin && <MarginLine margin={said.margin} />}
      <p className="sk-quiz-muted">
        {said.test}. <Letters text={said.paper} />
      </p>
    </div>
  ) : null;
}

/** The question a test answers, its columns and who was measured: nothing is suggested. */
export function TestWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
  bare = false,
}: WorkProps<"test">) {
  const { columns } = question;
  const { look } = draft;
  const { sort } = look;
  const change = (own: Partial<TestDraft>) =>
    onChange({ kind: "test", look: { ...look, ...own } });
  const points = found?.evidence?.is === "test" ? found.evidence.points : [];
  const wrong = new Set(points.flatMap((one) => (one.right ? [] : [one.what])));
  const right = points.length > 0 && !wrong.size;
  const people = sort === "groups" || sort === "moments";
  return (
    <div className="sk-quiz-work sk-quiz-charting">
      <fieldset disabled={disabled}>
        <div
          className="cht-kinds"
          role="group"
          aria-label={t("What the test finds out")}
          data-wrong={wrong.has("sort") || undefined}
        >
          {SORTS.map((one) => {
            const Icon = ICONS[one];
            return (
              <button
                key={one}
                type="button"
                aria-pressed={one === sort}
                onClick={() =>
                  onChange({ kind: "test", look: withSort(look, one, columns) })
                }
              >
                <Icon aria-hidden />
                <span>{sortName(one)}</span>
              </button>
            );
          })}
        </div>
        {sort && (
          <div className="cht-picks">
            <span className="cht-picks" data-wrong={wrong.has("columns") || undefined}>
              {placesOf(sort).map(({ place, label }) => {
                const at = look[place];
                const now = at === null ? undefined : columns[at];
                return (
                  <Pick
                    key={place}
                    label={label}
                    entries={fitsIn(columns, sort, place).map((one) => ({
                      label: columns[one]!.name,
                      icon: <TypeIcon type={columns[one]!.type} />,
                      checked: one === at,
                      onSelect: () => change({ [place]: one }),
                    }))}
                  >
                    {now ? (
                      <>
                        <TypeIcon type={now.type} />
                        {now.name}
                      </>
                    ) : (
                      t("Choose a column")
                    )}
                  </Pick>
                );
              })}
            </span>
            {people && (
              <span data-wrong={wrong.has("same") || undefined}>
                <Pick
                  label={t("Who or what was measured")}
                  entries={[true, false].map((same) => ({
                    label: sameName(same),
                    checked: look.same === same,
                    onSelect: () => change({ same }),
                  }))}
                >
                  {look.same === null ? t("Choose") : sameName(look.same)}
                </Pick>
              </span>
            )}
            {sort !== "categories" && (
              <span data-wrong={wrong.has("ranks") || undefined}>
                <Pick
                  label={t("The test uses")}
                  entries={[false, true].map((ranks) => ({
                    label: ranksName(ranks),
                    checked: look.ranks === ranks,
                    onSelect: () => change({ ranks }),
                  }))}
                >
                  {ranksName(look.ranks)}
                </Pick>
              </span>
            )}
          </div>
        )}
      </fieldset>
      <div className="sk-quiz-data">
        <div>
          <DataTable columns={columns} used={sort ? [look.first, look.second] : []} />
        </div>
      </div>
      {right && sort ? (
        <TestShown
          columns={columns}
          look={{ ...look, sort, same: look.same ?? false }}
        />
      ) : (
        !bare && (
          <p className="sk-quiz-result" data-empty>
            <CircleHelp aria-hidden />
            {t("The result shows when your test is right.")}
          </p>
        )
      )}
    </div>
  );
}

const sameName = (same: boolean) =>
  same ? t("The same ones each time") : t("Different ones");
const ranksName = (ranks: boolean) =>
  ranks ? t("The order of the values") : t("The values themselves");
