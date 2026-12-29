import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { conversationUpdateSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, businessId: session.businessId },
    include: {
      instagramAccount: { select: { id: true, username: true, connectionMode: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { senderUser: { select: { id: true, name: true } } },
      },
      notes: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, name: true } } },
      },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  // Clear unread count on view
  if (conversation.unreadCount > 0) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { unreadCount: 0 },
    });
  }

  return NextResponse.json({
    conversation: {
      ...conversation,
      unreadCount: 0,
      tags: safeJsonParse<string[]>(conversation.tags, []),
      messages: conversation.messages.map((m) => ({
        ...m,
        kbSources: safeJsonParse<string[]>(m.kbSources, []),
      })),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.conversation.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = conversationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload" },
      { status: 400 }
    );
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) data.status = parsed.data.status;
  if (parsed.data.aiPaused !== undefined) data.aiPaused = parsed.data.aiPaused;
  if (parsed.data.isLead !== undefined) data.isLead = parsed.data.isLead;
  if (parsed.data.unreadCount !== undefined) data.unreadCount = parsed.data.unreadCount;
  if (parsed.data.tags !== undefined) data.tags = JSON.stringify(parsed.data.tags);

  if (parsed.data.assignedToId !== undefined) {
    if (parsed.data.assignedToId === null) {
      data.assignedToId = null;
    } else {
      // Ensure assignee belongs to the same tenant
      const member = await prisma.teamMember.findFirst({
        where: {
          businessId: session.businessId,
          userId: parsed.data.assignedToId,
          status: "ACTIVE",
        },
      });
      if (!member) {
        return NextResponse.json(
          { error: "Assigned team member not found in this workspace." },
          { status: 400 }
        );
      }
      data.assignedToId = parsed.data.assignedToId;
    }
  }

  const updated = await prisma.conversation.update({
    where: { id: existing.id },
    data,
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  if (parsed.data.aiPaused !== undefined || parsed.data.status === "RESOLVED") {
    await logAudit({
      businessId: session.businessId,
      userId: session.userId,
      action:
        parsed.data.status === "RESOLVED"
          ? "CONVERSATION_RESOLVED"
          : parsed.data.aiPaused
            ? "AI_PAUSED"
            : "AI_RESUMED",
      resourceType: "Conversation",
      resourceId: existing.id,
    });
  }

  return NextResponse.json({
    conversation: {
      ...updated,
      tags: safeJsonParse<string[]>(updated.tags, []),
    },
  });
}
