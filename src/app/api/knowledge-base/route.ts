import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { knowledgeDocSchema } from "@/lib/validation";
import { estimateTokens } from "@/lib/utils";
import { getPlanAndUsage } from "@/lib/billing/usage";
import { logAudit } from "@/lib/audit";

export async function GET(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();

  const where: Record<string, unknown> = { businessId: session.businessId };
  if (category && category !== "ALL") where.category = category;
  if (q) {
    where.OR = [{ title: { contains: q } }, { content: { contains: q } }];
  }

  const docs = await prisma.knowledgeDocument.findMany({
    where,
    orderBy: { updatedAt: "desc" },
  });

  const totalTokens = docs.reduce((acc, d) => acc + (d.isActive ? d.tokenEstimate : 0), 0);

  return NextResponse.json({ docs, totalTokens });
}

export async function POST(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const body = await request.json();
  const parsed = knowledgeDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid document" },
      { status: 400 }
    );
  }

  const { plan, counts } = await getPlanAndUsage(session.businessId);
  if (plan && counts.kbDocs >= plan.maxKbDocs) {
    return NextResponse.json(
      {
        error: `Your ${plan.name} plan allows up to ${plan.maxKbDocs} knowledge base documents.`,
      },
      { status: 403 }
    );
  }

  const doc = await prisma.knowledgeDocument.create({
    data: {
      businessId: session.businessId,
      title: parsed.data.title,
      category: parsed.data.category,
      content: parsed.data.content,
      sourceFileName: parsed.data.sourceFileName ?? null,
      isActive: parsed.data.isActive ?? true,
      tokenEstimate: estimateTokens(parsed.data.content),
    },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "KB_DOC_CREATED",
    resourceType: "KnowledgeDocument",
    resourceId: doc.id,
    details: { title: doc.title, category: doc.category },
  });

  return NextResponse.json({ doc }, { status: 201 });
}
