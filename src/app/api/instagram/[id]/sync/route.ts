import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { fetchInstagramProfile } from "@/lib/meta/client";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const account = await prisma.instagramAccount.findFirst({
    where: { id, businessId: session.businessId },
    include: { oauthToken: true },
  });

  if (!account) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (account.connectionMode === "LIVE" && account.oauthToken) {
    try {
      const token = decryptSecret(account.oauthToken.encryptedAccessToken);
      const profile = await fetchInstagramProfile(account.igUserId, token);
      const updated = await prisma.instagramAccount.update({
        where: { id: account.id },
        data: {
          username: profile.username,
          name: profile.name,
          profilePictureUrl: profile.profilePictureUrl,
          followersCount: profile.followersCount,
          mediaCount: profile.mediaCount,
          lastSyncedAt: new Date(),
          lastError: null,
          status: "CONNECTED",
        },
      });
      return NextResponse.json({ account: updated, mode: "LIVE" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      await prisma.instagramAccount.update({
        where: { id: account.id },
        data: { lastError: msg, status: "ERROR" },
      });
      return NextResponse.json({ error: msg }, { status: 502 });
    }
  }

  const updated = await prisma.instagramAccount.update({
    where: { id: account.id },
    data: { lastSyncedAt: new Date(), lastError: null, status: "CONNECTED" },
  });
  return NextResponse.json({
    account: updated,
    mode: "DEMO",
    note: "Demo account timestamp refreshed. Connect a live Meta account to sync real Instagram metrics.",
  });
}
