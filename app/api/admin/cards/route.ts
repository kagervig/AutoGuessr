// Admin API for listing and adding saved cards.
import type { NextRequest } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { parseCard } from "@/app/lib/card-editor";
import { prisma } from "@/app/lib/prisma";

export async function GET() {
  const cards = await prisma.savedCard.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, settings: true, updatedAt: true },
  });
  return Response.json({ cards });
}

export async function POST(request: NextRequest) {
  const { value, error } = parseCard(await request.json().catch(() => null));
  if (!value) return Response.json({ error }, { status: 400 });

  const card = await prisma.savedCard.create({
    data: { name: value.name, settings: value.settings as Prisma.InputJsonObject },
    select: { id: true, updatedAt: true },
  });
  return Response.json(card, { status: 201 });
}
