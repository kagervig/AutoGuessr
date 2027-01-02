# API Endpoints

## Game

### `GET /api/game`

Start a new game session.

**Query Parameters**

| Parameter  | Required | Description |
|------------|----------|-------------|
| `mode`     | Yes      | `easy`, `standard`, `hardcore`, `time_attack`, `higher_lower` |
| `username` | No       | Player username |
| `cf_token` | No       | Cloudflare Turnstile token (required in production) |

**Response**

```json
{
  "gameId": "string",
  "rounds": [
    { "roundId": "string", "sequenceNumber": 0, "imageId": "string", "imageUrl": "string" }
  ],
  "easyChoices": { "<roundId>": [{ "vehicleId": "string", "label": "string" }] },
  "makes": ["string"],
  "timeLimitMs": 0
}
```

- `easyChoices` — only present for `easy` and `time_attack` modes
- `makes` — only present for `medium`/`hard`/`hardcore`/`competitive` modes
- `timeLimitMs` — only present for `competitive` mode

**Side Effects:** Sets an HTTP-only `st_{gameId}` cookie containing the session token.

---

### `POST /api/guess`

Submit a guess for a round.

**Request Body**

```json
{
  "roundId": "string",
  "rawInput": "string",
  "guessedVehicleId": "string",
  "guessedMake": "string",
  "guessedModel": "string",
  "guessedYear": 0,
  "timeTakenMs": 0,
  "zoomLevelAtGuess": 0,
  "panelsRevealed": 0
}
```

- `guessedVehicleId` — used for multiple-choice modes
- `guessedMake`/`guessedModel` — used for `medium`+
- All fields except `roundId` are optional

**Authorization:** Requires `st_{gameId}` session cookie.

**Response**

```json
{
  "guessId": "string",
  "makeMatch": true,
  "modelMatch": true,
  "partialCredit": 0,
  "yearDelta": 0,
  "vehicle": { "make": "string", "model": "string", "year": 0 },
  "makePoints": 0,
  "modelPoints": 0,
  "yearBonus": 0,
  "timeBonus": 0,
  "proBonus": 0,
  "modeMultiplier": 0,
  "pointsEarned": 0
}
```

---

### `POST /api/validate`

Validate a guess against a vehicle without recording it. Used client-side for immediate feedback.

**Request Body**

```json
{
  "vehicleId": "string",
  "guessedMake": "string",
  "guessedModel": "string",
  "guessedYear": 0
}
```

**Response**

```json
{
  "makeMatch": true,
  "modelMatch": true,
  "partialCredit": 0,
  "yearDelta": 0
}
```

---

## Session

### `GET /api/session`

Retrieve full session details with all rounds and guesses.

**Query Parameters**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `gameId`  | Yes      | Game session ID |

**Response**

```json
{
  "id": "string",
  "playerId": "string",
  "mode": "string",
  "sessionToken": "string",
  "filterConfig": {},
  "startedAt": "ISO8601",
  "endedAt": "ISO8601",
  "finalScore": 0,
  "initials": "string",
  "rounds": [
    {
      "id": "string",
      "sequenceNumber": 0,
      "imageId": "string",
      "imageUrl": "string",
      "image": {
        "vehicle": { "make": "string", "model": "string", "year": 0, "countryOfOrigin": "string" }
      },
      "guess": {}
    }
  ],
  "personalBest": 0
}
```

---

### `POST /api/session/end`

End a game session and finalise the score.

**Request Body**

```json
{
  "gameId": "string",
  "finalScore": 0
}
```

**Authorization:** Requires `st_{gameId}` session cookie.

**Response**

```json
{
  "gameId": "string",
  "finalScore": 0,
  "endedAt": "ISO8601"
}
```

---

### `PATCH /api/session/initials`

Set leaderboard initials for a completed session.

**Request Body**

```json
{
  "gameId": "string",
  "initials": "ABC"
}
```

- `initials` — 1–3 uppercase letters A–Z
- Session must be ended; the mode must have a leaderboard

**Authorization:** Requires `st_{gameId}` session cookie.

**Response**

```json
{ "ok": true }
```

---

## Leaderboard

### `GET /api/leaderboard`

