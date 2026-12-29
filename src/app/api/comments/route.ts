import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { safeJsonParse } from "@/lib/utils";

export async function GET(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const where: Record<string, unknown> = { businessId: session.businessId };
  if (status && status !== "ALL") where.status = status;

  const comments = await prisma.comment.findMany({
    where,
    include: {
      instagramAccount: { select: { id: true, username: true, connectionMode: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    comments: comments.map((c) => ({
      ...c,
      kbSources: safeJsonParse<string[]>(c.kbSources, []),
    })),
  });
}
