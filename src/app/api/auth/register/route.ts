import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { attachSessionCookie, createSessionToken, hashPassword } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { slugify } from "@/lib/utils";
import { logAudit } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password, businessName } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Ensure Free plan exists even if seed hasn't run yet
    const freePlan = await prisma.subscriptionPlan.upsert({
      where: { code: "FREE" },
      update: {},
      create: {
        code: "FREE",
        name: "Free",
        description: "Explore SocialReply AI and test automations with a single account.",
        priceMonthly: 0,
        priceAnnual: 0,
        maxAccounts: 1,
        maxAiRepliesPerMonth: 100,
        maxTeamMembers: 1,
        maxKbDocs: 10,
        features: JSON.stringify([
          "1 Instagram Professional account",
          "100 AI replies / month",
          "Basic comment & DM rules",
          "Unified inbox",
        ]),
        sortOrder: 0,
      },
    });

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    const { user, business } = await prisma.$transaction(async (tx) => {
      const biz = await tx.business.create({
        data: {
          name: businessName,
          slug: slugify(businessName),
          supportEmail: email,
          onboardingStep: 1,
          onboardingCompleted: false,
        },
      });

      const usr = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          activeBusinessId: biz.id,
          lastLoginAt: new Date(),
        },
      });

      await tx.teamMember.create({
        data: {
          businessId: biz.id,
          userId: usr.id,
          role: "OWNER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      });

      await tx.aISettings.create({
        data: { businessId: biz.id },
      });

      await tx.subscription.create({
        data: {
          businessId: biz.id,
          planId: freePlan.id,
          status: "ACTIVE",
          billingCycle: "MONTHLY",
          billingMode: process.env.STRIPE_SECRET_KEY ? "LIVE" : "DEMO",
          currentPeriodEnd: periodEnd,
        },
      });

      return { user: usr, business: biz };
    });

    await logAudit({
      businessId: business.id,
      userId: user.id,
      action: "USER_REGISTERED",
      resourceType: "User",
      resourceId: user.id,
      details: { email: user.email, businessName: business.name },
      ipAddress: ip,
    });

    const token = await createSessionToken({ userId: user.id, businessId: business.id });
    const response = NextResponse.json(
      {
        user: { id: user.id, name: user.name, email: user.email },
        business: { id: business.id, name: business.name, onboardingCompleted: false },
      },
      { status: 201 }
    );
    attachSessionCookie(response, token);
    return response;
  } catch (err) {
    logger.error("Registration error", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
