// GET /api/leaderboard?board=<mode>&period=day|week|alltime — one row per player for a board, the player's own
// place (even outside the top 20), the next player to pass, and each podium player's place in every mode.
import type { NextRequest } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { getPlayerId } from "@/app/lib/player";
import { getEnabledModes } from "@/app/lib/feature-flags-server";
import { getLevelProgress } from "@/app/lib/levels";
import { toAvatarId, type AvatarId } from "@/app/lib/avatars";
import { toStreakLength } from "@/app/lib/player-facts";
import { GameMode, type ModeId } from "@/app/lib/constants";
import { isBoardPeriod, isDailyWeekSum, periodStartUtc, type BoardId } from "@/app/lib/leaderboard";

export interface LeaderboardEntry {
  place: number;
  isTied: boolean;
  isYou: boolean;
  /** Username for a named player, otherwise their initials or "Guest". Never a player id. */
  name: string;
  isGuest: boolean;
  level: number | null;
  avatarId: AvatarId | null;
  hasRing: boolean;
  /** In the board's own unit: points, cars, or a streak length. */
  score: number;
  detail: string | null;
  /** The top three and the player on every board. */
  places: Partial<Record<ModeId, number>>;
}

export interface Leaderboard {
  entries: LeaderboardEntry[];
  you: (LeaderboardEntry & { toPass: { name: string; gap: number } | null }) | null;
  total: number;
}

// A row from the board query. `who` groups a player's games (their id, or a guest game's id).
interface BoardRow {
  who: string;
  playerId: string | null;
  initials: string | null;
  score: number;
  playedAt: Date;
  days: number;
  place: number;
  row: number;
  isTied: boolean;
  total: number;
  username: string | null;
  isNamed: boolean;
  avatar: string | null;
}

interface PlaceRow {
  who: string;
  mode: string;
  place: number;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // ResultsScreen still links /leaderboard?mode=<mode>, so accept that as the board too.
  const boardParam = searchParams.get("board") ?? searchParams.get("mode") ?? GameMode.Daily;
  const periodParam = searchParams.get("period") ?? "alltime";
  if (!isBoardPeriod(periodParam)) {
    return Response.json({ error: "Unknown period" }, { status: 400 });
  }

  const enabledModes = await getEnabledModes();
  const board = enabledModes.find((m) => m === boardParam) as BoardId | undefined;
  if (!board) {
    return Response.json({ error: "This board does not exist" }, { status: 400 });
  }

  const playerId = await getPlayerId(request.cookies);
  const start = periodStartUtc(periodParam);
  const weekSum = isDailyWeekSum(board, periodParam);

  const rows = await queryBoard(board, start, weekSum, playerId);
  const places = await queryPlaces(rows, enabledModes, start, weekSum);
  const levels = await queryLevels(rows);

  const toEntry = (r: BoardRow): LeaderboardEntry => ({
    place: r.place,
    isTied: r.isTied,
    isYou: playerId !== null && r.playerId === playerId,
    name: entryName(r),
    isGuest: !r.isNamed,
    level: r.isNamed && r.playerId ? (levels.get(r.playerId) ?? 0) : null,
    avatarId: r.isNamed ? toAvatarId(r.avatar) : null,
    hasRing: false,
    score: displayScore(board, r.score),
    detail: detailFor(board, weekSum, r),
    places: places.get(r.who) ?? {},
  });

  const entries = rows.filter((r) => r.row <= 20).map(toEntry);

  let you: Leaderboard["you"] = null;
  const youRow = playerId !== null ? rows.find((r) => r.playerId === playerId) : undefined;
  if (youRow) {
    // The nearest better result above the player: the SQL already returns that row.
    const above = rows.filter((r) => r.place < youRow.place).sort((a, b) => b.row - a.row)[0];
    const toPass = above
      ? { name: entryName(above), gap: displayScore(board, above.score) - displayScore(board, youRow.score) }
      : null;
    you = { ...toEntry(youRow), toPass };
  }

  return Response.json({ entries, you, total: rows[0]?.total ?? 0 } satisfies Leaderboard);
}

function entryName(r: BoardRow): string {
  return r.isNamed && r.username ? r.username : (r.initials ?? "Guest");
}

/** Higher or Lower stores 50·n(n+1); the board shows the streak length n. Other boards show the score as-is. */
function displayScore(board: BoardId, score: number): number {
  return board === GameMode.HigherLower ? toStreakLength(score) : score;
}

function detailFor(board: BoardId, weekSum: boolean, r: BoardRow): string | null {
  if (board === GameMode.Daily && weekSum) return `${r.days} day${r.days === 1 ? "" : "s"}`;
  return null;
}

