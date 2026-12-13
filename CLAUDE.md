# Notes for agents

- Every piece of user-facing text (interface strings, errors, docs, README, changelog) follows [CONTENT.md](CONTENT.md). It is Polemic's content style; where it says Polemic, read Primer.
- The interface follows the Polemic UI kit, as Cursive, Binder and Waypoint do: the editor package's tokens (mauve grays), with moss green `#4E6B2A` as Primer's one tint (`src/index.css`), 28px rows, sentence case.
- Primer runs in the browser only, on the Scholarkit API (`apps/api/src/primer.ts` in Scholarkit). It reads and writes Waypoint's study plans through `packages/degree`; a change to Waypoint's format starts in Waypoint's `docs/format.md`.
- Cards and Review are free on every plan. Practice, rehearsal and drafted cards use our model, with Plus and Pro.
- Every change, feature or bug fix adds its line to the `## X.Y.Z (unreleased)` section at the top of [CHANGELOG.md](CHANGELOG.md), in the same pull request. Start that section with the next version if there is none: a minor bump for new features, a patch bump for fixes only. Changes the reader doesn't see (CI, refactors, tests) get no line.
- Releases are cut from that section by the Primer release workflow in Scholarkit; see [docs/releasing.md](docs/releasing.md). A release tags the version and publishes its notes; the browser app itself goes live with Promote.
- Primer is developed in the Scholarkit monorepo, in `apps/primer`, and mirrored to the public `dwarsbit/primer-oss` repository (GPL-3.0) on every change. Change it in Scholarkit: the next mirror overwrites changes made in the public repository. Keep it buildable on its own there: it may use the workspace's shared packages, nothing from other apps.
- The workflows in `.github/` run in the public repository, not in Scholarkit: CI and the release.
- Before you push: `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` for `@scholarkit/primer`.
