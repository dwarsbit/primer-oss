<p align="center">
  <img src="assets/app-icon.svg" alt="Primer app icon" height="80">
</p>

<h1 align="center">Primer</h1>

<p align="center">
  <strong>Practice, review, remember</strong><br>
  Practice for your exams from your own notes and readings, and keep what you learn on cards.
</p>

<p align="center">
  <a href="https://github.com/dwarsbit/primer-oss/actions/workflows/ci.yml"><img src="https://github.com/dwarsbit/primer-oss/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/dwarsbit/primer-oss?color=4E6B2A" alt="License"></a>
  <a href="https://primer.scholarkit.app"><img src="https://img.shields.io/badge/platform-browser-4E6B2A" alt="Platform: the browser"></a>
</p>

<p align="center">
  <a href="https://scholarkit.app/primer">Website</a> ·
  <a href="https://scholarkit.app/docs/primer/getting-started/">Getting started</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/dwarsbit/waypoint-oss">Waypoint</a> ·
  <a href="https://github.com/dwarsbit/binder-oss">Binder</a> ·
  <a href="https://github.com/dwarsbit/cursive-oss">Cursive</a>
</p>

<p align="center">
  <img src="assets/readme/today.png" alt="Primer's Today: 21 cards to review, three weak spots to practice, an exam to rehearse, the exams coming up and the last seven days" width="800">
</p>

