import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { simulateEventSchema } from "@/lib/validation";
import {
  processIncomingComment,
  processIncomingDirectMessage,
} from "@/lib/meta/events";

/**
 * Development / Demo Mode webhook simulator so users can test end-to-end
 * comment replies, DM automation, spam filtering, and lead capture without Meta review.
 */
export async function POST(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const body = await request.json();
  const parsed = simulateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const account = await prisma.instagramAccount.findFirst({
    where: { businessId: session.businessId, status: "CONNECTED" },
    orderBy: { connectedAt: "asc" },
  });

  if (!account) {
    return NextResponse.json(
      { error: "Connect an Instagram account (or Demo account) first." },
      { status: 400 }
    );
  }

  const { type, username, text, mediaCaption } = parsed.data;
  if (type === "COMMENT") {
    const result = await processIncomingComment({
      instagramAccountId: account.id,
      externalCommentId: `sim_cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mediaId: "sim_media_post",
      mediaCaption: mediaCaption || "Featured product reel (Simulated)",
      authorUsername: username,
      text,
    });
    return NextResponse.json({ simulated: true, type: "COMMENT", ...result });
  }

  const result = await processIncomingDirectMessage({
    instagramAccountId: account.id,
    externalMessageId: `sim_dm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderId: `sim_sender_${username.replace(/[^a-z0-9]/gi, "").toLowerCase()}`,
    senderUsername: username,
    senderName: username,
    text,
  });

  return NextResponse.json({ simulated: true, type: "DM", ...result });
}
