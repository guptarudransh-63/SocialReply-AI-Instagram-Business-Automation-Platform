import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";

export async function GET(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const daysParam = Number(searchParams.get("days") || "30");
  const days = [7, 30, 90].includes(daysParam) ? daysParam : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [events, totalConversations, topRules] = await Promise.all([
    prisma.analyticsEvent.findMany({
      where: {
        businessId: session.businessId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.conversation.count({
      where: { businessId: session.businessId, createdAt: { gte: since } },
    }),
    prisma.automationRule.findMany({
      where: { businessId: session.businessId },
      orderBy: { triggerCount: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        triggerEvent: true,
        triggerCount: true,
        isActive: true,
        replyMode: true,
      },
    }),
  ]);

  let commentsHandled = 0;
  let automatedReplies = 0;
  let manualReplies = 0;
  let leadsGenerated = 0;
  let humanHandoffs = 0;
  let responseTimeSum = 0;
  let responseTimeCount = 0;
  let dmsHandled = 0;

  const dailyMap = new Map<
    string,
    { date: string; dms: number; comments: number; automated: number; leads: number }
  >();
  const intentMap = new Map<string, number>();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    dailyMap.set(key, { date: label, dms: 0, comments: 0, automated: 0, leads: 0 });
  }

  for (const ev of events) {
    const key = ev.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (ev.channel === "COMMENT") {
      commentsHandled += 1;
      if (bucket) bucket.comments += 1;
    } else {
      dmsHandled += 1;
      if (bucket) bucket.dms += 1;
    }

    if (ev.isAutomated) {
      automatedReplies += 1;
      if (bucket) bucket.automated += 1;
    } else {
      manualReplies += 1;
    }

    if (ev.isLead) {
      leadsGenerated += 1;
      if (bucket) bucket.leads += 1;
    }
    if (ev.isHandoff) humanHandoffs += 1;
    if (ev.responseTimeMs && ev.responseTimeMs > 0) {
      responseTimeSum += ev.responseTimeMs;
      responseTimeCount += 1;
    }
    if (ev.intent) {
      intentMap.set(ev.intent, (intentMap.get(ev.intent) ?? 0) + 1);
    }
  }

  const totalReplies = automatedReplies + manualReplies;
  const automationSuccessRate =
    totalReplies > 0 ? Math.round((automatedReplies / totalReplies) * 100) : 0;
  const avgResponseTimeMs =
    responseTimeCount > 0 ? Math.round(responseTimeSum / responseTimeCount) : 0;

  return NextResponse.json({
    rangeDays: days,
    summary: {
      totalConversations: Math.max(totalConversations, dmsHandled),
      commentsHandled,
      dmsHandled,
      automatedReplies,
      manualReplies,
      avgResponseTimeMs,
      leadsGenerated,
      humanHandoffs,
      automationSuccessRate,
    },
    trends: Array.from(dailyMap.values()),
    intents: Array.from(intentMap.entries())
      .map(([name, value]) => ({
        name: name.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
        value,
      }))
      .sort((a, b) => b.value - a.value),
    topRules,
  });
}
