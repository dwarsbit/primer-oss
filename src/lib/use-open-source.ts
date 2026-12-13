import { pageAddress } from "@scholarkit/account-menu/addresses";
import { binderItemAddress } from "@scholarkit/editor/references/binders";
import type { QuizCandidate } from "./quiz";

/** Opens a page of Scholarkit (/cursive/projects/<id> is on cursive.<domain>) in a new tab. */
export const openTab = (path: string) =>
  void window.open(pageAddress(path), "_blank", "noopener");

/** Opens where a question comes from: the notes page in Cursive, or the reading in Binder. */
export function useOpenSource() {
  return (source: QuizCandidate) => {
    if (source.kind === "reading")
      openTab(
        binderItemAddress({
          id: source.binder.binder,
          path: source.binder.path,
          name: "",
          item: source.binder.item,
          version: "",
        }),
      );
    else
      openTab(
        `/cursive/projects/${encodeURIComponent(source.source.project)}?${new URLSearchParams(
          { page: source.source.path ?? "" },
        ).toString()}`,
      );
  };
}
