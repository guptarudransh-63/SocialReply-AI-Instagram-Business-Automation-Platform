import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { knowledgeDocSchema } from "@/lib/validation";
import { estimateTokens } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.knowledgeDocument.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = knowledgeDocSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update" },
      { status: 400 }
    );
  }

  const doc = await prisma.knowledgeDocument.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.content !== undefined
        ? { content: parsed.data.content, tokenEstimate: estimateTokens(parsed.data.content) }
        : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
  });

  return NextResponse.json({ doc });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.knowledgeDocument.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  await prisma.knowledgeDocument.delete({ where: { id: existing.id } });
  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "KB_DOC_DELETED",
    resourceType: "KnowledgeDocument",
    resourceId: id,
    details: { title: existing.title },
  });

  return NextResponse.json({ ok: true });
}