Primer helps you practice for your exams and remember what you study. It
reads the courses, exams and topics of your study plan in
[Waypoint](https://github.com/dwarsbit/waypoint-oss), asks you questions
from your own lecture notes and readings, and brings back your cards just
before you'd forget them. Each score goes back to Waypoint, so you see how
sure you are of a topic. Without a study plan, make decks of your own.

Primer runs in the browser, at
[primer.scholarkit.app](https://primer.scholarkit.app), with a free
Scholarkit account. Cards and review are free on every plan; practice,
exam rehearsals and drafted cards come with Plus and Pro. It is open source
and one of [the Scholarkit apps](#the-scholarkit-apps).

## Features

- **Today**: the cards due now, the weak spots before your exams of the
  next four weeks, the next exam to rehearse and your last seven days.
- **Practice**: questions on a topic that get harder as you go, from your
  lecture notes in Cursive and your readings in Binder. Answer with a
  choice, a number, an equation, a sketch or a few sentences. A quick
  check is a few multiple-choice questions. With Plus and Pro.
- **Exam rehearsal**: the exam's topics mixed, against the clock, without
  hints and marked at the end. **Exams** lists every exam still to come,
  with how its topics stand. With Plus and Pro.
- **Review**: the cards due now, one at a time. Space shows the answer,
  and 1 to 4 say how well you knew it.
- **Cards**: a deck for each course, and decks for anything else. Write
  cards, take them from your highlights in Binder or the flashcard blocks
  in your Cursive notes, or import Anki's plain text.
- **Drafted cards**: the assistant drafts cards from your notes and
  readings, and you check each one before it's kept. With Plus and Pro.
- **Keep what you missed**: a question you missed in practice becomes a
  card in one click.
- **Back in Waypoint**: each practice and rehearsal adds a check to the
  topic, which Waypoint's Audit counts.

## The Scholarkit apps

Primer is one of eleven open-source apps for students and academics. One free
Scholarkit account keeps your projects together.

| App                                         | What it's for                                                   | Source code                                              |
| ------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| [Binder](https://scholarkit.app/binder)     | Collect, read and understand your sources                       | [binder-oss](https://github.com/dwarsbit/binder-oss)     |
| [Polemic](https://scholarkit.app/polemic)   | Write, compile and revise your paper in LaTeX                   | [polemic-oss](https://github.com/dwarsbit/polemic-oss)   |
| [Cursive](https://scholarkit.app/cursive)   | Turn your notes into talks, tutorials and sites                 | [cursive-oss](https://github.com/dwarsbit/cursive-oss)   |
| [Waypoint](https://scholarkit.app/waypoint) | Plan your courses, keep up and know what to review              | [waypoint-oss](https://github.com/dwarsbit/waypoint-oss) |
| [Primer](https://scholarkit.app/primer)     | Practice for your exams and keep what you learn on cards        | [primer-oss](https://github.com/dwarsbit/primer-oss)     |
| [Rapport](https://scholarkit.app/rapport)   | Turn an interview recording into a checked transcript           | [rapport-oss](https://github.com/dwarsbit/rapport-oss)   |
| [Automata](https://scholarkit.app/automata) | Build and test automata, parse with grammars and draw L-systems | [automata-oss](https://github.com/dwarsbit/automata-oss) |
| [Figure](https://scholarkit.app/figure)     | Draw diagrams for your paper, slides and notes                  | [figure-oss](https://github.com/dwarsbit/figure-oss)     |
| [Logic](https://scholarkit.app/logic)       | Make truth tables and write proofs that are checked as you go   | [logic-oss](https://github.com/dwarsbit/logic-oss)       |
| [Formula](https://scholarkit.app/formula)   | Solve equations, plot functions and check your own steps        | [formula-oss](https://github.com/dwarsbit/formula-oss)   |
| [Chart](https://scholarkit.app/chart)       | Make charts from your data, with the numbers behind them        | [chart-oss](https://github.com/dwarsbit/chart-oss)       |

## Develop

Primer is a React app in `src/` that runs in the browser only. It uses the
dialogs, account and live sync of `@scholarkit/editor` in
`packages/editor`, which it shares with Cursive, Binder and Waypoint, and
keeps its cards on the Scholarkit server.

This repository mirrors Primer's folder in the Scholarkit monorepo, where
it is developed, and is updated with every change there. Pull requests are
welcome here: an accepted one is applied in Scholarkit and comes back with
the next update. [CONTRIBUTING.md](CONTRIBUTING.md) says how.

### Requirements

- Node.js 26 or later and pnpm

### Run

```bash
pnpm install
pnpm dev          # at http://localhost:1470
```

`pnpm dev` needs the Scholarkit API on this computer, at
`http://localhost:4000` (`pnpm dev` in the Scholarkit monorepo's
`apps/api`), or the one `PRIMER_SERVER` names.

### Check

CI runs the same checks on every change.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### Build

```bash
pnpm build        # the browser app, into dist-web
```

### More

- `src/App.tsx`: the sidebar and the views
- `src/components`: the views (`Today.tsx`, `Exams.tsx`, `CourseView.tsx`,
  `Practice.tsx`, `Review.tsx`, `Cards.tsx`) and the dialogs
- `src/lib/degree.ts`: the study plan, opened over the same live sync
  Waypoint uses. Primer writes one thing back: each score, as a check under
  the topic's `#### Checks` in the course file
  ([Waypoint's format](https://github.com/dwarsbit/waypoint-oss/blob/main/docs/format.md))
- `src/lib/server.ts`: Primer's part of the Scholarkit API: decks, cards,
  reviews and practice
- `src/lib/cards.ts`: the review queue, and when each button brings a card
  back (ts-fsrs, with the same options as the server)
- `src/lib/sources.ts`: cards from Binder highlights and Cursive flashcard
  blocks. `src/lib/anki.ts` reads Anki's plain text
- `packages/degree`: reads and writes a study plan, shared with Waypoint
  ([README](packages/degree/README.md))
- `packages/quiz`: the kinds of question Practice asks
  ([README](packages/quiz/README.md))
- `docker/web`: the image of the browser build, which Scholarkit's
  **Primer web image** workflow pushes to
  `ghcr.io/dwarsbit/scholarkit-primer-web`
- [Releasing](docs/releasing.md): how a version is tagged and published
- [Content style](CONTENT.md): the rules for all public text, from the
  Polemic design system. Change them there first.
- [Interface languages](packages/i18n/README.md): every message goes
  through `t()`; `pnpm i18n` updates the catalogs in `src/locales`

## License

[GPL-3.0](LICENSE)
