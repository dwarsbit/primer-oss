# Primer

Primer helps you practice for your exams. It reads the courses, exams and topics you plan in
Waypoint, keeps what you learn on cards, and runs in the browser at [primer.scholarkit.app](https://primer.scholarkit.app).

- **Today:** the weak spots before the exams of the next four weeks, as Waypoint's Audit finds
  them, with Practice for each, the next exam to rehearse, the exams coming up, and the last
  seven days.
- **Exams:** every exam still to come, with how its topics stand and Start rehearsal.
- **A course:** its topics with how sure you are of each, a quick check and Practice.
- **Practice:** practice that gets harder as you go, an exam rehearsal against the clock, or a
  quick check, from your lecture notes in Cursive and your readings in Binder. With Plus and Pro.
- **Review:** the cards due now, one at a time, each brought back just before you'd forget it
  (ts-fsrs). Space shows the answer, 1 to 4 grade it. Free on every plan.
- **Cards:** a deck for each course, and decks of your own. Write cards, take them from your
  highlights in Binder or the flashcard blocks in your Cursive notes, import Anki's plain text,
  or draft them from your notes (Plus and Pro). A question missed in Practice can be kept as a
  card.

Primer opens the study plan over the same live sync Waypoint uses
([`@scholarkit/degree`](packages/degree) reads it), and writes one thing back: each score
as a check under the topic's `#### Checks` in the course file
([Waypoint's format](https://github.com/dwarsbit/waypoint-oss/blob/main/docs/format.md)), so
Waypoint's Audit counts it. The API's side is `apps/api/src/primer.ts` in the Scholarkit monorepo,
described in its `docs/services.md`.

## The Scholarkit apps

Primer is one of six open-source apps for students and academics. One free
Scholarkit account works in all of them.

| App                                         | What it's for                                            | Source code                                              |
| ------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| [Binder](https://scholarkit.app/binder)     | Collect, read and understand your sources                | [binder-oss](https://github.com/dwarsbit/binder-oss)     |
| [Polemic](https://scholarkit.app/polemic)   | Write, compile and revise your paper in LaTeX            | [polemic-oss](https://github.com/dwarsbit/polemic-oss)   |
| [Cursive](https://scholarkit.app/cursive)   | Turn your notes into talks, tutorials and sites          | [cursive-oss](https://github.com/dwarsbit/cursive-oss)   |
| [Waypoint](https://scholarkit.app/waypoint) | Plan your courses, keep up and know what to review       | [waypoint-oss](https://github.com/dwarsbit/waypoint-oss) |
| [Primer](https://scholarkit.app/primer)     | Practice for your exams and keep what you learn on cards | [primer-oss](https://github.com/dwarsbit/primer-oss)     |
| [Rapport](https://scholarkit.app/rapport)   | Turn an interview recording into a checked transcript    | [rapport-oss](https://github.com/dwarsbit/rapport-oss)   |

## Develop

```sh
pnpm dev      # at http://localhost:1470, against the API on localhost:4000 (`pnpm dev` in apps/api)
pnpm test     # the quiz, cards, card sources, address helpers, and the language catalogs
pnpm build    # dist-web/, which docker/web serves
pnpm i18n     # brings src/locales up to date with the code
```

Set `PRIMER_SERVER` to use another API. The image is `ghcr.io/dwarsbit/scholarkit-primer-web`,
built by the Primer web image workflow and shipped with Promote.

Primer is developed in the Scholarkit monorepo, in `apps/primer`, and mirrored to
[dwarsbit/primer-oss](https://github.com/dwarsbit/primer-oss) with every change there. Pull requests are
welcome there: an accepted one is applied in Scholarkit and comes back with the next update.
[CONTRIBUTING.md](CONTRIBUTING.md) says how.

- [Changelog](CHANGELOG.md): what changed in each version
- [Releasing](docs/releasing.md): how a version is tagged and published

## License

[GPL-3.0](LICENSE)
