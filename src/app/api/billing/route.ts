import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getPlanAndUsage } from "@/lib/billing/usage";
import { getIntegrationStatus } from "@/lib/env";
import { safeJsonParse } from "@/lib/utils";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const [plans, planData, payments] = await Promise.all([
    prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } }),
    getPlanAndUsage(session.businessId),
    prisma.payment.findMany({
      where: { businessId: session.businessId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const integrations = getIntegrationStatus();

  return NextResponse.json({
    plans: plans.map((p) => ({
      ...p,
      features: safeJsonParse<string[]>(p.features, []),
    })),
    subscription: planData.subscription
      ? {
          ...planData.subscription,
          plan: {
            ...planData.subscription.plan,
            features: safeJsonParse<string[]>(planData.subscription.plan.features, []),
          },
        }
      : null,
    usage: planData.usage,
    counts: planData.counts,
    payments,
    stripeConfig: integrations.stripe,
  });
}