One board for a single mode (or the daily), with one row per player. Returns the top 20, the
asking player's own row even when it is lower, the next player for them to pass, and each podium
player's place in every enabled mode (for the card backs). The player is read from the cookie;
no player id is ever returned. Not cached, since it contains the caller's own row.

**Query Parameters**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `board`   | No       | A mode id (`easy`, `standard`, `hardcore`, `time_attack`, `higher_lower`) or `daily`. Must be a switched-on mode. Defaults to the daily. |
| `mode`    | No       | Legacy alias for `board` (ResultsScreen still links `?mode=`). |
| `period`  | No       | `day`, `week`, `alltime` (default: `alltime`). Days and weeks start at midnight UTC, weeks on Monday. |

Ranking: best single result per player, except the weekly daily board, which sums each day's
score. Ties share a place; equal dailies are broken by the most time left. `score` is in the
board's unit — points, cars, or a Higher-or-Lower streak length.

**Response**

```json
{
  "entries": [
    {
      "place": 1,
      "isTied": false,
      "isYou": false,
      "name": "SundayDriver",
      "isGuest": false,
      "level": 12,
      "avatarId": "gold-key",
      "hasRing": false,
      "score": 22350,
      "detail": null,
      "places": { "easy": 1, "standard": 4 }
    }
  ],
  "you": {
    "place": 6,
    "isTied": false,
    "isYou": true,
    "name": "DieselDana",
    "isGuest": false,
    "level": 9,
    "avatarId": "plain-helmet",
    "hasRing": false,
    "score": 22040,
    "detail": null,
    "places": {},
    "toPass": { "name": "SundayDriver", "gap": 310 }
  },
  "total": 137
}
```

`you` is `null` when the player has no result on the board; `toPass` is `null` when they are
first. `name` is a chosen username, or a guest's initials / "Guest". `hasRing` is `false` for
everyone until memberships exist.

---

## Reference Data

### `GET /api/models`

Get all models for a given make.

**Query Parameters**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `make`    | Yes      | Make name |

**Response**

```json
{ "models": ["string"] }
```

---

### `GET /api/flags`

Get all feature flags as a key-value map.

**Response**

```json
{ "<flagName>": true }
```

---

## Players and accounts

### `GET /api/auth/google`

Sends the player to Google. Takes `returnTo`, a path on this site. Asks only for the `openid` scope. Returns 503 when Google's keys aren't set.

### `GET /api/auth/google/callback`

Where Google sends the player back. The first sign-in turns the guest in this browser into the account's player. Later ones add the guest's cards and XP to the account; a daily both played counts once.

### `POST /api/auth/sign-out`

Ends this browser's sign-in. Returns 204.

### `GET /api/player`

```json
{
  "isSignedIn": true,
  "canSignIn": true,
  "username": "Kris",
  "progress": { "xp": 200, "level": 2, "rank": "Learner", "xpIntoLevel": 50, "xpForLevel": 250 },
  "coverId": "red",
  "avatarId": "plain-helmet"
}
```

### `PATCH /api/player`

Takes any of `username`, `coverId` and `avatarId`, and returns the profile. 400 for a name that is taken or not allowed, 401 for a guest, 403 for a locked cover or avatar.

### `DELETE /api/player`

Deletes the signed-in player with their cards, XP, badges and name. Returns 204.

### `GET /api/player/rewards`

What one game gave the player: `gained`, the level `before` and `after`, and new `badges`. Takes `gameId` or `dailySessionId`. 404 when there is nothing.

---

## Daily challenge cards and My deck

Guests are known by the HTTP-only `ag_player` cookie, which starting any game sets. Signed-in players are known by `ag_session`. A guest cookie holding the id of a player with an account is ignored.

### `GET /api/daily-challenge/cards`

What a finished daily offers the player. Takes `sessionId`.

```json
{
  "sessionId": "string",
  "rounds": [
    {
      "roundIndex": 0,
      "status": "offered",
      "vehicle": { "make": "string", "model": "string", "year": 0, "countryOfOrigin": "string", "rarity": "common" },
      "imageUrl": "string",
      "carId": "string",
      "isNewCar": true,
      "set": { "name": "Italy", "owned": 3, "total": 25 }
    }
  ],
  "pickCount": 2,
  "picked": null
}
```

