import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole, requireSession } from "@/lib/auth";
import { automationRuleSchema } from "@/lib/validation";
import { AUTOMATION_TEMPLATES } from "@/lib/templates";
import { safeJsonParse } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const rules = await prisma.automationRule.findMany({
    where: { businessId: session.businessId },
    orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    rules: rules.map((r) => ({
      ...r,
      keywords: safeJsonParse<string[]>(r.keywords, []),
      conditions: safeJsonParse<Record<string, unknown>>(r.conditions, {}),
      followUpActions: safeJsonParse<string[]>(r.followUpActions, []),
    })),
    templates: AUTOMATION_TEMPLATES,
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const body = await request.json();
  const parsed = automationRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid rule configuration" },
      { status: 400 }
    );
  }

  const rule = await prisma.automationRule.create({
    data: {
      businessId: session.businessId,
      name: parsed.data.name,
      description: parsed.data.description,
      templateKey: parsed.data.templateKey ?? null,
      isActive: parsed.data.isActive,
      triggerEvent: parsed.data.triggerEvent,
      matchType: parsed.data.matchType,
      keywords: JSON.stringify(parsed.data.keywords),
      conditions: JSON.stringify(parsed.data.conditions ?? {}),
      replyMode: parsed.data.replyMode,
      replyTemplate: parsed.data.replyTemplate,
      aiInstructions: parsed.data.aiInstructions,
      replyStyle: parsed.data.replyStyle,
      followUpActions: JSON.stringify(parsed.data.followUpActions),
      handoffToHuman: parsed.data.handoffToHuman,
      priority: parsed.data.priority,
    },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "AUTOMATION_CREATED",
    resourceType: "AutomationRule",
    resourceId: rule.id,
    details: { name: rule.name },
  });

  return NextResponse.json(
    {
      rule: {
        ...rule,
        keywords: parsed.data.keywords,
        conditions: parsed.data.conditions ?? {},
        followUpActions: parsed.data.followUpActions,
      },
    },
    { status: 201 }
  );
}
