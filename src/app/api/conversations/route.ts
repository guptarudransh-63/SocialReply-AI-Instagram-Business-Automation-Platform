import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { safeJsonParse } from "@/lib/utils";

export async function GET(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const channel = searchParams.get("channel");
  const leadOnly = searchParams.get("lead") === "true";
  const aiPaused = searchParams.get("aiPaused");
  const search = searchParams.get("q")?.trim();

  const where: Record<string, unknown> = { businessId: session.businessId };
  if (status && status !== "ALL") where.status = status;
  if (channel && channel !== "ALL") where.channel = channel;
  if (leadOnly) where.isLead = true;
  if (aiPaused === "true") where.aiPaused = true;
  if (aiPaused === "false") where.aiPaused = false;
  if (search) {
    where.OR = [
      { participantUsername: { contains: search } },
      { participantName: { contains: search } },
      { lastMessagePreview: { contains: search } },
    ];
  }

  const conversations = await prisma.conversation.findMany({
    where,
    include: {
      instagramAccount: { select: { id: true, username: true, connectionMode: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      _count: { select: { messages: true, notes: true } },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    conversations: conversations.map((c) => ({
      ...c,
      tags: safeJsonParse<string[]>(c.tags, []),
    })),
  });
}
