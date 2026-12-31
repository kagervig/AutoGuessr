-- The leaderboard in two queries, run on Postgres 16 with this repo's migrations. No new tables or columns.
-- $1 board: 'overall' or a mode        $2 first moment that counts (UTC), or '-infinity' for all time
-- $3 modes that are switched on        $4 the player asking, or null       $5 true when dailies are added up (this week)

PREPARE board(text, timestamp, text[], text, boolean) AS
WITH played AS (
  -- A guest with no saved player is counted per game, since nothing links their games together.
  SELECT g.mode::text AS mode, COALESCE(g."playerId", g.id) AS who, g."playerId", g.initials, g."finalScore" AS score,
         0::bigint AS "leftMs", g."startedAt" AS "playedAt", NULL::int AS "rightCount", 1 AS days
  FROM "GameSession" g
  WHERE g."endedAt" IS NOT NULL AND g."finalScore" > 0 AND g.initials IS NOT NULL
    AND g.mode::text = ANY($3) AND g.mode::text <> 'daily' AND g."startedAt" >= $2
    AND NOT (g.mode::text = 'time_attack' AND g."finalScore" > 60)
  UNION ALL
  -- Only dailies played on their own day, so nobody can climb from the archive.
  SELECT 'daily', COALESCE(s."playerId", s.id), s."playerId", NULL, s."totalScore",
         s."timeRemainingMs", s."startedAt", (SELECT COUNT(*)::int FROM unnest(s."roundScores") r WHERE r > 0), 1
  FROM "DailyChallengeSession" s JOIN "DailyChallenge" c ON c.id = s."challengeId"
  WHERE 'daily' = ANY($3) AND s."completedAt" IS NOT NULL AND s."totalScore" > 0 AND c."isPublished"
    AND c.date >= $2 AND s."startedAt"::date = c.date::date
), best AS (
  SELECT DISTINCT ON (mode, who) * FROM played WHERE NOT ($5 AND mode = 'daily')
  ORDER BY mode, who, score DESC, "leftMs" DESC, "playedAt"
), results AS (
  SELECT * FROM best
  UNION ALL
  SELECT mode, who, "playerId", NULL, SUM(score)::int, SUM("leftMs")::bigint, MAX("playedAt"), SUM("rightCount")::int, COUNT(*)::int
  FROM played WHERE $5 AND mode = 'daily' GROUP BY mode, who, "playerId"
), placed AS (
  SELECT *, RANK() OVER (PARTITION BY mode ORDER BY score DESC, "leftMs" DESC)::int AS place FROM results
), chosen AS (
  SELECT who, "playerId", initials, score, "leftMs", "playedAt", "rightCount", days FROM placed WHERE mode = $1
  UNION ALL
  SELECT who, "playerId", MAX(initials), SUM(COALESCE((ARRAY[25,18,15,12,10,8,6,4,2,1])[place], 0))::int, 0, MIN("playedAt"), NULL, COUNT(*)::int
  FROM placed WHERE $1 = 'overall' AND "playerId" IS NOT NULL GROUP BY who, "playerId"
), ranked AS (
  SELECT *, RANK() OVER (ORDER BY score DESC, "leftMs" DESC)::int AS place,
         ROW_NUMBER() OVER (ORDER BY score DESC, "leftMs" DESC, "playedAt", who)::int AS row,
         COUNT(*) OVER (PARTITION BY score, "leftMs") > 1 AS "isTied", COUNT(*) OVER ()::int AS total
  FROM chosen WHERE score > 0
), me AS (SELECT * FROM ranked WHERE "playerId" = $4)
SELECT r.*, p.username, p."usernameKey" IS NOT NULL AS "isNamed", p.avatar
FROM ranked r LEFT JOIN "Player" p ON p.id = r."playerId"
WHERE r.row <= 20 OR r."playerId" = $4
   -- The next player to pass: the nearest one above with a better result.
   OR r.row = (SELECT MAX(x.row) FROM ranked x, me WHERE x.place < me.place)
ORDER BY r.row;

-- $1 players (the podium and the one asking)       $2, $3 and $4 as $2, $3 and $5 above
PREPARE places(text[], timestamp, text[], boolean) AS
WITH played AS (
  -- A guest with no saved player is counted per game, since nothing links their games together.
  SELECT g.mode::text AS mode, COALESCE(g."playerId", g.id) AS who, g."playerId", g.initials, g."finalScore" AS score,
         0::bigint AS "leftMs", g."startedAt" AS "playedAt", NULL::int AS "rightCount", 1 AS days
  FROM "GameSession" g
  WHERE g."endedAt" IS NOT NULL AND g."finalScore" > 0 AND g.initials IS NOT NULL
    AND g.mode::text = ANY($3) AND g.mode::text <> 'daily' AND g."startedAt" >= $2
    AND NOT (g.mode::text = 'time_attack' AND g."finalScore" > 60)
  UNION ALL
  -- Only dailies played on their own day, so nobody can climb from the archive.
  SELECT 'daily', COALESCE(s."playerId", s.id), s."playerId", NULL, s."totalScore",
         s."timeRemainingMs", s."startedAt", (SELECT COUNT(*)::int FROM unnest(s."roundScores") r WHERE r > 0), 1
  FROM "DailyChallengeSession" s JOIN "DailyChallenge" c ON c.id = s."challengeId"
  WHERE 'daily' = ANY($3) AND s."completedAt" IS NOT NULL AND s."totalScore" > 0 AND c."isPublished"
    AND c.date >= $2 AND s."startedAt"::date = c.date::date
), best AS (
  SELECT DISTINCT ON (mode, who) * FROM played WHERE NOT ($4 AND mode = 'daily')
  ORDER BY mode, who, score DESC, "leftMs" DESC, "playedAt"
), results AS (
  SELECT * FROM best
  UNION ALL
  SELECT mode, who, "playerId", NULL, SUM(score)::int, SUM("leftMs")::bigint, MAX("playedAt"), SUM("rightCount")::int, COUNT(*)::int
  FROM played WHERE $4 AND mode = 'daily' GROUP BY mode, who, "playerId"
), placed AS (
  SELECT *, RANK() OVER (PARTITION BY mode ORDER BY score DESC, "leftMs" DESC)::int AS place FROM results
)
SELECT who, mode, place FROM placed WHERE who = ANY($1);
