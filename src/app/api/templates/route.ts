import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole, requireSession } from "@/lib/auth";
import { replyTemplateSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const templates = await prisma.replyTemplate.findMany({
    where: { businessId: session.businessId },
    orderBy: { usageCount: "desc" },
  });

  return NextResponse.json({
    templates: templates.map((t) => ({
      ...t,
      variables: safeJsonParse<string[]>(t.variables, []),
    })),
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const body = await request.json();
  const parsed = replyTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid template" },
      { status: 400 }
    );
  }

  const vars = Array.from(parsed.data.body.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1]);
  const template = await prisma.replyTemplate.create({
    data: {
      businessId: session.businessId,
      name: parsed.data.name,
      category: parsed.data.category,
      channel: parsed.data.channel,
      body: parsed.data.body,
      variables: JSON.stringify(Array.from(new Set(vars))),
    },
  });

  return NextResponse.json({ template: { ...template, variables: vars } }, { status: 201 });
}
