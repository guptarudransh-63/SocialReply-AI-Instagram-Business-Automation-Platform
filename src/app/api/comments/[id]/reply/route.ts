import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { replyToInstagramComment } from "@/lib/meta/client";
import { incrementUsage } from "@/lib/billing/usage";

const actionSchema = z.object({
  action: z.enum(["SEND", "IGNORE"]),
  replyText: z.string().trim().max(1000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const comment = await prisma.comment.findFirst({
    where: { id, businessId: session.businessId },
    include: { instagramAccount: { include: { oauthToken: true } } },
  });
  if (!comment) {
    return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (parsed.data.action === "IGNORE") {
    const updated = await prisma.comment.update({
      where: { id: comment.id },
      data: { status: "IGNORED_SPAM", isSpam: true },
    });
    return NextResponse.json({ comment: updated });
  }

  const finalReply = (parsed.data.replyText || comment.replyText || "").trim();
  if (!finalReply) {
    return NextResponse.json({ error: "Reply text is required." }, { status: 400 });
  }

  let status: "REPLIED" | "FAILED" = "REPLIED";
  let replyExternalId: string | null = null;

  if (
    comment.instagramAccount.connectionMode === "LIVE" &&
    comment.instagramAccount.oauthToken
  ) {
    try {
      const token = decryptSecret(comment.instagramAccount.oauthToken.encryptedAccessToken);
      const sent = await replyToInstagramComment(comment.externalCommentId, finalReply, token);
      replyExternalId = sent.id;
    } catch {
      status = "FAILED";
    }
  } else {
    replyExternalId = `demo_cmt_reply_${Date.now()}`;
  }

  const updated = await prisma.comment.update({
    where: { id: comment.id },
    data: {
      replyText: finalReply,
      replyExternalId,
      replyMode: comment.replyMode === "APPROVAL" ? "APPROVAL" : "MANUAL",
      status,
      repliedAt: status === "REPLIED" ? new Date() : null,
    },
  });

  if (status === "REPLIED") {
    await incrementUsage(session.businessId, { aiRepliesUsed: 1, commentsHandled: 1 });
    await prisma.analyticsEvent.create({
      data: {
        businessId: session.businessId,
        eventType: "COMMENT_HANDLED",
        channel: "COMMENT",
        intent: comment.intent,
        isAutomated: comment.replyMode === "APPROVAL",
      },
    });
  }

  return NextResponse.json({ comment: updated });
}