- `rounds` — one for each photo. Cars without stats are left out, as they have no card
- `status` — `offered`, `owned` (this photo is already in the deck) or `missed` (not guessed right)
- `carId` — the same for every photo of a car
- `isNewCar` — false when the player already has another photo of the car
- `set` — counts cars, not photos
- `rarity` — the card's rarity, which can differ from the one the guessing games score with
- `pickCount` — how many cards must be chosen: two, or fewer when fewer are offered
- `picked` — the chosen cards, once they are saved

Returns 400 without a `sessionId`, 404 when the daily isn't this player's, and 409 when it isn't finished.

### `POST /api/daily-challenge/cards`

Saves the player's choice. The body is `{ "sessionId": "string", "roundIndexes": [0, 4] }`. A daily's cards can be chosen once, and repeating the request returns the cards already saved.

### `GET /api/deck/status`

```json
{ "count": 18, "today": "open", "newest": [], "hasStarterPack": false, "battle": { "carCount": 9, "hasUnfinished": false } }
```

- `today` — `open` (not finished), `waiting` (cards still to choose) or `done`
- `newest` — the latest cards, for the homepage
- `hasStarterPack` — a starter pack is waiting at `/deck/starter`. Always false while `card_battle` is off
- `battle` — how many different cars the player could put in a hand, and whether they have an unfinished match. Null while `card_battle` is off

### `POST /api/cards/grants/[id]`

Adds a starter pack's cards to the deck. Returns `{ "deckCount": 10 }`, and repeating the request adds nothing. 404 when it isn't this player's pack, or while `card_battle` is off.

### `POST /api/battle`

Starts a match of card battle. Send `{ "mode": "easy" | "blind", "carIds": [five CarStats ids] }`. Returns `{ "id": "string" }` with 201. The player's unfinished match, if they have one, ends as a loss.

400 when the hand isn't five different cars from the player's deck. 404 without a player, or while `card_battle` is off.

### `POST /api/battle/[id]/play`

Settles a round. Send `{ "sequence": 0, "carId": "string", "stat": "powerHp", "call": "higher" | "lower" }`. Returns the match so far (`BattleState` in `app/lib/battle-match.ts`). The last round gives the XP.

- **A rival is only named once its round is played.** Before that, `rivalPhotoUrl` has its photo in Easy, and is null in Blind
- Sending the same play again returns the same result
- 400 when the card or stat can't be played
- 409 when the round was played another way, such as in a second tab. The body's `battle` has the match as it stands
- 404 when it isn't this player's match, or while `card_battle` is off

---

## Practice


## Community Identification

### `GET /api/identify`

Get staging images in community review status with voting data.

**Response**

```json
[
  {
    "id": "string",
    "imageUrl": "string",
    "ai": { "make": "string", "model": "string", "year": 0 },
    "suggestions": [
      {
        "id": "string",
        "username": "string",
        "suggestedMake": "string",
        "suggestedModel": "string",
        "suggestedYear": 0,
        "suggestedTrim": "string",
        "upvotes": 0,
        "downvotes": 0,
        "netVotes": 0
      }
    ],
    "agreements": {
      "make": { "value": "string", "count": 0, "confirmed": true, "threshold": 0 },
      "model": { "value": "string", "count": 0, "confirmed": true, "threshold": 0 },
      "year": { "value": 0, "count": 0, "confirmed": true, "threshold": 0 },
      "trim": { "value": "string", "count": 0, "confirmed": true, "threshold": 0 }
    }
  }
]
```

---

### `POST /api/identify/[id]/suggest`

Submit a community identification suggestion for a staging image.

**URL Parameters:** `id` — staging image ID

**Request Body**

```json
{
  "username": "string",
  "make": "string",
  "model": "string",
  "year": 0,
  "trim": "string"
}
```

- `username` is required; at least one of `make`, `model`, `year`, `trim` is required

**Response**

