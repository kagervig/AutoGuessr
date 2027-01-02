# Rule Pack popups: handover for Claude Code

> Built. The `code/` folder mentioned below now lives in `app/lib/mode-rules.ts` and `app/_components/RulePack/`.

Kristian picked this design on December 30, 2026 ("Popup 3 the rule pack"). It replaces the "How scoring works" popup in every game mode and adds one to the Daily Challenge. No database change is needed. Nothing here has been pushed or built in the repo.

## 1. See the prototype first

Unzip this folder as `docs/mode-popups` in the repo, then:

```
cd docs/mode-popups/prototype && python3 -m http.server 8000
```

Open http://localhost:8000. The white bar on top isn't part of the design. It switches the mode, calmer motion, phone size, and these states: before a game for the first time; pack already opened; opened with ? during a game; time runs out while it's open; ticked "Don't show this again"; first car still loading.

| File | What it is |
| --- | --- |
| `code/mode-rules.ts`, `mode-rules.test.ts` | Every word and number, for the six modes in the game. Goes in `app/lib/` |
| `code/layout.ts`, `layout.test.ts` | Where the cards sit, so that none leaves the screen. Goes in `app/_components/RulePack/` |
| `prototype/rule-pack.js`, `rule-pack.css` | The design and its motion. Port these to a component and a CSS module |
| `prototype/packs/*.webp` | Foil packs at 800 x 1164. Copy them to `public/home/packs/` |
| `prototype/art/battle.webp` | Card Battle's picture. The other six are already in `public/home/modes/` |
| `prototype/generated.js` | Made from the two files in `code/`, so the prototype shows what the app will. Don't port it |
| `prototype/shell.js`, `shell.css`, `cards/`, `photos/`, `fonts/` | Prototype plumbing. Don't port these |

The files in `code/` are written to be used as they are. The popup itself is plain JavaScript to look at: build it as a React component with the repo's own parts, not by pasting.

## 2. Branches

Checked on GitHub, December 30, 1 PM Toronto. The build needs **one** branch:

- **`feat/card-versions`** (`9422ca2`): contains the game modes, the daily pack, the card storm homepage, the mode colours and pictures, player accounts, the daily calendar, the deck, the admin card editor and the card battle stats.

```
git fetch origin
git switch -c feat/mode-popups origin/feat/card-versions
```

**`feat/card-back`** (`46e6905`) has the one shared card back and isn't merged into that branch. The popup doesn't need it, because the rule cards never turn over. If you ever show a back here, use the shared `CardBack` from that branch, never a new one. Merging it has one conflict, in the imports of `app/_components/Deck/DeckCardViewer.tsx`: keep both lines.

If the podium leaderboard is already built on this computer, start from that branch. It uses the same foil packs, so share one folder. If there is any newer work here that isn't on GitHub, start from that instead.

## 3. What the code does today

- `app/components/ui/ScoringIntro.tsx` is the popup this replaces. It exports `ScoringIntro` and `shouldShowIntro(mode)`. Delete it once nothing imports it.
- `app/_components/GameScreen/index.tsx` shows it for Rookie, Standard, Hardcore and Higher or Lower. `GameScreen/TimeAttackGame.tsx` shows it for Time Attack.
- It opens before **every** game until the player ticks "Don't show this again", which stores `ag_scoring_intro_dismissed_<mode>` = `"1"` in the browser. After that there is no way to get it back.
- The Daily (`app/_components/DailyPack/DailyPackGame.tsx`) opens no popup, although `ScoringIntro` has text for it.
- That text splits a right answer into 300 and 400 in the Daily and Rookie. Both are multiple choice and score **700 or nothing**, plus speed. The new text says so.

## 4. The popup

