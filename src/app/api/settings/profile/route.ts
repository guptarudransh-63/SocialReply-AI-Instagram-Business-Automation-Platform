import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, requireSession, verifyPassword } from "@/lib/auth";
import { businessProfileSchema } from "@/lib/validation";
import { getIntegrationStatus } from "@/lib/env";
import { logAudit } from "@/lib/audit";

const profilePatchSchema = z.object({
  userName: z.string().trim().min(2).max(80).optional(),
  business: businessProfileSchema.optional(),
  onboardingStep: z.number().int().min(1).max(4).optional(),
  onboardingCompleted: z.boolean().optional(),
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/)
    .optional(),
});

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const [user, business] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, avatarUrl: true, lastLoginAt: true, createdAt: true },
    }),
    prisma.business.findUnique({
      where: { id: session.businessId },
    }),
  ]);

  return NextResponse.json({
    user,
    business,
    role: session.role,
    integrations: getIntegrationStatus(),
  });
}

export async function PATCH(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const body = await request.json();
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings update" },
      { status: 400 }
    );
  }

  if (parsed.data.userName) {
    await prisma.user.update({
      where: { id: session.userId },
      data: { name: parsed.data.userName },
    });
  }

  if (parsed.data.newPassword) {
    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user?.passwordHash || !parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to set a new password." },
        { status: 400 }
      );
    }
    const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: session.userId },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    });
    await logAudit({
      businessId: session.businessId,
      userId: session.userId,
      action: "PASSWORD_CHANGED",
      resourceType: "User",
      resourceId: session.userId,
    });
  }

  if (
    parsed.data.business ||
    parsed.data.onboardingStep !== undefined ||
    parsed.data.onboardingCompleted !== undefined
  ) {
    await prisma.business.update({
      where: { id: session.businessId },
      data: {
        ...(parsed.data.business
          ? {
              name: parsed.data.business.name,
              industry: parsed.data.business.industry,
              website: parsed.data.business.website || null,
              description: parsed.data.business.description || null,
              timezone: parsed.data.business.timezone,
              supportEmail: parsed.data.business.supportEmail || null,
              ...(parsed.data.business.dataRetentionDays !== undefined
                ? { dataRetentionDays: parsed.data.business.dataRetentionDays }
                : {}),
            }
          : {}),
        ...(parsed.data.onboardingStep !== undefined
          ? { onboardingStep: parsed.data.onboardingStep }
          : {}),
        ...(parsed.data.onboardingCompleted !== undefined
          ? { onboardingCompleted: parsed.data.onboardingCompleted }
          : {}),
      },
    });
  }

  const [user, business] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true },
    }),
    prisma.business.findUnique({ where: { id: session.businessId } }),
  ]);

  return NextResponse.json({ user, business });
}
