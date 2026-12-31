# Podium cards leaderboard: handover for Claude Code

Kristian picked this design on December 30, 2026. It replaces the current `/leaderboard` screen and covers every game mode. No database change is needed. Nothing here has been pushed or built in the repo.

## 1. See the prototype first

```
cd docs/podium-leaderboard/prototype && python3 -m http.server 8000
```

Open http://localhost:8000. **Try other states**, in the bar on top, switches between: today's daily not played, cards to choose, or played; first place; no score yet; two players; empty; loading; error; member rings; Higher or Lower off; Card Battle on; calmer motion. The bar isn't part of the design. **Phone size** shows on wide windows.

| File | What it is |
| --- | --- |
| `prototype/podium.js` | The design. `getBoard()` answers in the shape the new API should; `getChallenge()` decides what the play button says and starts |
| `prototype/podium.css` | All its styles |
| `prototype/core.js`, `data.js`, `avatars.js`, `base.css`, `shell.js` | Prototype plumbing and made-up players. Don't port these |
| `prototype/art/overall.webp`, `battle.webp` | Card pictures for Overall and Card Battle, which have none in the repo |
| `packs-full/*.webp` | Foil packs at 800 x 1164, one per board. Overall is new |
| `reference-query.sql` | Both queries the board needs, tested on Postgres 16 with this repo's migrations |

The prototype is plain JavaScript to look at. Build it with the repo's own components, not by pasting.

## 2. Branches

Checked on GitHub, December 30, 12:20 PM Toronto. The build needs **two** branches:

1. **`feat/card-versions`** (`9422ca2`): already contains player accounts and avatars, the daily calendar, game modes, the card storm homepage, the deck, the admin card editor and the card battle stats.
2. **`feat/card-back`** (`46e6905`): the shared card back. It is not in the first one.

```
git fetch origin
git switch -c feat/podium-leaderboard origin/feat/card-versions
git merge origin/feat/card-back
```

The merge has one conflict, in the imports of `app/_components/Deck/DeckCardViewer.tsx`. Keep both lines (`cn` and `CardBack`). The leaderboard itself doesn't draw the card back, so if the merge is a nuisance, `feat/card-versions` alone is enough to build and test this screen.

If there is newer work on this computer that isn't on GitHub, start from that instead.

## 3. What the code does today

- `app/leaderboard/page.tsx` renders `app/_components/LeaderboardScreen.tsx`, which fetches `/api/leaderboard?period=&mode=`. `ResultsScreen` links to `/leaderboard?mode=`: keep that working.
- `app/api/leaderboard/route.ts` returns the top 20 **games**, so one player can fill several rows. "All modes" compares raw scores between modes, which isn't fair: Time Attack counts cars, the others count points.
- The daily has a separate route, `app/api/daily-challenge/[date]/leaderboard/route.ts`, for one day only.
- `LEADERBOARD_MODES` in `app/lib/modes.ts` leaves the daily out. The same flag (`hasLeaderboard`) also decides whether a game asks for initials. **Don't switch it on for the daily.** Add a separate list for the boards.

### What the API has to add

| The board needs | Sent today? | Database change? |
| --- | --- | --- |
| One row per player, with their best result | No, one per game | No |
| The player's own place, even outside the top 20 | No | No |
| The next player to pass, and by how much | No | No |
| Overall, by season points | No | No |
| The daily, for today, this week and all time | Only one day, on its own route | No |
| Places in every mode, for the backs of the cards | No | No |
| Shared places when scores are equal | No | No |
| How many players are on the board | No | No |

Everything comes from `GameSession`, `DailyChallengeSession` and `Player` as they are. On made-up data with 5,000 players and 100,000 games, each query took under 0.3 seconds for all time and about 0.02 seconds for a week. If all time gets slow later, an index on `GameSession` would help, but that is a migration: ask Kristian first.

## 4. The data

Suggested: `GET /api/leaderboard?board=overall|daily|easy|…&period=day|week|alltime`.

```ts
interface Leaderboard {
  entries: LeaderboardEntry[];       // the top 20
  // Null when the player has no result on this board. toPass is the next better result above them.
  you: (LeaderboardEntry & { toPass: { name: string; gap: number } | null }) | null;
  total: number;                     // players on the board
}
interface LeaderboardEntry {
  place: number;
  isTied: boolean;
  isYou: boolean;
  name: string;                      // username, or a guest's initials
  isGuest: boolean;
  level: number | null;
  avatarId: AvatarId | null;
  hasRing: boolean;                  // false for everyone until memberships exist
  score: number;                     // in the board's own unit
  detail: string | null;             // what sits under the score
  places: Partial<Record<ModeId, number>>; // the top three and the player on every board; on Overall, everyone
}
```

