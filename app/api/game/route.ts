// API route for starting a new game session.
import type { NextRequest } from "next/server";
import type { Prisma } from "../../../app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { shuffle, selectDistractors, vehicleLabel, imageUrl, TIME_LIMITS, proLevelBonus, type VehicleForDistractor } from "@/app/lib/game";
import { ROUNDS_PER_GAME, GameMode } from "@/app/lib/constants";
import { selectTieredImages } from "@/app/lib/image-selection";
import { getOrCreateTodaysFeatured } from "@/app/lib/car-of-the-day";
import { parseFilterConfig } from "@/app/lib/filter-config";

type Mode = Exclude<GameMode, typeof GameMode.Daily>;

// The Daily Challenge has its own endpoints under /api/daily-challenge.
const VALID_MODES = Object.values(GameMode).filter((mode): mode is Mode => mode !== GameMode.Daily);

const TIMED_SESSION_SECONDS = 20 * 60;
// Without a round limit, a game can outlast any short session.
const UNTIMED_SESSION_SECONDS = 24 * 60 * 60;

/**
 * Verifies a Cloudflare Turnstile token.
 * 
 * @param token - The response token from the Turnstile widget.
 * @returns True if the verification succeeded.
 */
async function verifyTurnstile(token: string): Promise<boolean> {
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET_KEY, response: token }),
  });
  const data = await res.json();
  return data.success === true;
}

