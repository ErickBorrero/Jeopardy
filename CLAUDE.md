# Family game night

How the repo works is in README.md; each game has its own README in `games/<game>/`.

Before starting work, read the log on the `pending-changes` branch: `games/<game>/log.md` for one game, `docs/log.md` for shared code, what's live and new game ideas. Each has the work log, the roadmap and what's still undecided. Add a dated entry there after each work session. The repo is public, so keep anything personal about the family out of them: ages, grades, email addresses, logins.

Rules for any change:

1. Run `npm test` and `npm run check:sheet` before saying something is done and before every push. Say plainly whether they passed. A red FAIL means it doesn't go out: never skip, weaken or delete a check to get past it, and never push with `--no-verify`.
2. "NOT CHECKED" (the Google Sheet can't be reached from here) is not a pass. Say so; Netlify checks it before the site goes live.
3. Every bug that gets fixed gets a check in `tests/` in the same change. Put the bug back, see the check fail, then restore the fix.
4. A new game gets its own 3D picture, a box in the closet and a slice on the prize wheel (`shared/home/games.js`, how: `art/README.md`). It's added to `tests/games-open.test.jsx`, gets a test of a whole game, and its sheet tab gets a rule in `tests/sheet-rules.js`.
5. All work waits on the `pending-changes` branch, which can go to GitHub any time. Merge into `main` only when the owner says so: every push to `main` is a Netlify deploy that uses credits.