- `reference-query.sql` has `board` (the list, the player's row, the next one to pass) and `places`. Use `prisma.$queryRaw` with parameters. Never build SQL from strings.
- Find the player with `getPlayerId(cookies)` as the other routes do. Never accept a player id from the address, and **never send one back**: anyone holding an id can play as that person. That is also why a player with no `usernameKey` shows by initials or as "Guest", never by `username`.
- The answer includes `you`, so it must not be cached for everyone.
- Only `LeaderboardScreen` calls this route today, so its answer can change shape.

## 5. Rules

**Kristian's own words**

- "I like leaderboard 2" (this one).
- "Add a play again button to each leaderboard. Encourage them to beat the high score."
- The leaderboard should account for the new game modes.
- From earlier work: motion must be visible on an iPhone even with Reduce Motion on.

**Suggestions Kristian has seen on the page but not confirmed one by one.** Mention them in the plan.

| Board | Ranked by | Equal scores |
| --- | --- | --- |
| Overall | Season points: a top ten place in a mode scores 25, 18, 15, 12, 10, 8, 6, 4, 2, 1 | Share a place |
| Daily, today and all time | Best single daily | Most time left wins |
| Daily, this week | Dailies added up | Most time left wins |
| Rookie, Standard, Hardcore | Best game | Share a place |
| Time Attack | Cars named | Share a place |
| Higher or Lower | Longest run of right answers. The score is stored as 50n(n+1); `toStreakLength` in `app/lib/player-facts.ts` turns it back | Share a place |

- Only dailies played **on their own day** count (`isOnItsOwnDay` in `app/lib/player-cards.ts`). Otherwise anyone playing old dailies from the calendar, or the member back catalogue being planned, could climb.
- Days and weeks start at midnight UTC, weeks on Monday, to match the daily. Today's route uses the server's own time.
- Old Time Attack scores above 60 are left out, as today.
- A game counts only once it is saved, as today. Someone who skips that step isn't on the board.
- Guests with no saved player are ranked per game and stay off Overall.

## 6. The screen, top to bottom

1. The card storm behind everything: reuse `CardStorm` from `app/_components/Home`.
2. Home, and Today / This week / All time.
3. The board's name and one line on how it is ranked.
4. **Podium:** the top three as trading cards. First is rainbow foil, second silver, third bronze, by *place*, so two players tied for second are both silver. Tap a card to turn it over and see that player's places in every mode. On a phone, a turned side card grows so it can be read. Empty places say "Up for grabs".
5. **The dare and its button** (section 7).
6. The foil packs, one per board. They scroll sideways on a phone.
7. Places 4 to 20, with the player's row in white. On Overall, each row shows the player's place in every mode, coloured when it scored.
8. How many players there are.
9. Once the big button scrolls away, a white bar stays at the bottom with the player's place and a small play button.

**Modes that are switched off.** `mode_higher_lower` is off by default. Use `getEnabledModes()`: a mode that is off has no pack, no line on the card backs, no season points, and is never started by the button.

**Card Battle isn't in the game and saves no results.** Leave it out of the build. When it exists, it is one more entry in the board list: the picture and pack are here, and the prototype can show it. Ranking it by wins in a row, with Easy and Blind apart, is only a suggestion.

**The foil packs** come from the "AutoGuessr packs and backs" page, which Kristian hasn't ruled on. If a different set is chosen, swap the files. The mode pictures in `public/home/modes` work in the same place.

### Room for a member's gold ring

A premium plan with a gold ring around the avatar is being designed separately, and the ring's look isn't chosen. Leave room for it now:

- `AvatarIcon` is used in the menu, the licence card, the avatar picker, the reward panel, the identify screen and here. Wrap it once, as `PlayerAvatar`, with a `hasRing` prop, and use that on the podium cards, the rows and the bottom bar.
- The wrapper always keeps the ring's space (4 px in rows, about 6% of the avatar on cards), so nothing moves when a player joins.
- `hasRing` is false for everyone until memberships exist. **Member rings** in the prototype is only a stand-in to show the space.

## 7. The play button

One button per board, in the board's colour, under a headline that names the score to beat. `getChallenge()` in `podium.js` has every line; port it as a plain function with tests.

| Where the player stands | Headline | Button |
| --- | --- | --- |
| On the board | **Beat 22,350.** "SundayDriver holds the high score. You're 6th, 310 points behind DieselDana." | Play again |
| No score on this board | **Beat 22,350.** "SundayDriver holds the high score. You're not on the board this week." | Play Hardcore |
| First | **You hold the high score.** "22,690 points. The only one left to beat is you." | Beat your own score |
| Tied for first | **You share the high score.** "One more point makes it yours alone." | Play again |
| Nobody has played | **Set the high score** | Play Hardcore |
| Daily, not played today | **Beat 13,180.** "You get one try, so make it count." | Play today's daily |
| Daily, played, cards not chosen | **Your cards are waiting** | Choose your cards |
| Daily, played | **You've had today's try**, the player's place, and the countdown to the next pack | Warm up in Rookie |
| Overall | **Beat 93 points.** "Standard is your lowest place, at 13th." | Play Standard |
| Overall, no score at all | **Beat 93 points.** "A top ten place in any mode scores season points." | Play Rookie |

- **The daily can never be replayed.** The board must not offer it once `useDeckStatus().today` is `"waiting"` or `"done"`. The server's own check stays the real guard. While the status is loading, show the button's space and no label, so it can't be pressed by mistake.
- **Overall has no game of its own.** Its button starts the mode with the most to gain: first a mode where the player has no result in this period, otherwise their lowest place. It skips the daily once it's played, and takes the colour of the mode it starts.
- **Units:** "Beat 20 cars", "Beat 19 in a row".
- Start games with `useStartGame()`: `startGame(mode)` for the modes, `startDaily(pack, element)` for the daily (pass the daily's foil pack as the element, so it flies into the game), and a link to `/deck/choose` for the cards. `DailyPrompt.tsx` already does all three; follow it. The page needs `pack` from the server, as the homepage has it.
- Reuse the homepage's `.start` button style and `NextPackCountdown`.

## 8. Traps

- `globals.css` removes CSS animation under Reduce Motion, except `.animate-spin` and `.storm-drift`. Kristian's iPhone probably has it on, and complained that animations were "all instant". Use the calmer version (**Calmer motion** in the prototype): a slower storm, fades instead of flights, and short turns. Never nothing. `prefersCalmMotion` and `TIMINGS` are already in the repo.
- Safari needs `-webkit-backface-visibility` on both card faces, and no `overflow: hidden` on the element that turns.
- Long names: usernames can be longer than the made-up ones. Shrink the lettering to fit (`fit()` in `core.js`), then cut with an ellipsis.
- A turned card is a `<button>` with `aria-pressed`, and its label says place, name and score. The storm is hidden from screen readers.
- When the filters change, ignore the answer to an older request that arrives late.
- `CardStorm` opens a card when tapped. On this screen, turn that off: it sits behind the controls.

## 9. Order of work, tests first

1. A place calculator: season points, ties, day and week starts, streaks.
2. The route. Test: one row per player, own place outside the top 20, next player to pass past a tie, unsaved games, old Time Attack scores, archive dailies, switched-off modes, guests, an empty board, and that no player id is ever in the answer.
3. `getChallenge()`, with every row of the table above.
4. `PlayerAvatar`, then the podium card, the rows and the bottom bar.
5. The screen, replacing `LeaderboardScreen`, with its loading, error and empty states.
6. Update the Leaderboard section of `docs/api.md`.

Follow `AGENTS.md` and `CLAUDE.md`, including reading the Next.js docs in `node_modules/next/dist/docs` first.

## 10. Keep the live database safe

- Use the local Docker database. Check that `DATABASE_URL` points at it before running anything.
- Run `npm run dev`, not `npm run build`: the build runs migrations.
- Previews and the live site share one database, and these branches carry migrations of their own. **Don't push without Kristian's word**, even though this screen adds no migration.

## 11. Not checked

- The prototype was tested by script (every board, period, state and button) and looked at as still pictures at 360, 390, 1000 and 1280 wide. It hasn't been tried in a real browser or on an iPhone, so the turn of the cards and the smoothness still need a look.
- The SQL ran on made-up data. The TypeScript around it isn't written.
