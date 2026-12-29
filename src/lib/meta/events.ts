import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { generateAIReply } from "@/lib/ai/engine";
import { logger } from "@/lib/logger";
import { incrementUsage } from "@/lib/billing/usage";
import {
  replyToInstagramComment,
  sendInstagramDirectMessage,
} from "./client";

export async function processIncomingComment(params: {
  instagramAccountId: string;
  externalCommentId: string;
  mediaId: string;
  mediaCaption?: string;
  authorUsername: string;
  authorId?: string;
  text: string;
}): Promise<{ status: string; commentId: string; duplicate?: boolean }> {
  // Duplicate prevention
  const existing = await prisma.comment.findUnique({
    where: { externalCommentId: params.externalCommentId },
  });
  if (existing) {
    return { status: "DUPLICATE_IGNORED", commentId: existing.id, duplicate: true };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id: params.instagramAccountId },
    include: { oauthToken: true },
  });
  if (!account) {
    throw new Error("Instagram account not found.");
  }

  const aiSettings = await prisma.aISettings.findUnique({
    where: { businessId: account.businessId },
  });

  const comment = await prisma.comment.create({
    data: {
      businessId: account.businessId,
      instagramAccountId: account.id,
      externalCommentId: params.externalCommentId,
      mediaId: params.mediaId,
      mediaCaption: params.mediaCaption ?? null,
      authorUsername: params.authorUsername.replace(/^@/, ""),
      authorId: params.authorId ?? null,
      text: params.text,
      status: "NEW",
    },
  });

  if (aiSettings && !aiSettings.commentAutoReply) {
    return { status: "NEW_MANUAL", commentId: comment.id };
  }

  const ai = await generateAIReply({
    businessId: account.businessId,
    channel: "COMMENT",
    customerMessage: params.text,
    authorUsername: params.authorUsername,
    mediaCaption: params.mediaCaption,
  });

  if (ai.isSpam) {
    await prisma.comment.update({
      where: { id: comment.id },
      data: {
        isSpam: true,
        intent: "spam",
        status: "IGNORED_SPAM",
        aiConfidence: ai.confidence,
      },
    });
    await prisma.analyticsEvent.create({
      data: {
        businessId: account.businessId,
        eventType: "SPAM_IGNORED",
        channel: "COMMENT",
        intent: "spam",
        isAutomated: true,
        responseTimeMs: ai.responseTimeMs,
      },
    });
    return { status: "IGNORED_SPAM", commentId: comment.id };
  }

  let finalStatus: "REPLIED" | "PENDING_APPROVAL" | "FAILED" = "PENDING_APPROVAL";
  let replyExternalId: string | null = null;
  let repliedAt: Date | null = null;

  if (ai.replyModeDecision === "AUTO" && ai.replyText) {
    if (account.connectionMode === "LIVE" && account.oauthToken) {
      try {
        const token = decryptSecret(account.oauthToken.encryptedAccessToken);
        const sent = await replyToInstagramComment(params.externalCommentId, ai.replyText, token);
        replyExternalId = sent.id;
        finalStatus = "REPLIED";
        repliedAt = new Date();
      } catch (err) {
        logger.error("Failed to send live IG comment reply", {
          commentId: comment.id,
          error: err instanceof Error ? err.message : String(err),
        });
        finalStatus = "FAILED";
      }
    } else {
      // Clearly simulated reply in Demo Mode (never calls Meta API)
      finalStatus = "REPLIED";
      replyExternalId = `demo_reply_${Date.now()}`;
      repliedAt = new Date();
    }
  }

  await prisma.comment.update({
    where: { id: comment.id },
    data: {
      intent: ai.intent,
      replyText: ai.replyText,
      replyExternalId,
      replyMode: ai.replyModeDecision === "AUTO" ? "AUTO" : "APPROVAL",
      aiConfidence: ai.confidence,
      ruleId: ai.matchedRuleId,
      kbSources: JSON.stringify(ai.kbSources),
      status: finalStatus,
      repliedAt,
    },
  });

  if (ai.matchedRuleId) {
    await prisma.automationRule.update({
      where: { id: ai.matchedRuleId },
      data: { triggerCount: { increment: 1 }, lastTriggeredAt: new Date() },
    });
  }

  await incrementUsage(account.businessId, {
    aiRepliesUsed: finalStatus === "REPLIED" ? 1 : 0,
    commentsHandled: 1,
    leadsCaptured: ai.isLead ? 1 : 0,
  });

  await prisma.analyticsEvent.create({
    data: {
      businessId: account.businessId,
      eventType: "COMMENT_HANDLED",
      channel: "COMMENT",
      intent: ai.intent,
      isAutomated: finalStatus === "REPLIED",
      isLead: ai.isLead,
      isHandoff: ai.shouldHandoff,
      responseTimeMs: ai.responseTimeMs,
    },
  });

  return { status: finalStatus, commentId: comment.id };
}

