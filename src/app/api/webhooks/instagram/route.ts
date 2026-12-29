import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { verifyMetaSignature } from "@/lib/crypto";
import { logger } from "@/lib/logger";
import {
  processIncomingComment,
  processIncomingDirectMessage,
} from "@/lib/meta/events";

/**
 * Meta Webhook Subscription Verification (GET)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
    logger.info("Meta webhook verified successfully");
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

interface MetaWebhookEntry {
  id: string;
  changes?: Array<{
    field: string;
    value: {
      id?: string;
      text?: string;
      from?: { id?: string; username?: string };
      media?: { id?: string };
    };
  }>;
  messaging?: Array<{
    sender?: { id?: string };
    recipient?: { id?: string };
    message?: { mid?: string; text?: string; is_echo?: boolean };
  }>;
}

/**
 * Meta Webhook Event Receiver (POST)
 * - Verifies HMAC-SHA256 X-Hub-Signature-256
 * - Persists events idempotently to WebhookEvent table
 * - Dispatches comments & messages to shared processor
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const appSecret = process.env.META_APP_SECRET?.trim() || "";

  const signatureValid = appSecret
    ? verifyMetaSignature(rawBody, signature, appSecret)
    : false;

  if (!appSecret) {
    logger.warn("Meta webhook received while META_APP_SECRET is unset");
    return NextResponse.json(
      { error: "Meta webhook secret is not configured on this server." },
      { status: 503 }
    );
  }

  if (!signatureValid) {
    logger.warn("Invalid Meta webhook signature rejected");
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const eventHash = crypto.createHash("sha256").update(rawBody).digest("hex");
  const existingEvent = await prisma.webhookEvent.findUnique({
    where: { externalEventId: `meta:${eventHash}` },
  });
  if (existingEvent) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let payload: { object?: string; entry?: MetaWebhookEntry[] };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const webhookRecord = await prisma.webhookEvent.create({
    data: {
      externalEventId: `meta:${eventHash}`,
      provider: "META",
      eventType: payload.object || "instagram",
      signatureValid: true,
      payload: rawBody.slice(0, 10000),
      status: "RECEIVED",
    },
  });

  try {
    for (const entry of payload.entry ?? []) {
      const account = await prisma.instagramAccount.findFirst({
        where: { igUserId: entry.id, status: "CONNECTED" },
      });
      if (!account) continue;

      for (const change of entry.changes ?? []) {
        if (change.field === "comments" && change.value?.id && change.value?.text) {
          await processIncomingComment({
            instagramAccountId: account.id,
            externalCommentId: change.value.id,
            mediaId: change.value.media?.id || "unknown_media",
            authorUsername: change.value.from?.username || "instagram_user",
            authorId: change.value.from?.id,
            text: change.value.text,
          });
        }
      }

      for (const msgEvent of entry.messaging ?? []) {
        if (msgEvent.message?.is_echo) continue;
        if (msgEvent.message?.mid && msgEvent.message?.text && msgEvent.sender?.id) {
          await processIncomingDirectMessage({
            instagramAccountId: account.id,
            externalMessageId: msgEvent.message.mid,
            senderId: msgEvent.sender.id,
            senderUsername: `ig_${msgEvent.sender.id.slice(-6)}`,
            text: msgEvent.message.text,
          });
        }
      }
    }

    await prisma.webhookEvent.update({
      where: { id: webhookRecord.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await prisma.webhookEvent.update({
      where: { id: webhookRecord.id },
      data: { status: "FAILED", errorMessage: errMsg },
    });
    logger.error("Meta webhook processing failed", { error: errMsg });
  }

  return NextResponse.json({ ok: true });
}
