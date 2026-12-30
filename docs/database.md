# Database

PostgreSQL, accessed via Prisma ORM.

## Prisma setup

| Thing | Location |
|---|---|
| Schema | `prisma/schema.prisma` |
| Config | `prisma.config.ts` |
| Generated client | `app/generated/prisma/` |
| Client singleton | `app/lib/prisma.ts` |
| Migrations | `prisma/migrations/` |
| Seed | `prisma/seed.ts` |

**Driver:** Uses `@prisma/adapter-pg` (explicit `pg.Pool` + adapter) rather than Prisma's built-in driver. The pool is created in `app/lib/prisma.ts` and wrapped with `PrismaPg`.

**Config:** `prisma.config.ts` is a Prisma 6 config file. It loads `DATABASE_URL` via `dotenv` and provides it as `datasource.url`. Because Prisma detects this file it skips its own `.env` loading — the schema's `datasource` block must still declare `url = env("DATABASE_URL")` for the WASM validator.

**Client singleton:** In development, the client is cached on `global` to survive hot reloads. In production a fresh instance is created per process.

**Seed:** `npx prisma db seed` — populates categories, regions, a feature flag, and sample vehicles.

---

## Enums

| Enum | Values |
|---|---|
| `BodyStyle` | coupe, sedan, convertible, hatchback, wagon, suv, truck, pickup, van, roadster, targa, compact, special_purpose |
| `Era` | classic, retro, modern, contemporary |
| `Rarity` | common, uncommon, rare, ultra_rare |
| `GameMode` | easy, medium, hard, hardcore, competitive, practice |
| `BattleMode` | easy, blind |
| `BattleStat` | the seven names in `BATTLE_STATS` (`app/lib/battle-stats.ts`) |
| `BattleCall` | higher, lower |
| `BattleResult` | win, lose, draw |
| `DimensionType` | category, region, country |
| `AliasType` | make, model, full, nickname |
| `StagingStatus` | PENDING_REVIEW, COMMUNITY_REVIEW, READY, PUBLISHED, REJECTED |

---

## Models

### Vehicle data

**`Region`** — slug (@unique), label. One-to-many with `Vehicle`.

**`Vehicle`** — make, model, year, trim, countryOfOrigin, bodyStyle, era, rarity. Many-to-many with `Category` via `VehicleCategory`. One-to-many with `Image` and `VehicleAlias`.