export async function processIncomingDirectMessage(params: {
  instagramAccountId: string;
  externalMessageId: string;
  senderId: string;
  senderUsername: string;
  senderName?: string;
  text: string;
}): Promise<{ status: string; conversationId: string; messageId: string; duplicate?: boolean }> {
  const existingMsg = await prisma.message.findUnique({
    where: { externalMessageId: params.externalMessageId },
  });
  if (existingMsg) {
    return {
      status: "DUPLICATE_IGNORED",
      conversationId: existingMsg.conversationId,
      messageId: existingMsg.id,
      duplicate: true,
    };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id: params.instagramAccountId },
    include: { oauthToken: true },
  });
  if (!account) {
    throw new Error("Instagram account not found.");
  }

  const cleanUsername = params.senderUsername.replace(/^@/, "");
  const conversation = await prisma.conversation.upsert({
    where: {
      instagramAccountId_externalParticipantId_channel: {
        instagramAccountId: account.id,
        externalParticipantId: params.senderId,
        channel: "DM",
      },
    },
    update: {
      lastMessagePreview: params.text.slice(0, 140),
      lastMessageAt: new Date(),
      unreadCount: { increment: 1 },
      status: "OPEN",
    },
    create: {
      businessId: account.businessId,
      instagramAccountId: account.id,
      externalParticipantId: params.senderId,
      participantUsername: cleanUsername,
      participantName: params.senderName || cleanUsername,
      channel: "DM",
      status: "OPEN",
      lastMessagePreview: params.text.slice(0, 140),
      lastMessageAt: new Date(),
      unreadCount: 1,
    },
  });

  const inbound = await prisma.message.create({
    data: {
      businessId: account.businessId,
      conversationId: conversation.id,
      externalMessageId: params.externalMessageId,
      direction: "INBOUND",
      senderType: "CUSTOMER",
      body: params.text,
      status: "SENT",
    },
  });

  const aiSettings = await prisma.aISettings.findUnique({
    where: { businessId: account.businessId },
  });

  if (conversation.aiPaused || (aiSettings && !aiSettings.dmAutoReply)) {
    return {
      status: "QUEUED_HUMAN",
      conversationId: conversation.id,
      messageId: inbound.id,
    };
  }

  const recentHistory = await prisma.message.findMany({
    where: { conversationId: conversation.id, status: "SENT" },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  const ai = await generateAIReply({
    businessId: account.businessId,
    channel: "DM",
    customerMessage: params.text,
    customerName: conversation.participantName,
    authorUsername: cleanUsername,
    conversationHistory: recentHistory
      .reverse()
      .map((m) => ({
        role: m.direction === "INBOUND" ? "user" : "assistant",
        content: m.body,
      })),
  });

  await prisma.message.update({
    where: { id: inbound.id },
    data: { intent: ai.intent },
  });

  if (ai.isSpam) {
    return {
      status: "IGNORED_SPAM",
      conversationId: conversation.id,
      messageId: inbound.id,
    };
  }

  const existingTags: string[] = (() => {
    try {
      return JSON.parse(conversation.tags);
    } catch {
      return [];
    }
  })();
  const nextTags = new Set(existingTags);
  if (ai.isLead) nextTags.add("lead");
  if (ai.shouldHandoff) nextTags.add("handoff");

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      intent: ai.intent,
      isLead: conversation.isLead || ai.isLead,
      leadScore: Math.max(conversation.leadScore, ai.leadScore),
      aiPaused: ai.shouldHandoff ? true : conversation.aiPaused,
      status: ai.shouldHandoff ? "PENDING" : "OPEN",
      tags: JSON.stringify(Array.from(nextTags)),
    },
  });

  let outboundStatus: "SENT" | "PENDING_APPROVAL" | "FAILED" = "PENDING_APPROVAL";
  let externalReplyId: string | null = null;
  let errorMessage: string | null = null;

  if (ai.replyModeDecision === "AUTO" && ai.replyText && !ai.shouldHandoff) {
    if (account.connectionMode === "LIVE" && account.oauthToken) {
      try {
        const token = decryptSecret(account.oauthToken.encryptedAccessToken);
        const res = await sendInstagramDirectMessage({
          igUserId: account.igUserId,
          recipientId: params.senderId,
          message: ai.replyText,
          accessToken: token,
        });
        externalReplyId = res.message_id;
        outboundStatus = "SENT";
      } catch (err) {
        outboundStatus = "FAILED";
        errorMessage = err instanceof Error ? err.message : "Failed to send Instagram DM";
        logger.error("Failed to send live IG DM", {
          conversationId: conversation.id,
          error: errorMessage,
        });
      }
    } else {
      outboundStatus = "SENT";
      externalReplyId = `demo_dm_${Date.now()}`;
    }
  }

  const outbound = await prisma.message.create({
    data: {
      businessId: account.businessId,
      conversationId: conversation.id,
      externalMessageId: externalReplyId,
      direction: "OUTBOUND",
      senderType: "AI",
      body: ai.replyText,
      status: outboundStatus,
      aiConfidence: ai.confidence,
      aiModel: ai.model,
      intent: ai.intent,
      ruleId: ai.matchedRuleId,
      kbSources: JSON.stringify(ai.kbSources),
      responseTimeMs: ai.responseTimeMs,
      errorMessage,
    },
  });

  if (outboundStatus === "SENT") {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessagePreview: ai.replyText.slice(0, 140),
        lastMessageAt: new Date(),
      },
    });
  }

  if (ai.matchedRuleId) {
    await prisma.automationRule.update({
      where: { id: ai.matchedRuleId },
      data: { triggerCount: { increment: 1 }, lastTriggeredAt: new Date() },
    });
  }

  await incrementUsage(account.businessId, {
    aiRepliesUsed: outboundStatus === "SENT" ? 1 : 0,
    dmsHandled: 1,
    leadsCaptured: ai.isLead ? 1 : 0,
  });

  await prisma.analyticsEvent.create({
    data: {
      businessId: account.businessId,
      eventType: ai.shouldHandoff ? "HUMAN_HANDOFF" : "AI_REPLY_SENT",
      channel: "DM",
      intent: ai.intent,
      isAutomated: outboundStatus === "SENT",
      isLead: ai.isLead,
      isHandoff: ai.shouldHandoff,
      responseTimeMs: ai.responseTimeMs,
    },
  });

  return {
    status: outboundStatus,
    conversationId: conversation.id,
    messageId: outbound.id,
  };
}