function queryBoard(board: BoardId, start: Date, weekSum: boolean, playerId: string | null) {
  return prisma.$queryRaw<BoardRow[]>`
    WITH played AS (
      SELECT g.mode::text AS mode, COALESCE(g."playerId", g.id) AS who, g."playerId" AS "playerId",
             g.initials, g."finalScore" AS score, 0::bigint AS "leftMs", g."startedAt" AS "playedAt"
      FROM "GameSession" g
      WHERE g."endedAt" IS NOT NULL AND g."finalScore" > 0 AND g.initials IS NOT NULL
        AND g.mode::text = ${board} AND ${board} <> 'daily' AND g."startedAt" >= ${start}
        AND NOT (g.mode::text = 'time_attack' AND g."finalScore" > 60)
      UNION ALL
      SELECT 'daily', COALESCE(s."playerId", s.id), s."playerId", NULL, s."totalScore",
             s."timeRemainingMs", s."startedAt"
      FROM "DailyChallengeSession" s JOIN "DailyChallenge" c ON c.id = s."challengeId"
      WHERE ${board} = 'daily' AND s."completedAt" IS NOT NULL AND s."totalScore" > 0 AND c."isPublished"
        AND c.date >= ${start} AND s."startedAt"::date = c.date::date
    ), best AS (
      SELECT DISTINCT ON (who) * FROM played WHERE NOT ${weekSum}
      ORDER BY who, score DESC, "leftMs" DESC, "playedAt"
    ), results AS (
      SELECT who, "playerId", initials, score, "leftMs", "playedAt", 1 AS days FROM best
      UNION ALL
      SELECT who, "playerId", NULL, SUM(score)::int, SUM("leftMs")::bigint, MAX("playedAt"), COUNT(*)::int
      FROM played WHERE ${weekSum} GROUP BY who, "playerId"
    ), ranked AS (
      SELECT *, RANK() OVER (ORDER BY score DESC, "leftMs" DESC)::int AS place,
             ROW_NUMBER() OVER (ORDER BY score DESC, "leftMs" DESC, "playedAt", who)::int AS row,
             COUNT(*) OVER (PARTITION BY score, "leftMs") > 1 AS "isTied", COUNT(*) OVER ()::int AS total
      FROM results WHERE score > 0
    ), me AS (SELECT * FROM ranked WHERE "playerId" = ${playerId})
    SELECT r.who, r."playerId", r.initials, r.score, r."playedAt", r.days, r.place, r.row, r."isTied", r.total,
           p.username, p."usernameKey" IS NOT NULL AS "isNamed", p.avatar
    FROM ranked r LEFT JOIN "Player" p ON p.id = r."playerId"
    WHERE r.row <= 20 OR r."playerId" = ${playerId}
       OR r.row = (SELECT MAX(x.row) FROM ranked x, me WHERE x.place < me.place)
    ORDER BY r.row
  `;
}

/** Each podium player's (and the player's own) place in every enabled mode, for the card backs. */
async function queryPlaces(rows: BoardRow[], enabledModes: ModeId[], start: Date, weekSum: boolean) {
  const whoIds = [...new Set(rows.filter((r) => r.row <= 3 || r.row > 20).map((r) => r.who))];
  const byWho = new Map<string, Partial<Record<ModeId, number>>>();
  if (whoIds.length === 0) return byWho;

  const placeRows = await prisma.$queryRaw<PlaceRow[]>`
    WITH played AS (
      SELECT g.mode::text AS mode, COALESCE(g."playerId", g.id) AS who, g."finalScore" AS score, 0::bigint AS "leftMs"
      FROM "GameSession" g
      WHERE g."endedAt" IS NOT NULL AND g."finalScore" > 0 AND g.initials IS NOT NULL
        AND g.mode::text = ANY(ARRAY[${Prisma.join(enabledModes)}]::text[]) AND g.mode::text <> 'daily'
        AND g."startedAt" >= ${start} AND NOT (g.mode::text = 'time_attack' AND g."finalScore" > 60)
      UNION ALL
      SELECT 'daily', COALESCE(s."playerId", s.id), s."totalScore", s."timeRemainingMs"
      FROM "DailyChallengeSession" s JOIN "DailyChallenge" c ON c.id = s."challengeId"
      WHERE 'daily' = ANY(ARRAY[${Prisma.join(enabledModes)}]::text[]) AND s."completedAt" IS NOT NULL
        AND s."totalScore" > 0 AND c."isPublished" AND c.date >= ${start} AND s."startedAt"::date = c.date::date
    ), best AS (
      SELECT DISTINCT ON (mode, who) * FROM played WHERE NOT (${weekSum} AND mode = 'daily')
      ORDER BY mode, who, score DESC, "leftMs" DESC
    ), results AS (
      SELECT mode, who, score, "leftMs" FROM best
      UNION ALL
      SELECT mode, who, SUM(score)::int, SUM("leftMs")::bigint FROM played WHERE ${weekSum} AND mode = 'daily' GROUP BY mode, who
    ), placed AS (
      SELECT who, mode, RANK() OVER (PARTITION BY mode ORDER BY score DESC, "leftMs" DESC)::int AS place FROM results
    )
    SELECT who, mode, place FROM placed WHERE who = ANY(ARRAY[${Prisma.join(whoIds)}]::text[])
  `;

  for (const { who, mode, place } of placeRows) {
    const forWho = byWho.get(who) ?? {};
    forWho[mode as ModeId] = place;
    byWho.set(who, forWho);
  }
  return byWho;
}

/** Level comes from a named player's lifetime XP, as elsewhere. Guests and unnamed players have none. */
async function queryLevels(rows: BoardRow[]) {
  const ids = rows.flatMap((r) => (r.isNamed && r.playerId ? [r.playerId] : []));
  if (ids.length === 0) return new Map<string, number>();
  const totals = await prisma.xpEvent.groupBy({ by: ["playerId"], where: { playerId: { in: ids } }, _sum: { amount: true } });
  return new Map(totals.map(({ playerId, _sum }) => [playerId, getLevelProgress(_sum.amount ?? 0).level]));
}
