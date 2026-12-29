import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { getPlanAndUsage } from "@/lib/billing/usage";

const demoConnectSchema = z.object({
  username: z.string().trim().min(2).max(40).default("mybrand.demo"),
  name: z.string().trim().min(2).max(60).optional(),
});

export async function POST(request: Request) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const body = await request.json().catch(() => ({}));
  const parsed = demoConnectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid handle" }, { status: 400 });
  }

  const { plan, counts } = await getPlanAndUsage(session.businessId);
  if (plan && counts.accounts >= plan.maxAccounts) {
    return NextResponse.json(
      {
        error: `Your ${plan.name} plan allows up to ${plan.maxAccounts} connected account(s). Upgrade to connect more.`,
      },
      { status: 403 }
    );
  }

  const cleanHandle = parsed.data.username.replace(/^@/, "").toLowerCase();
  const igUserId = `demo_ig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const account = await prisma.instagramAccount.create({
    data: {
      businessId: session.businessId,
      igUserId,
      username: cleanHandle,
      name: parsed.data.name || session.businessName,
      accountType: "BUSINESS",
      followersCount: 4280,
      mediaCount: 48,
      connectionMode: "DEMO",
      status: "CONNECTED",
      webhookSubscribed: true,
      permissions: JSON.stringify([
        "instagram_basic",
        "instagram_manage_comments",
        "instagram_manage_messages",
      ]),
      lastSyncedAt: new Date(),
    },
  });

  await prisma.oAuthToken.create({
    data: {
      instagramAccountId: account.id,
      encryptedAccessToken: encryptSecret("DEMO_TOKEN_NOT_VALID_FOR_LIVE_META_API"),
      expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      scopes: JSON.stringify([
        "instagram_basic",
        "instagram_manage_comments",
        "instagram_manage_messages",
      ]),
    },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "INSTAGRAM_DEMO_CONNECTED",
    resourceType: "InstagramAccount",
    resourceId: account.id,
    details: { username: cleanHandle, mode: "DEMO" },
  });

  return NextResponse.json({ account }, { status: 201 });
}
