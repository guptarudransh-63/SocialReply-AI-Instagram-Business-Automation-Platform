import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "Stripe webhook secret not configured." },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const sigHeader = request.headers.get("stripe-signature");
  if (!sigHeader) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  // Minimal HMAC verification per Stripe signing spec (t=...,v1=...)
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k, v];
    })
  );
  if (!parts.t || !parts.v1) {
    return NextResponse.json({ error: "Malformed stripe-signature header" }, { status: 400 });
  }
  const signedPayload = `${parts.t}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const valid =
    expected.length === parts.v1.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  if (!valid) {
    return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as { id?: string; type?: string; data?: { object?: Record<string, unknown> } };
  if (!event.id) return NextResponse.json({ ok: true });

  const existing = await prisma.webhookEvent.findUnique({
    where: { externalEventId: `stripe:${event.id}` },
  });
  if (existing) return NextResponse.json({ ok: true, duplicate: true });

  await prisma.webhookEvent.create({
    data: {
      externalEventId: `stripe:${event.id}`,
      provider: "STRIPE",
      eventType: event.type || "unknown",
      signatureValid: true,
      payload: rawBody.slice(0, 10000),
      status: "PROCESSED",
      processedAt: new Date(),
    },
  });

  logger.info("Stripe webhook received and verified", { eventType: event.type });
  return NextResponse.json({ ok: true });
}
