import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { attachSessionCookie, createSessionToken, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { status: "ACTIVE" },
          include: { business: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const activeMembership =
      user.memberships.find((m) => m.businessId === user.activeBusinessId) ??
      user.memberships[0];

    if (!activeMembership) {
      return NextResponse.json(
        { error: "No active workspace membership found for this account." },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), activeBusinessId: activeMembership.businessId },
    });

    await logAudit({
      businessId: activeMembership.businessId,
      userId: user.id,
      action: "USER_LOGIN",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: ip,
    });

    const token = await createSessionToken({
      userId: user.id,
      businessId: activeMembership.businessId,
    });

    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
      business: {
        id: activeMembership.business.id,
        name: activeMembership.business.name,
        onboardingCompleted: activeMembership.business.onboardingCompleted,
      },
      role: activeMembership.role,
    });
    attachSessionCookie(response, token);
    return response;
  } catch (err) {
    logger.error("Login error", { error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
