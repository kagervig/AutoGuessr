// Admin API for the approvals, edits and notes on each car maker's card.
import type { NextRequest } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { parseCardReview, parseCardReviewKey } from "@/app/lib/card-editor";
import { prisma } from "@/app/lib/prisma";

export async function GET() {
  return Response.json({ reviews: await prisma.cardReview.findMany() });
}

export async function PUT(request: NextRequest) {
  const { value, error } = parseCardReview(await request.json().catch(() => null));
  if (!value) return Response.json({ error }, { status: 400 });

  const { make, edition, status, note } = value;
  const data = { status, note, settings: value.settings as Prisma.InputJsonObject };
  await prisma.cardReview.upsert({
    where: { make_edition: { make, edition } },
    create: { make, edition, ...data },
    update: data,
  });
  return new Response(null, { status: 204 });
}

export async function DELETE(request: NextRequest) {
  const { value, error } = parseCardReviewKey(await request.json().catch(() => null));
  if (!value) return Response.json({ error }, { status: 400 });

  await prisma.cardReview.deleteMany({ where: value });
  return new Response(null, { status: 204 });
}
