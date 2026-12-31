import type { UpgradeOffer } from "@scholarkit/account-menu";
import { t } from "@scholarkit/i18n";

/** What the upgrade dialog says for Practice on Plus and Pro. Cards are free on every plan. */
export const quizOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Practice"),
  sentence: t(
    "Practice asks you about a topic from your lecture notes and readings, in practice or an exam rehearsal, and shows the passage each mark rests on.",
  ),
  highlight: t("Practice in Primer, from your notes and readings"),
  replaces: "study",
});

/** What the upgrade dialog says for a second class. */
export const classesOffer = (): UpgradeOffer => ({
  plan: "pro",
  feature: t("Courses"),
  title: t("Get more courses with Pro"),
  sentence: t(
    "Your plan has room for one course. With Pro, make one for every course and group you teach. Quizzes stay free.",
  ),
  highlight: t("As many courses as you teach"),
});

/** What the upgrade dialog says for Draft cards from my notes. */
export const draftOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Draft cards from my notes"),
  sentence: t(
    "Primer drafts cards on a topic from your lecture notes and readings, and you check every card before it's kept. Writing and reviewing cards stays free.",
  ),
  highlight: t("Cards drafted from your notes and readings"),
});

/** What the upgrade dialog says for Draft questions in a teacher's quiz. */
export const draftQuestionsOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Draft questions"),
  sentence: t(
    "Primer drafts questions from your own notes and readings, each with the passage it rests on. Only the ones you keep go in the quiz. Writing and sharing quizzes stays free.",
  ),
  highlight: t("Questions drafted from your notes and readings"),
});
