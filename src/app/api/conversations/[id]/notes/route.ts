import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";

const noteSchema = z.object({
  body: z.string().trim().min(1, "Note cannot be empty").max(1000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid note" },
      { status: 400 }
    );
  }

  const note = await prisma.internalNote.create({
    data: {
      businessId: session.businessId,
      conversationId: conversation.id,
      authorId: session.userId,
      body: parsed.data.body,
    },
    include: { author: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ note }, { status: 201 });
}
