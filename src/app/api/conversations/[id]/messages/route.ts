import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { sendMessageSchema } from "@/lib/validation";
import { decryptSecret } from "@/lib/crypto";
import { sendInstagramDirectMessage } from "@/lib/meta/client";
import { logger } from "@/lib/logger";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, businessId: session.businessId },
    include: {
      instagramAccount: { include: { oauthToken: true } },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message" },
      { status: 400 }
    );
  }

  let status: "SENT" | "FAILED" = "SENT";
  let externalMessageId: string | null = null;
  let errorMessage: string | null = null;

  if (
    conversation.instagramAccount.connectionMode === "LIVE" &&
    conversation.instagramAccount.oauthToken
  ) {
    try {
      const token = decryptSecret(
        conversation.instagramAccount.oauthToken.encryptedAccessToken
      );
      const sent = await sendInstagramDirectMessage({
        igUserId: conversation.instagramAccount.igUserId,
        recipientId: conversation.externalParticipantId,
        message: parsed.data.body,
        accessToken: token,
      });
      externalMessageId = sent.message_id;
    } catch (err) {
      status = "FAILED";
      errorMessage = err instanceof Error ? err.message : "Failed to deliver DM via Meta API";
      logger.error("Manual IG DM failed", {
        conversationId: conversation.id,
        error: errorMessage,
      });
    }
  } else {
    externalMessageId = `demo_manual_${Date.now()}`;
  }

  let message;
  if (parsed.data.approveDraftId) {
    const draft = await prisma.message.findFirst({
      where: {
        id: parsed.data.approveDraftId,
        conversationId: conversation.id,
        businessId: session.businessId,
      },
    });
    if (draft) {
      message = await prisma.message.update({
        where: { id: draft.id },
        data: {
          body: parsed.data.body,
          status,
          externalMessageId,
          errorMessage,
          senderUserId: session.userId,
        },
      });
    }
  }

  if (!message) {
    message = await prisma.message.create({
      data: {
        businessId: session.businessId,
        conversationId: conversation.id,
        direction: "OUTBOUND",
        senderType: "AGENT",
        senderUserId: session.userId,
        body: parsed.data.body,
        status,
        externalMessageId,
        errorMessage,
      },
    });
  }

  if (status === "SENT") {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessagePreview: parsed.data.body.slice(0, 140),
        lastMessageAt: new Date(),
      },
    });
    await prisma.analyticsEvent.create({
      data: {
        businessId: session.businessId,
        eventType: "MANUAL_REPLY_SENT",
        channel: "DM",
        isAutomated: false,
      },
    });
  }

  return NextResponse.json({ message }, { status: status === "SENT" ? 201 : 502 });
}
