import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { safeJsonParse } from "@/lib/utils";
import { aiSettingsSchema } from "@/lib/validation";
import { getIntegrationStatus } from "@/lib/env";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  let settings = await prisma.aISettings.findUnique({
    where: { businessId: session.businessId },
  });

  if (!settings) {
    settings = await prisma.aISettings.create({
      data: { businessId: session.businessId },
    });
  }

  const integrations = getIntegrationStatus();

  return NextResponse.json({
    settings: {
      ...settings,
      handoffKeywords: safeJsonParse<string[]>(settings.handoffKeywords, []),
    },
    aiStatus: integrations.ai,
  });
}

export async function PATCH(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const body = await request.json();
  const parsed = aiSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid AI settings" },
      { status: 400 }
    );
  }

  const updated = await prisma.aISettings.upsert({
    where: { businessId: session.businessId },
    update: {
      defaultStyle: parsed.data.defaultStyle,
      replyMode: parsed.data.replyMode,
      commentAutoReply: parsed.data.commentAutoReply,
      dmAutoReply: parsed.data.dmAutoReply,
      customInstructions: parsed.data.customInstructions,
      ignoreSpam: parsed.data.ignoreSpam,
      preventDuplicates: parsed.data.preventDuplicates,
      confidenceThreshold: parsed.data.confidenceThreshold,
      handoffKeywords: JSON.stringify(parsed.data.handoffKeywords),
      fallbackMessage: parsed.data.fallbackMessage,
      strictGrounding: parsed.data.strictGrounding,
      ...(parsed.data.model ? { model: parsed.data.model } : {}),
    },
    create: {
      businessId: session.businessId,
      defaultStyle: parsed.data.defaultStyle,
      replyMode: parsed.data.replyMode,
      commentAutoReply: parsed.data.commentAutoReply,
      dmAutoReply: parsed.data.dmAutoReply,
      customInstructions: parsed.data.customInstructions,
      ignoreSpam: parsed.data.ignoreSpam,
      preventDuplicates: parsed.data.preventDuplicates,
      confidenceThreshold: parsed.data.confidenceThreshold,
      handoffKeywords: JSON.stringify(parsed.data.handoffKeywords),
      fallbackMessage: parsed.data.fallbackMessage,
      strictGrounding: parsed.data.strictGrounding,
      model: parsed.data.model || "gpt-4o-mini",
    },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "AI_SETTINGS_UPDATED",
    resourceType: "AISettings",
    resourceId: updated.id,
    details: { style: updated.defaultStyle, mode: updated.replyMode },
  });

  return NextResponse.json({
    settings: {
      ...updated,
      handoffKeywords: safeJsonParse<string[]>(updated.handoffKeywords, []),
    },
  });
}
