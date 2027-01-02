// Admin endpoint for the daily pack's foil colours.
import type { NextRequest } from "next/server";
import { isPackColorList } from "@/app/lib/pack-colors";
import { getPackColors, savePackColors } from "@/app/lib/pack-colors-server";

export async function GET() {
  return Response.json({ colors: await getPackColors() });
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { colors?: unknown } | null;
  if (!isPackColorList(body?.colors)) {
    return Response.json({ error: "Pick at least one colour" }, { status: 400 });
  }
  await savePackColors(body.colors);
  return Response.json({ colors: body.colors });
}
