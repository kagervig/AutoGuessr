// Admin API for changing and deleting one saved card.
import type { NextRequest } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { parseCard } from "@/app/lib/card-editor";
import { prisma } from "@/app/lib/prisma";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { value, error } = parseCard(await request.json().catch(() => null));
  if (!value) return Response.json({ error }, { status: 400 });

  // updateManyAndReturn leaves a card that was deleted elsewhere as an empty result rather than an exception.
  const [card] = await prisma.savedCard.updateManyAndReturn({
    where: { id },
    data: { name: value.name, settings: value.settings as Prisma.InputJsonObject },
    select: { id: true, updatedAt: true },
  });
  if (!card) return Response.json({ error: "This card was deleted" }, { status: 404 });
  return Response.json(card);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await prisma.savedCard.deleteMany({ where: { id } });
  return new Response(null, { status: 204 });
}
