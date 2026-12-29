import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { getPlanAndUsage } from "@/lib/billing/usage";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    accounts,
    pendingComments,
    recentConversations,
    activeRulesCount,
    kbDocsCount,
    events7d,
    planData,
  ] = await Promise.all([
    prisma.instagramAccount.findMany({
      where: { businessId: session.businessId },
      select: {
        id: true,
        username: true,
        connectionMode: true,
        status: true,
        followersCount: true,
      },
    }),
    prisma.comment.findMany({
      where: { businessId: session.businessId, status: "PENDING_APPROVAL" },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.conversation.findMany({
      where: { businessId: session.businessId },
      orderBy: { lastMessageAt: "desc" },
      take: 5,
    }),
    prisma.automationRule.count({
      where: { businessId: session.businessId, isActive: true },
    }),
    prisma.knowledgeDocument.count({
      where: { businessId: session.businessId, isActive: true },
    }),
    prisma.analyticsEvent.findMany({
      where: { businessId: session.businessId, createdAt: { gte: since7d } },
      orderBy: { createdAt: "asc" },
    }),
    getPlanAndUsage(session.businessId),
  ]);

  const trendMap = new Map<string, { date: string; dms: number; comments: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, {
      date: d.toLocaleDateString("en-US", { weekday: "short" }),
      dms: 0,
      comments: 0,
    });
  }

  let autoCount = 0;
  let leadsCount = 0;
  let rtSum = 0;
  let rtCount = 0;
  for (const ev of events7d) {
    const bucket = trendMap.get(ev.createdAt.toISOString().slice(0, 10));
    if (bucket) {
      if (ev.channel === "COMMENT") bucket.comments += 1;
      else bucket.dms += 1;
    }
    if (ev.isAutomated) autoCount += 1;
    if (ev.isLead) leadsCount += 1;
    if (ev.responseTimeMs) {
      rtSum += ev.responseTimeMs;
      rtCount += 1;
    }
  }

  return NextResponse.json({
    session,
    integrations: getIntegrationStatus(),
    kpis: {
      totalEvents7d: events7d.length,
      automatedRate:
        events7d.length > 0 ? Math.round((autoCount / events7d.length) * 100) : 0,
      leads7d: leadsCount,
      avgResponseTimeMs: rtCount > 0 ? Math.round(rtSum / rtCount) : 0,
      pendingApprovals: pendingComments.length,
      activeRulesCount,
      kbDocsCount,
    },
    usage: planData.usage,
    plan: planData.plan
      ? {
          name: planData.plan.name,
          code: planData.plan.code,
          maxAiRepliesPerMonth: planData.plan.maxAiRepliesPerMonth,
        }
      : null,
    accounts,
    pendingComments,
    recentConversations,
    trend7d: Array.from(trendMap.values()),
  });
}
