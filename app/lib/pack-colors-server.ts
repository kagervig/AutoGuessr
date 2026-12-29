// Server-only access to the pack colours an admin picked.
import { DEFAULT_PACK_COLORS, isPackColorList, pickPackColor, type PackColor } from "./pack-colors";
import { prisma } from "./prisma";

// NOTE: shares the RevealSettings table, which holds one row of JSON settings per type.
const SETTINGS_TYPE = "daily_pack";

export async function getPackColors(): Promise<PackColor[]> {
  const row = await prisma.revealSettings.findUnique({ where: { type: SETTINGS_TYPE } });
  const colors = (row?.settings as { colors?: unknown } | undefined)?.colors;
  return isPackColorList(colors) ? colors : DEFAULT_PACK_COLORS;
}

export async function getPackColor(date: string): Promise<PackColor> {
  return pickPackColor(await getPackColors(), date);
}

export async function savePackColors(colors: PackColor[]): Promise<void> {
  const settings = { colors };
  await prisma.revealSettings.upsert({
    where: { type: SETTINGS_TYPE },
    create: { type: SETTINGS_TYPE, settings },
    update: { settings },
  });
}
