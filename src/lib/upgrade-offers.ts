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

/** What the upgrade dialog says for Draft cards from my notes. */
export const draftOffer = (): UpgradeOffer => ({
  plan: "plus",
  feature: t("Draft cards from my notes"),
  sentence: t(
    "Primer drafts cards on a topic from your lecture notes and readings, and you check every card before it's kept. Writing and reviewing cards stays free.",
  ),
  highlight: t("Cards drafted from your notes and readings"),
});