```json
{
  "agreements": {
    "make": { "value": "string", "count": 0 },
    "model": { "value": "string", "count": 0 },
    "year": { "value": 0, "count": 0 },
    "trim": { "value": "string", "count": 0 }
  },
  "confirmed": {
    "confirmedMake": "string",
    "confirmedModel": "string",
    "confirmedYear": 0,
    "confirmedTrim": "string"
  }
}
```

---

### `POST /api/identify/[id]/vote`

Vote on a community suggestion.

**URL Parameters:** `id` — staging image ID

**Request Body**

```json
{
  "username": "string",
  "suggestionId": "string",
  "isUpvote": true
}
```

- Users cannot vote on their own suggestions

**Response**

```json
{
  "upvotes": 0,
  "downvotes": 0,
  "netVotes": 0
}
```

---

## Admin

> Admin routes manage the image ingestion pipeline and content library.

### `GET /api/admin/staging`

Get all staging images with metadata and agreement data.

**Query Parameters**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `status`  | No       | `PENDING_REVIEW`, `COMMUNITY_REVIEW`, `READY`, `PUBLISHED`, `REJECTED` |

**Response**

```json
{
  "items": [
    {
      "id": "string",
      "imageUrl": "string",
      "filename": "string",
      "status": "string",
      "createdAt": "ISO8601",
      "ai": { "make": "string", "model": "string", "year": 0, "bodyStyle": "string", "confidence": 0 },
      "admin": {
        "make": "string", "model": "string", "year": 0, "trim": "string",
        "bodyStyle": "string", "rarity": "string", "era": "string",
        "regionSlug": "string", "countryOfOrigin": "string",
        "categories": ["string"], "isHardcoreEligible": true,
        "notes": "string", "copyrightHolder": "string",
        "isCropped": false, "isLogoVisible": false,
        "isModelNameVisible": false, "hasMultipleVehicles": false, "isFaceVisible": false
      },
      "confirmed": { "make": "string", "model": "string", "year": 0, "trim": "string" },
      "agreements": {},
      "suggestionCount": 0
    }
  ],
  "counts": {
    "PENDING_REVIEW": 0, "COMMUNITY_REVIEW": 0, "READY": 0, "PUBLISHED": 0, "REJECTED": 0
  }
}
```

---

### `PUT /api/admin/staging/[id]`

Update a staging image's admin fields and/or status.

**URL Parameters:** `id` — staging image ID

**Request Body** (all fields optional)

```json
{
  "make": "string", "model": "string", "year": 0, "trim": "string",
  "bodyStyle": "string", "rarity": "string", "era": "string",
  "regionSlug": "string", "countryOfOrigin": "string",
  "categories": ["string"], "isHardcoreEligible": true,
  "notes": "string", "copyrightHolder": "string",
  "isCropped": false, "isLogoVisible": false,
  "isModelNameVisible": false, "hasMultipleVehicles": false,
  "isFaceVisible": false, "isVehicleUnmodified": false,
  "status": "string"
}
```

**Response:** The updated staging image object.

---

### `POST /api/admin/staging/[id]/publish`

Publish a staging image, creating vehicle and image records.

**URL Parameters:** `id` — staging image ID

Requires `make`, `model`, `year`, `regionSlug`, and `countryOfOrigin` to be set on the staging record before publishing.

**Response**

```json
{
  "vehicleId": "string",
  "imageId": "string"
}
```

---

### `GET /api/admin/autocomplete`

Autocomplete for admin form fields.

**Query Parameters**

| Parameter | Required | Description |
|-----------|----------|-------------|
| `field`   | Yes      | `make`, `model`, `trim`, `country`, `make_defaults`, `copyright_holder` |
| `make`    | No       | Filter models by make |
| `model`   | No       | Filter trims by model |

**Response**

- For `make`, `model`, `trim`, `country`, `copyright_holder` — `["string"]`
- For `make_defaults` — `{ "<make>": { "country": "string", "regionSlug": "string" } }`

---

### Makes

#### `GET /api/admin/makes`

Get all makes with vehicle counts.

**Response:** `[{ "make": "string", "count": 0 }]`

#### `POST /api/admin/makes`

Create or register a known make.

**Request Body:** `{ "make": "string" }`

**Response:** `{ "make": "string" }`

#### `PUT /api/admin/makes`

Rename a make across all vehicles and models.

