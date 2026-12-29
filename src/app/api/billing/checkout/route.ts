import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { logAudit } from "@/lib/audit";

const checkoutSchema = z.object({
  planCode: z.enum(["FREE", "STARTER", "PRO", "AGENCY"]),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
});

export async function POST(request: Request) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const body = await request.json();
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan selection." }, { status: 400 });
  }

  const plan = await prisma.subscriptionPlan.findUnique({
    where: { code: parsed.data.planCode },
  });
  if (!plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const integrations = getIntegrationStatus();

  // If Stripe is configured in production, callers should redirect to Stripe Checkout Session URL.
  // Here we transparently report live Stripe setup status or switch plans in clearly labeled Demo Mode.
  const priceCents =
    parsed.data.billingCycle === "ANNUAL" ? plan.priceAnnual * 12 : plan.priceMonthly;
  const periodEnd = new Date();
  periodEnd.setDate(periodEnd.getDate() + (parsed.data.billingCycle === "ANNUAL" ? 365 : 30));

  const subscription = await prisma.subscription.upsert({
    where: { businessId: session.businessId },
    update: {
      planId: plan.id,
      billingCycle: parsed.data.billingCycle,
      billingMode: integrations.stripe.configured ? "LIVE" : "DEMO",
      status: "ACTIVE",
      currentPeriodStart: new Date(),
      currentPeriodEnd: periodEnd,
    },
    create: {
      businessId: session.businessId,
      planId: plan.id,
      billingCycle: parsed.data.billingCycle,
      billingMode: integrations.stripe.configured ? "LIVE" : "DEMO",
      status: "ACTIVE",
      currentPeriodEnd: periodEnd,
    },
    include: { plan: true },
  });

  if (priceCents > 0) {
    await prisma.payment.create({
      data: {
        businessId: session.businessId,
        subscriptionId: subscription.id,
        amountCents: priceCents,
        status: integrations.stripe.configured ? "OPEN" : "DEMO",
        invoiceNumber: `INV-${new Date().getUTCFullYear()}-${Date.now().toString().slice(-6)}`,
        description: `${plan.name} Plan — ${parsed.data.billingCycle === "ANNUAL" ? "Annual" : "Monthly"}${
          integrations.stripe.configured ? "" : " (Demo Mode)"
        }`,
        paidAt: integrations.stripe.configured ? null : new Date(),
      },
    });
  }

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "SUBSCRIPTION_CHANGED",
    resourceType: "Subscription",
    resourceId: subscription.id,
    details: { planCode: plan.code, billingCycle: parsed.data.billingCycle, mode: subscription.billingMode },
  });

  return NextResponse.json({
    subscription,
    mode: integrations.stripe.mode,
    message: integrations.stripe.configured
      ? `Switched to ${plan.name}. Connect your Stripe Price IDs to redirect to live Stripe Checkout.`
      : `Plan updated to ${plan.name} in Demo Mode (no real charge). Configure STRIPE_SECRET_KEY to enable live payments.`,
  });
}
