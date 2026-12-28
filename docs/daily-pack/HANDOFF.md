# The daily pack: handoff to Claude Code

A working prototype of the new daily challenge UI, to rebuild inside the AutoGuessr Next.js app. The gameplay is already built in the app. This is UI work.

## See the prototype
From `prototype/`, run `python3 -m http.server 8000` and open http://localhost:8000/#daily. It is plain JS and CSS with no build step. It loads some fonts from Google Fonts.

| File | What it holds |
| --- | --- |
| `daily.js`, `daily.css` | The merged design. **This is the one to build.** |
| `shell.js`, `app.css` | Shared helpers and page styles |
| `deck.js`, `looks.js`, `deck.css`, `cards.js`, `cards/` | Shared rules, pack art, sample card data and pictures |
| `cardkit.js`, `fonts/` | Card renderer, used only by "Edit card info" |
| `barn.js`, `hammer.js`, `getaway.js`, `fork.js`, `card.js` | Older ideas, rejected. Ignore. |

In `daily.js`: `TUNE0` has every timing, `World` has the card springs and dragging, `WAYS` has the five pack openings.

## The flow
1. A sealed silver pack opens one of five ways, picked at random: tear, peel, slice, hold, pull.
2. The wrapper leaves the screen completely. All ten cards fan out and stay visible for a moment, then gather into a deck. Play must not start before that.
3. The top card turns over to show the photo, with four answers.
4. Right answer: the card zooms to full screen to inspect, with Next. Wrong answer: it stays small.
5. The front card lifts, swings round and tucks in at the back of the deck. Repeat for ten cards.
6. High score, then today's leaderboard.
7. Pick 2 correctly guessed cards to keep. They go into the binder.
8. Binder with turning pages, then tomorrow's sealed pack.

Kristian's feedback: cards can be dragged around freely but never leave the screen. The binder should feel like a big collection to keep working at. No grid for the collection.

## Timings, in ms (bounce in brackets, 0 is none)
Overall speed 1. Wrapper leaves 950. Fan 700 (.2). Fan stays 900. Fan to deck 560 (.08). Flip 800 (.18). Answer fills 700. Pause 350. Zoom 800 (.16). Shuffle out 600 (.08). Shuffle in 750 (.1). Spring home 650 (.35). Pick 650 (.15). Page 650. Pocket 650 (.12). Next card steps up 520 (.15).

The app already has framer-motion 12. Its springs take a duration and a bounce, so these values should carry over; its duration is in seconds.

**Reduce Motion:** the first version skipped all motion when the phone had Reduce Motion on, so every state jumped. Use a calmer version there (shorter, no bounce or spin). Never skip.

## Where it goes in the app
Base the work on `feat/admin-sidebar`. It contains `feat/game-modes`, which has the current daily code. `main` does not.

- `app/_components/DailyChallengeScreen.tsx`: the screen to restyle
- `app/_components/DailyCompletionScreen.tsx`: the final score
- `app/_hooks/useDailyChallengeSession.ts`: round state, guesses and reveal. Keep it.
- `app/_hooks/useDailyChallengeLoader.ts`: loads the day's challenge. Keep it.

Follow the repo's `CLAUDE.md` and `AGENTS.md`, including tests first.

## Build in two parts
**Part 1, no database change:** pack opening, fan, draggable cards, flip, zoom, shuffle.

**Part 2, needs new tables or endpoints:** picking 2, the binder, sets, streak, and possibly the daily leaderboard. Agree the schema with Kristian first.

## Things to know
- **The prototype's data is sample data:** other players, scores, streak and binder contents.
- **Card pictures are pre-rendered.** Real photos need a card face built in the app. Start simple: photo, make, model, year, country, rarity. The card editor (pull request 96) has full card designs, but they aren't wired to the daily.
- **Don't show the answer early.** The front of an unanswered card shows only the photo, and the answer should arrive only with the guess response.
- **The clock:** the prototype stops it while someone inspects a card. Start each round's clock when the photo is visible, not when the pack opens.

## Database safety
- Keep `DATABASE_URL` in `.env.local` pointing at the local Docker database (localhost:5433).
- `npm run build` runs `prisma migrate deploy` on whatever `DATABASE_URL` points to. Use `npm run dev` locally.
- Vercel previews share the live database, and every Vercel build runs migrations. Never push a branch with a migration without asking Kristian.

## Not checked
The code here has been tried on Kristian's iPhone and felt smooth. Nothing has been built in the app yet.