**Request Body:** `{ "from": "string", "to": "string" }`

**Response:** `{ "updated": true }`

#### `DELETE /api/admin/makes`

Delete a make and all associated vehicles (cascade).

**Request Body:** `{ "make": "string" }`

**Response:** `204 No Content`

---

### Models

#### `GET /api/admin/makes/[make]/models`

Get all models for a make with vehicle counts.

**URL Parameters:** `make`

**Response:** `[{ "model": "string", "count": 0 }]`

#### `POST /api/admin/makes/[make]/models`

Create or register a known model.

**URL Parameters:** `make`

**Request Body:** `{ "model": "string" }`

**Response:** `{ "make": "string", "model": "string" }`

#### `PUT /api/admin/makes/[make]/models`

Rename a model within a make.

**URL Parameters:** `make`

**Request Body:** `{ "from": "string", "to": "string" }`

**Response:** `{ "updated": true }`

#### `DELETE /api/admin/makes/[make]/models`

Delete a model and all associated vehicles (cascade).

**URL Parameters:** `make`

**Request Body:** `{ "model": "string" }`

**Response:** `204 No Content`

---

### Categories

#### `GET /api/admin/categories`

Get all categories with vehicle counts.

**Response:** `[{ "id": "string", "slug": "string", "label": "string", "vehicleCount": 0 }]`

#### `POST /api/admin/categories`

Create a new category. `slug` must be unique.

**Request Body:** `{ "slug": "string", "label": "string" }`

**Response:** `201` — `{ "id": "string", "slug": "string", "label": "string", "vehicleCount": 0 }`

#### `PUT /api/admin/categories/[id]`

Update a category's label.

**URL Parameters:** `id`

**Request Body:** `{ "label": "string" }`

**Response:** `{ "id": "string", "slug": "string", "label": "string" }`

#### `DELETE /api/admin/categories/[id]`

Delete a category. Fails with `409` if any vehicles are assigned to it.

**URL Parameters:** `id`

**Response:** `204 No Content`

---

### `GET /api/admin/stats`

Get guess statistics for all active images.

**Response**

```json
[
  {
    "id": "string",
    "filename": "string",
    "vehicle": { "make": "string", "model": "string", "year": 0 },
    "stats": { "correctGuesses": 0, "incorrectGuesses": 0, "skipCount": 0 }
  }
]
```

---

### Card editor

> Used by the card editor at `/admin/card-editor`. `settings` is a card in the format the editor exports, always with a numeric `v`.

#### `GET /api/admin/cards`

List saved cards, newest first, as `{ "cards": [{ "id", "name", "settings", "updatedAt" }] }`.

#### `POST /api/admin/cards`, `PUT /api/admin/cards/[id]`, `DELETE /api/admin/cards/[id]`

Add, replace or delete a card. `POST` and `PUT` take `{ "name", "settings" }` and return `{ "id", "updatedAt" }`. `PUT` answers `404` when the card was deleted.

#### `GET /api/admin/card-reviews`

List what was decided about each maker's card, as `{ "reviews": [{ "make", "edition", "status", "settings", "note", "updatedAt" }] }`.

#### `PUT /api/admin/card-reviews`, `DELETE /api/admin/card-reviews`

Save or remove one review. `PUT` takes `{ "make", "edition", "status", "settings", "note" }` and `DELETE` takes `{ "make", "edition" }`.

- `edition`: `std`, `holo`, `sup`, `vin`, `sec`
- `status`: `approved`, `edited`, `needs_changes`

#### `GET /api/admin/card-photos`

Search active photos, 24 to a page. Every word in `q` has to match the make, the model or the year.

| Parameter | Required | Description |
|-----------|----------|-------------|
| `q`       | No       | For example `porsche 911 1973` |
| `page`    | No       | Starts at 1 |

#### `POST /api/admin/card-photos`

Upload a JPG, PNG or WebP of up to 4 MB, as the form field `file`. It goes to the `autoguessr/cards` folder in Cloudinary and returns `{ "publicId", "url" }`.

#### `GET /api/admin/card-photos/url`

Find the address of a photo kept on a card. `source` is `game:<image id>` or `upload:<Cloudinary id>`.
