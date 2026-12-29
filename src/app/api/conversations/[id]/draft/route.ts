import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { generateAIReply } from "@/lib/ai/engine";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, businessId: session.businessId },
    include: {
      messages: { orderBy: { createdAt: "desc" }, take: 8 },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const lastCustomer = conversation.messages.find((m) => m.direction === "INBOUND");
  if (!lastCustomer) {
    return NextResponse.json(
      { error: "No customer message found to reply to." },
      { status: 400 }
    );
  }

  const draft = await generateAIReply({
    businessId: session.businessId,
    channel: "DM",
    customerMessage: lastCustomer.body,
    customerName: conversation.participantName,
    authorUsername: conversation.participantUsername,
    conversationHistory: conversation.messages
      .slice()
      .reverse()
      .map((m) => ({
        role: m.direction === "INBOUND" ? "user" : "assistant",
        content: m.body,
      })),
  });

  return NextResponse.json({ draft });
}