Four cards, always in this order: **How to play** (three steps), **Points**, **Tip** (with the mode's picture), and what the player gets out of it.

- **Opening:** the mode's foil pack appears, shakes, fades, and the four cards are dealt. It opens by itself: nobody has to tear anything to start a game. **Play** works from the first moment.
- **Phone:** the cards are a pile. Tap, swipe either way, or press Next card, and the front one slides aside, gets smaller and tucks in behind.
- **Wide screens (960 px and up):** all four sit side by side, with no Next card button and no dots.
- **Closing:** Play, or Escape. The popup shrinks into the ? button, which shows where to find it again.

### The words and numbers

Times, multipliers and most points come from the game's settings through `mode-rules.ts`. This is what they come to today:

| Mode | How to play | Points | Tip | Fourth card |
| --- | --- | --- | --- | --- |
| **Daily Challenge** | Pick the right car from four; 30 seconds a car; One try a day | Right car +700; Fast answer up to +100; Daily multiplier ×1.7; Special cars +1,000 | Equal scores are ranked by time left, so a quick answer can win you the day. | **Your deck:** Keep two of the cars you get right for your deck. |
| **Rookie** | Pick the right car from four; 15 seconds a car; Play as often as you like | Right car +700; Fast answer up to +100; Rookie multiplier ×1.0; Tricky photos up to +1,000 | Look for the badge first. It’s usually the quickest giveaway. | **Top scores:** Your best game goes on the leaderboard. |
| **Standard** | Type the make, model and year; 30 seconds a car; Suggestions appear as you type | Right make +300; Right model +400; Close on the year up to +200; Fast answer up to +100; Standard multiplier ×1.7; Tricky photos up to +1,000 | Always put a year in. Two years out still earns 120. | **Top scores:** Your best game goes on the leaderboard. |
| **Hardcore** | The photo slowly clears; Type the make, model and year; 45 seconds a car | Right make +300; Right model +400; Close on the year up to +200; Fast answer up to +100; Early multiplier up to ×4.0; Tricky photos up to +1,000 | Answer before the photo first changes and you get the full ×4.0. | **Top scores:** Your best game goes on the leaderboard. |
| **Time Attack** | 30 seconds for the whole game; Pick the right car from four; Wrong answers cost nothing | Right car +1; Wrong car no penalty | Not sure? Guess and move on. The seconds are worth more than the miss. | **Top scores:** Your best run goes on the leaderboard. |
| **Higher or Lower** | Tap the older car; 15 seconds a pair; One miss ends the game | First right pick +100; Second in a row +200; Third in a row +300; Each one after +100 more | The two cars are always at least 3 years apart. | **Top scores:** Your longest streak goes on the leaderboard. |
| **Card Battle (planned)** | Pick a stat, then call higher or lower; Each stat works once a match; Win four of the five rounds | Win 4 of 5 rounds you win; First win of the day +1 card; Lose costs nothing | Bring cards that are good at different things. You can’t play a stat twice. | **Easy or Blind:** Easy shows the rival’s photo. Blind hides it, but can win you a rare card. |

**Special cars** in the Daily are the first player ever to name a car, the hardcore car and the rare car, at 1,000 each. **Tricky photos** pay 100, 300, 500 or 1,000 when most players miss them.

**Card Battle isn't in the game.** Leave it out of the build. Its rules come from the battle plan, not from code, so check them again when the mode exists. Then add one entry to `MODE_RULES`; the pack and picture are here. The prototype can show it.

## 5. Rules

From Kristian:

- **Motion always plays**, even with Reduce Motion on ("animations are all instant" was the complaint). Reduce Motion gets a shorter, plainer version, never none.
- **Cards stay inside the screen** ("I don't need to be able to move the card off screen"). `layout.ts` measures the turned corners of every pose.
- **One shared back** for all cards.

Claude's choices, not confirmed by Kristian yet:

1. The foil pack opens once per mode per visit. After that the cards are dealt straight away, because the popup shows before every game until it's ticked.
2. The Daily skips the foil pack, so the player doesn't get two packs in a row. The rule cards come first, then today's pack.
3. The stored key stays the same, so players who hid the old popup don't see the new one by itself. They can open it with ?. To show it to everyone once, change the key.
4. Unticking the box brings the popup back for that mode. The box saves as soon as it's pressed.
5. When ? is used during a game, the clock keeps running. A pause would let players study the photo for free.
6. The foil packs are the ones in the podium leaderboard handover. Kristian hasn't ruled on the packs. If another set is chosen, swap the files.

## 6. When it shows

| Moment | What happens |
| --- | --- |
| Before a game, box not ticked | Opens by itself. The clock waits, as today |
| Before a game, box ticked | Doesn't open. The game starts |
| Player presses ? during a game | Opens with no foil pack. The button says **Back to the game**. The clock keeps running |
| Time runs out, or the round ends, while ? is open | It closes by itself, so the result shows |
| Daily, nothing answered yet | Opens after today's pack has landed (`SealedPack`, 520 ms). No clock runs before the first photo |
| Daily, resumed part-way | Doesn't open. The ? still works |

**The ? button** is at the right end of the top bar, 44 px, in the mode's colour, labelled "How {mode} works". `GameHeader.tsx` covers all modes but the Daily, which has its own header in `DailyPackGame.tsx`. If the game screens are being redesigned, put it wherever that design has room; the popup finds the button by itself when it closes.

## 7. Traps

- **Don't reuse `introVisible` for the ? button.** `useRoundTimer` restarts the round when it goes from true to false, and `useTimeAttack` restarts the 30 seconds from `isStarted`. A player could press ? for a fresh clock. Use a second state, such as `isRulesOpen`, and never pass it to either hook.
- **The first car may still be loading.** `EngineStart` covers the page until it's ready, with the popup underneath. Start the pack when `useGameStart().isCovering` is false, or it opens unseen.
- **Reduce Motion switches off more than you'd think.** `globals.css` cuts CSS animations and transitions to nothing, and `MotionConfig reducedMotion="user"` makes framer-motion skip movement. Use `element.animate`, through `playKeyframes` and `prefersCalmMotion` in `DailyPack/motion.ts`. Move those to a shared file if importing from `DailyPack` feels wrong.
- **A `ResizeObserver` calls once straight away.** If that re-places the cards, it cancels the deal and everything looks instant. `measure()` in the prototype returns false when the size hasn't changed.
- **A quick second tap** must carry on from where the card is, not from where it was going. `play()` reads the current position first.
- **Use the shared `Dialog.tsx`** for the focus trap, Escape and returning focus. Its panel has to fill the screen here. Play the closing animation before calling `onClose`, because the popup is gone afterwards.
- **Hidden cards** in the pile need `inert`, so a screen reader meets one card at a time. A polite live line says "Card 2 of 4: Points".
- **`localStorage` can throw** in private windows. Wrap reads and writes, and show the popup when unsure.
- **`mode_higher_lower` is off by default.** Its popup simply never opens while the mode is off.
- **Don't import `CARDS_PER_DAILY`** from `player-cards.ts` into the popup: that file loads the database client. "Keep two" is written out in `mode-rules.ts`. If the premium plan gives members three, pass the number in.
- The fourth card's picture can use any three files from `public/home/storm/`.
- Anton's plus and times signs are too small to read. `toValue()` sets them in the text font.

## 8. Order of work

`AGENTS.md` asks for tests first, a one-line comment on top of each new file, and a plan in `.claude/claude-plan/`.

1. Copy the four files in `code/`, run their tests, and fix anything newer code has changed.
2. `RulePack` component: the states in section 6, next card, the box, Escape, focus, one reachable card on a phone and four on a wide screen.
3. Game screens: swap `ScoringIntro` for it in `GameScreen/index.tsx` and `TimeAttackGame.tsx`. `GameScreen.test.tsx` mocks the old path, so update that. Test that pressing ? doesn't restart the round, the 30 seconds or the Hardcore reveal.
4. The ? button in `GameHeader.tsx`.
5. The Daily: open after the pack lands, only when nothing is answered, and add the ? to its header.
6. Delete `ScoringIntro.tsx`. Compare `/scoring` with `mode-rules.ts`, and ask Kristian before changing that page: its redesign is separate.
7. Try it on a real iPhone, with Reduce Motion on and off.

## 9. Keep the live database safe

Older branches run database migrations when Vercel builds them, and previews share the live database. This work adds no migration, but `feat/card-versions` carries some that aren't merged. Work against the local Docker database, and don't push without Kristian's word.

## 10. Checked, and not checked

Checked:

- The two test files, 35 tests, against this branch's own scoring code. They ran in a small stand-in for Vitest, because the repo's packages weren't installed.
- The prototype in a simulated page at 360 x 560, 390 x 610 and 1280 x 760: every mode and state, every button, swipes, taps, Escape, focus, calmer motion, and that no card position leaves the table.
- That the prototype's page starts when each script is loaded from a local server, as a browser does it.
- Still pictures of the layouts at those sizes.

Not checked:

- A real browser or iPhone, how smooth the motion feels, or swiping with a finger.
- A React version. None has been written, so types, lint and the repo's own tests haven't been run on this.
