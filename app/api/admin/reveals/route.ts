// Admin API for reading and changing the Hardcore reveal settings.
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getReveals } from "@/app/lib/reveal-settings-server";
import { getSettingsError, isRevealTypeId, type Settings } from "@/app/lib/reveal-types";

export async function GET() {
  return Response.json({ reveals: await getReveals() });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { type?: unknown; settings?: unknown } | null;
  if (!body || !isRevealTypeId(body.type)) {
    return Response.json({ error: "Unknown reveal type" }, { status: 400 });
  }
  const error = getSettingsError(body.type, body.settings);
  if (error) return Response.json({ error }, { status: 400 });

  const { type } = body;
  const settings = body.settings as Settings;
  await prisma.revealSettings.upsert({
    where: { type },
    create: { type, settings },
    update: { settings },
  });
  return Response.json({ type, settings });
}
