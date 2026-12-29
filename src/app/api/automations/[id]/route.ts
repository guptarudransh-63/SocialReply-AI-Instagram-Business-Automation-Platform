import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { automationRuleSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.automationRule.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Automation rule not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = automationRuleSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid rule update" },
      { status: 400 }
    );
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.description !== undefined) data.description = parsed.data.description;
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
  if (parsed.data.triggerEvent !== undefined) data.triggerEvent = parsed.data.triggerEvent;
  if (parsed.data.matchType !== undefined) data.matchType = parsed.data.matchType;
  if (parsed.data.keywords !== undefined) data.keywords = JSON.stringify(parsed.data.keywords);
  if (parsed.data.conditions !== undefined) data.conditions = JSON.stringify(parsed.data.conditions);
  if (parsed.data.replyMode !== undefined) data.replyMode = parsed.data.replyMode;
  if (parsed.data.replyTemplate !== undefined) data.replyTemplate = parsed.data.replyTemplate;
  if (parsed.data.aiInstructions !== undefined) data.aiInstructions = parsed.data.aiInstructions;
  if (parsed.data.replyStyle !== undefined) data.replyStyle = parsed.data.replyStyle;
  if (parsed.data.followUpActions !== undefined)
    data.followUpActions = JSON.stringify(parsed.data.followUpActions);
  if (parsed.data.handoffToHuman !== undefined) data.handoffToHuman = parsed.data.handoffToHuman;
  if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;

  const updated = await prisma.automationRule.update({
    where: { id: existing.id },
    data,
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "AUTOMATION_UPDATED",
    resourceType: "AutomationRule",
    resourceId: updated.id,
    details: { name: updated.name, isActive: updated.isActive },
  });

  return NextResponse.json({
    rule: {
      ...updated,
      keywords: safeJsonParse<string[]>(updated.keywords, []),
      conditions: safeJsonParse<Record<string, unknown>>(updated.conditions, {}),
      followUpActions: safeJsonParse<string[]>(updated.followUpActions, []),
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.automationRule.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Automation rule not found." }, { status: 404 });
  }

  await prisma.automationRule.delete({ where: { id: existing.id } });
  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "AUTOMATION_DELETED",
    resourceType: "AutomationRule",
    resourceId: id,
    details: { name: existing.name },
  });

  return NextResponse.json({ ok: true });
}