/**
 * Handles the creation of a new game session.
 * 
 * Flow:
 * 1. Validate mode and bot check (Turnstile).
 * 2. Parse and build database filters.
 * 3. Select images based on mode (Tiered/Ranked vs Random).
 * 4. Create a GameSession and generate Rounds.
 * 5. Pre-compute distractor choices for Easy/Practice modes.
 * 6. Set a session cookie and return obfuscated round data.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mode = searchParams.get("mode") as Mode | null;
  const filterRaw = searchParams.get("filter");
  const cfToken = searchParams.get("cf_token");
  let playerId = searchParams.get("playerId");

  // --- 1. Validation & Bot Check ---
  if (playerId) {
    const player = await prisma.player.findUnique({
      where: { id: playerId },
      select: { id: true },
    });
    if (!player) {
      playerId = null;
    }
  }

  if (!mode || !VALID_MODES.some((m) => m === mode)) {
    return Response.json({ error: "Invalid or missing mode" }, { status: 400 });
  }

  if (process.env.NODE_ENV === "production" && process.env.TURNSTILE_SECRET_KEY) {
    if (!cfToken) {
      return Response.json({ error: "Bot check required" }, { status: 403 });
    }
    const ok = await verifyTurnstile(cfToken);
    if (!ok) {
      return Response.json({ error: "Bot check failed" }, { status: 403 });
    }
  }

  // --- 2. Filter Processing ---
  const filterConfig = parseFilterConfig(filterRaw);

  // Build vehicle filter — AND across dimensions, OR within each dimension
  const vehicleFilters: Prisma.VehicleWhereInput[] = [];
  if (filterConfig.categorySlugs?.length) {
    vehicleFilters.push({
      categories: { some: { category: { slug: { in: filterConfig.categorySlugs } } } },
    });
  }
  if (filterConfig.regionSlugs?.length) {
    vehicleFilters.push({ region: { slug: { in: filterConfig.regionSlugs } } });
  }
  if (filterConfig.countries?.length) {
    vehicleFilters.push({ countryOfOrigin: { in: filterConfig.countries } });
  }
  if (filterConfig.makes?.length) {
    vehicleFilters.push({ make: { in: filterConfig.makes } });
  }

  // Minimal image shape shared by both the tiered and non-tiered selection paths
  type SelectableImage = {
    id: string;
    filename: string;
    vehicleId: string;
    vehicle: { id: string; make: string; model: string; year: number; era: string };
    pointsBonus?: true;
  };

  let selected: SelectableImage[];
  let makes: string[] | undefined;

  // --- 3. Image Selection ---
  if (mode === GameMode.Easy || mode === GameMode.Standard || mode === GameMode.Hardcore) {
    try {
      if (mode === GameMode.Easy) {
        selected = await selectTieredImages(mode, vehicleFilters);
      } else {
        [selected, makes] = await Promise.all([
          selectTieredImages(mode, vehicleFilters),
          prisma.vehicle
            .findMany({ select: { make: true }, distinct: ["make"], orderBy: { make: "asc" } })
            .then((rows) => rows.map((v) => v.make)),
        ]);
      }
    } catch (err) {
      if (err instanceof Error && err.message === "Not enough images match this filter") {
        return Response.json(
          { error: "Not enough cars match this filter. Try broadening your selection." },
          { status: 400 }
        );
      }
      throw err;
    }
  } else {
    // custom, practice, time_attack: existing shuffle-and-slice path
    const imageWhere: Prisma.ImageWhereInput = {
      isActive: true,
      ...(vehicleFilters.length ? { vehicle: { AND: vehicleFilters } } : {}),
    };

    const allImages = await prisma.image.findMany({
      where: imageWhere,
      include: {
        vehicle: {
          select: { id: true, make: true, model: true, year: true, era: true },
        },
      },
      orderBy: { uploadedAt: "desc" },
    });

    if (allImages.length < 4) {
      return Response.json(
        { error: "Not enough cars match this filter. Try broadening your selection." },
        { status: 400 }
      );
    }

    selected = shuffle(allImages).slice(0, ROUNDS_PER_GAME);

    if (mode === GameMode.Custom || mode === GameMode.TimeAttack) {
      const distinctMakes = await prisma.vehicle.findMany({
        select: { make: true },
        distinct: ["make"],
        orderBy: { make: "asc" },
      });
      makes = distinctMakes.map((v) => v.make);
    }
  }

  // Snapshot the current Car of the Day so mid-midnight sessions can't farm two bonuses
  let featuredVehicleIdAtStart: string | null = null;
  try {
    const featured = await getOrCreateTodaysFeatured();
    featuredVehicleIdAtStart = featured.vehicleId;
  } catch {
    // No eligible featured vehicle — bonus simply won't fire this session
  }

  // --- 4. Session & Round Creation ---
  const sessionToken = crypto.randomUUID();
  const session = await prisma.gameSession.create({
    data: {
      mode,
      filterConfig: { ...filterConfig },
      sessionToken,
      featuredVehicleIdAtStart,
      playerId,
    },
  });

  // Create rounds
  const timeLimitMs = mode === GameMode.TimeAttack ? TIME_LIMITS[GameMode.TimeAttack] : null;

  // Easy mode: pre-compute distractor choices before the transaction to avoid per-round updates
  let precomputedChoices: { vehicleId: string; label: string }[][] | undefined;
  if (mode === GameMode.Easy) {
    const allVehicles = await prisma.vehicle.findMany({
      select: {
        id: true,
        make: true,
        model: true,
        era: true,
        categories: { select: { category: { select: { slug: true } } } },
      },
    });
    const vehiclePool: VehicleForDistractor[] = allVehicles.map((v) => ({
      ...v,
      categorySlugs: v.categories.map((c) => c.category.slug),
    }));
    const vehicleMap = new Map(vehiclePool.map((v) => [v.id, v]));
    precomputedChoices = selected.map((image) => {
      const correct = vehicleMap.get(image.vehicle.id) ?? { ...image.vehicle, categorySlugs: [] } as VehicleForDistractor;
      const distractors = selectDistractors(correct, vehiclePool, 3, filterConfig.makes);
      return shuffle([
        { vehicleId: correct.id, label: vehicleLabel(correct) },
        ...distractors.map((d) => ({ vehicleId: d.id, label: vehicleLabel(d) })),
      ]);
    });
  }

  const selectedImageIds = selected.map((img) => img.id);
  const imageStatsList = await prisma.imageStats.findMany({
    where: { imageId: { in: selectedImageIds } },
    select: { imageId: true, correctGuesses: true, incorrectGuesses: true },
  });
  const imageStatsMap = new Map(imageStatsList.map((s) => [s.imageId, s]));

  const rounds = await prisma.$transaction(
    selected.map((image, i) => {
      const stats = imageStatsMap.get(image.id);
      const roundProBonus = stats ? proLevelBonus(stats.correctGuesses, stats.incorrectGuesses) : 0;
      return prisma.round.create({
        data: {
          gameId: session.id,
          imageId: image.id,
          sequenceNumber: i + 1,
          easyChoices: precomputedChoices ? precomputedChoices[i].map((c) => c.vehicleId) : [],
          timeLimitMs,
          proBonus: roundProBonus,
        },
      });
    })
  );

  // --- 5. Response Building ---
  // Build response rounds — vehicle identity is intentionally omitted to prevent client-side cheating
  const roundData = selected.map((image, i) => ({
    roundId: rounds[i].id,
    sequenceNumber: i + 1,
    imageId: image.id,
    imageUrl: imageUrl(image.filename, image.vehicleId),
    ...(image.pointsBonus ? { pointsBonus: true } : {}),
  }));

  // Easy mode: build easyChoices response from pre-computed choices
  let easyChoices: Record<string, { vehicleId: string; label: string }[]> | undefined;
  if (mode === GameMode.Easy && precomputedChoices) {
    easyChoices = Object.fromEntries(rounds.map((round, i) => [round.id, precomputedChoices![i]]));
  }

  // Practice mode: generate and persist 4 choices per round
  if (mode === GameMode.Practice) {
    const allVehicles = await prisma.vehicle.findMany({
      select: {
        id: true,
        make: true,
        model: true,
        era: true,
        categories: { select: { category: { select: { slug: true } } } },
      },
    });
    const vehiclePool: VehicleForDistractor[] = allVehicles.map((v) => ({
      ...v,
      categorySlugs: v.categories.map((c) => c.category.slug),
    }));
    const vehicleMap = new Map(vehiclePool.map((v) => [v.id, v]));

    easyChoices = {};
    for (let i = 0; i < selected.length; i++) {
      const correct = vehicleMap.get(selected[i].vehicle.id) ?? { ...selected[i].vehicle, categorySlugs: [] } as VehicleForDistractor;
      const distractors = selectDistractors(correct, vehiclePool, 3, filterConfig.makes);
      const choices = shuffle([
        { vehicleId: correct.id, label: vehicleLabel(correct) },
        ...distractors.map((d) => ({ vehicleId: d.id, label: vehicleLabel(d) })),
      ]);

      // Persist choices on the round
      await prisma.round.update({
        where: { id: rounds[i].id },
        data: { easyChoices: choices.map((c) => c.vehicleId) },
      });

      easyChoices[rounds[i].id] = choices;
    }
  }

  const isProduction = process.env.NODE_ENV === "production";
  const sessionMaxAge = TIME_LIMITS[mode] === null ? UNTIMED_SESSION_SECONDS : TIMED_SESSION_SECONDS;
  const response = Response.json({
    gameId: session.id,
    rounds: roundData,
    ...(easyChoices ? { easyChoices } : {}),
    ...(makes ? { makes } : {}),
    ...(mode === GameMode.TimeAttack ? { timeLimitMs: TIME_LIMITS[GameMode.TimeAttack] } : {}),
  });
  response.headers.set(
    "Set-Cookie",
    `st_${session.id}=${sessionToken}; HttpOnly; SameSite=Strict; Max-Age=${sessionMaxAge}; Path=/${isProduction ? "; Secure" : ""}`,
  );
  return response;
}
