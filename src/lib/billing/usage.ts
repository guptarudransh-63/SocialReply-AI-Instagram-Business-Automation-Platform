import { prisma } from "@/lib/db";
import { getPeriodKey } from "@/lib/utils";

export async function incrementUsage(
  businessId: string,
  deltas: {
    aiRepliesUsed?: number;
    commentsHandled?: number;
    dmsHandled?: number;
    leadsCaptured?: number;
  }
) {
  const periodKey = getPeriodKey();
  return prisma.usageRecord.upsert({
    where: {
      businessId_periodKey: { businessId, periodKey },
    },
    update: {
      aiRepliesUsed: { increment: deltas.aiRepliesUsed ?? 0 },
      commentsHandled: { increment: deltas.commentsHandled ?? 0 },
      dmsHandled: { increment: deltas.dmsHandled ?? 0 },
      leadsCaptured: { increment: deltas.leadsCaptured ?? 0 },
    },
    create: {
      businessId,
      periodKey,
      aiRepliesUsed: deltas.aiRepliesUsed ?? 0,
      commentsHandled: deltas.commentsHandled ?? 0,
      dmsHandled: deltas.dmsHandled ?? 0,
      leadsCaptured: deltas.leadsCaptured ?? 0,
    },
  });
}

export async function getPlanAndUsage(businessId: string) {
  const periodKey = getPeriodKey();
  const [subscription, usage, accountsCount, teamCount, kbCount] = await Promise.all([
    prisma.subscription.findUnique({
      where: { businessId },
      include: { plan: true },
    }),
    prisma.usageRecord.findUnique({
      where: { businessId_periodKey: { businessId, periodKey } },
    }),
    prisma.instagramAccount.count({
      where: { businessId, status: { not: "DISCONNECTED" } },
    }),
    prisma.teamMember.count({
      where: { businessId, status: { in: ["ACTIVE", "INVITED"] } },
    }),
    prisma.knowledgeDocument.count({ where: { businessId } }),
  ]);

  return {
    subscription,
    plan: subscription?.plan ?? null,
    usage: usage ?? {
      periodKey,
      aiRepliesUsed: 0,
      commentsHandled: 0,
      dmsHandled: 0,
      leadsCaptured: 0,
    },
    counts: {
      accounts: accountsCount,
      teamMembers: teamCount,
      kbDocs: kbCount,
    },
  };
}