**`CarStats`** — the seven numbers on a card, in the order of `BATTLE_STATS` (`app/lib/battle-stats.ts`): power, top speed, 0 to 100 km/h (`999` means it can't), weight, engine size (`0` means electric), market value and number built. Also `ranks`, where each stat falls among all cars from 0 to 1, and `cardRarity`, which is for cards only: the guessing games score with `Vehicle.rarity`. One-to-many with `Vehicle`, because one car can have several vehicle rows. Every stat is required, and a vehicle with no `carStatsId` has no card. Filled by `scripts/import-car-stats.ts` from `prisma/data/`.

**`Category`** — slug (@unique), label. Many-to-many with `Vehicle`.

**`VehicleCategory`** — join table. Composite PK `[vehicleId, categoryId]`.

**`VehicleAlias`** — alternative names and spellings for fuzzy matching. aliasType distinguishes make, model, full name, and nickname aliases.

---

### Images

**`Image`** — filename (@unique). Boolean flags: isCropped, isLogoVisible, isModelNameVisible, hasMultipleVehicles, isFaceVisible, isVehicleUnmodified, isActive, isHardcoreEligible.

**`ImageStats`** — correctGuesses, incorrectGuesses, skipCount, avgGuessTimeMs, difficultyScore. One-to-one with `Image` (imageId is the PK).

---

### Players

**`Player`** — optional username (@unique), usernameKey (the name in lower case, null until the player chooses one), cover, avatar, createdAt, lastSeenAt. A row is saved when someone starts a game. A guest's id is in the `ag_player` cookie, so clearing cookies starts a new deck.

**`Account`** — links a player to a Google account by googleId (@unique). No email, name or photo is stored.

**`SignIn`** — one browser that is signed in: a SHA-256 hash of its cookie's token, playerId and expiresAt (90 days).

**`XpEvent`** — XP a player was given: reason, amount, and the source it came from. Unique on `[playerId, source]`, so nothing pays twice. A player's level is worked out from the total (`app/lib/levels.ts`).

**`PlayerBadge`** — a badge tier the player has earned. The badges themselves are in `app/lib/badges.ts`.

**`PlayerCard`** — a photo of a car the player owns: playerId, vehicleId, imageId, the daily session or grant it came from, isHolo, and earnedAt. Each photo is its own card, so a player can have several of one car but each photo at most once (unique `playerId` + `imageId`). The deck stacks them in one pocket, by `Vehicle.carStatsId`. Cars without stats have no card.

**`CardGrant`** — a reward of cards that isn't from a daily, such as the starter pack: kind, key, the photos dealt, and claimedAt once they are in the deck. Unique on `[playerId, key]`, so nothing is given twice. The photos are saved before the player sees them. The approved starter cars are in `app/lib/starter-cars.ts`.

**`PlayerStats`** — totalScore, gamesPlayed, roundsPlayed, correctGuesses, currentStreak, bestStreak. One-to-one with `Player` (playerId is the PK).

**`PlayerDimensionStats`** — per-category/region/country breakdown of correct, incorrect, streak. Composite PK `[playerId, dimensionType, dimensionKey]`.

---

### Gameplay

**`Battle`** — a match of card battle: mode, the five cars in the hand (as `CarStats` ids) and the photo on each, deckSize (how many different cars the player had, to study win rates), isWon and endedAt. A player has at most one unfinished match. Prisma can't express that index, so it is written by hand in the `add_battles` migration, and starting another match ends the unfinished one as a loss.

**`BattleRound`** — one round: the rival's car and photo, and the car, stat, call and result once it is played. PK `[battleId, sequence]`, counted from 0. Unique on `[battleId, stat]` and `[battleId, carId]`, so each stat and card is played once. In Easy, the row is saved when the round begins, which keeps the rival the same after a reload. In Blind, there is no row until the call is made.

**`GameSession`** — mode, filterConfig (Json), startedAt, endedAt, finalScore, initials, sessionToken (@unique, db-generated UUID), featuredVehicleIdAtStart, optional dailyChallengeId (FK → DailyChallenge). Optional `playerId` FK for logged-in players; anonymous sessions have no player.

**`Round`** — gameId (FK → GameSession), imageId, sequenceNumber, easyChoices (String[] of vehicleIds for easy/practice mode), timeLimitMs. One-to-one with `Guess`.

**`Guess`** — rawInput, guessedVehicleId, isCorrect, partialCredit, yearDelta, timeTakenMs, zoomLevelAtGuess, makePoints, modelPoints, yearBonus, timeBonus, proBonus, modeMultiplier, pointsEarned. roundId is @unique (one guess per round).

---

### Daily challenge

**`DailyChallenge`** — date (@unique), imageIds (String[] of image IDs in play order), isPublished, curatedBy?, generatedAt. One-to-many with `DailyChallengeSession` and `GameSession` (legacy FK).

**`DailyChallengeSession`** — id (UUID), optional playerId (FK → Player), challengeId (FK → DailyChallenge), answerVehicleIds (String[] — correct vehicleId per round, used for server-side grading), roundBonuses (Json array of `{ isHardcore, isCotd, isRareFind }` per round), roundScores (Int[]), totalScore?, startedAt, completedAt?, cardsPickedAt? (when the player chose which cards to keep). Unique constraint `[playerId, challengeId]` prevents a player from replaying. Sessions started before players were saved have no playerId.

**`FeaturedVehicleOfDay`** — date (@id), vehicleId (FK → Vehicle), imageId (FK → Image), curatedBy?, createdAt. Tracks the Car of the Day shown as a bonus round hint.

---

### Staging & community review

Images go through a pipeline before being published to the game.

**`StagingImage`** — cloudinaryPublicId (@unique). Holds AI-generated suggestions (aiMake, aiModel, aiYear, aiConfidence, etc.), admin override fields (adminMake, adminModel, …), and confirmed consensus fields (confirmedMake, confirmedModel, …). Status tracks position in the pipeline.

**`CommunityIdentification`** — one suggestion per user per image (`@@unique([stagingImageId, username])`). Tracks upvotes and downvotes.

**`CommunityVote`** — one vote per user per suggestion (`@@unique([suggestionId, username])`). Cascade-deletes when the suggestion is deleted.

---

### Lookup & config

**`KnownMake`** — cached list of valid car makes. PK on name.

**`KnownModel`** — cached valid models per make. Composite PK `[make, name]`.

**`FeatureFlag`** — key (PK), enabled, description. Used for runtime feature toggling (e.g. `medium_year_guessing`).

**`SavedCard`** — id, name, settings (JSON), createdAt, updatedAt. A card saved in the admin card editor.

**`CardReview`** — make + edition (PK), status (`approved`, `edited`, `needs_changes`), settings (JSON), note, updatedAt. What was decided about one maker's card.

---

## Key relationships

```
DailyChallenge ──< DailyChallengeSession >── Player
      │
      └──< GameSession ──< Round ──── Guess
                              │
                              └──── Image ──── Vehicle ──>── Region
                                                 │
                                                 └──>── Category (via VehicleCategory)

FeaturedVehicleOfDay >── Vehicle
FeaturedVehicleOfDay >── Image
```

- `GameSession` → `Round`: one-to-many
- `Round` → `Guess`: one-to-one (optional — no guess means timeout)
- `Round` → `Image`: many-to-one
- `Image` → `Vehicle`: many-to-one
- `Vehicle` ↔ `Category`: many-to-many via `VehicleCategory`
- `Vehicle` → `CarStats`: many-to-one (optional)
- `GameSession` → `Player`: many-to-one (optional)
- `GameSession` → `DailyChallenge`: many-to-one (optional, legacy)
- `Player` → `PlayerStats`: one-to-one
- `Player` → `PlayerDimensionStats`: one-to-many
- `DailyChallenge` → `DailyChallengeSession`: one-to-many
- `Player` → `DailyChallengeSession`: one-to-many (optional — older sessions have no player)
- `Player` → `PlayerCard` ← `Vehicle`: a player's deck, with each photo at most once
- `CardGrant` → `PlayerCard`: the cards that came from a reward
- `FeaturedVehicleOfDay` → `Vehicle`: many-to-one
- `FeaturedVehicleOfDay` → `Image`: many-to-one

---

## Game logic

### Distractor selection (`selectDistractors` in `app/lib/game.ts`)

Picks `count` (default 3) wrong-answer vehicles for a round. The correct vehicle and any vehicle sharing the same make+model are excluded from the candidate pool first.

**`makeConstraint` path** — used in manufacturer-filter game modes, not in the daily challenge. Restricts the entire pool to the given makes, deduplicates by `make|model`, and warns if fewer than `count` slots can be filled.

**Default path** — used by the daily challenge. Builds four candidate buckets from the remaining pool, each independently shuffled:

| Bucket | Criterion |
|---|---|
| `sameMake` | Same manufacturer as the correct vehicle |
| `sameCategoryDiffMake` | Shares at least one category slug (e.g. `suv`, `sports`) but different make |
| `sameEraDiffMake` | Same era (e.g. `retro`) but different make |
| `fallback` | Anything else with a different make |

Fill order — `fill()` walks each bucket in priority order and deduplicates by `make|model` across all selected distractors:

1. At most 1 from `sameMake` — one brand-confusion option without dominating the choices
2. Fill remaining slots from `sameCategoryDiffMake` — same vehicle type, different brand
3. Then `sameEraDiffMake`
4. Then `fallback` — anything to reach `count`

The result is that wrong answers are plausible (same brand or same vehicle type) rather than random noise.
