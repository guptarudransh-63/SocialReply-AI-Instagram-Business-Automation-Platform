import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { getMetaRedirectUri, REQUIRED_META_SCOPES } from "@/lib/meta/client";
import { safeJsonParse } from "@/lib/utils";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const accounts = await prisma.instagramAccount.findMany({
    where: { businessId: session.businessId },
    include: {
      oauthToken: {
        select: { expiresAt: true, refreshedAt: true, scopes: true, tokenType: true },
      },
      _count: {
        select: { conversations: true, comments: true },
      },
    },
    orderBy: { connectedAt: "desc" },
  });

  const integrations = getIntegrationStatus();

  return NextResponse.json({
    accounts: accounts.map((acc) => ({
      id: acc.id,
      igUserId: acc.igUserId,
      username: acc.username,
      name: acc.name,
      profilePictureUrl: acc.profilePictureUrl,
      accountType: acc.accountType,
      followersCount: acc.followersCount,
      mediaCount: acc.mediaCount,
      connectionMode: acc.connectionMode,
      status: acc.status,
      webhookSubscribed: acc.webhookSubscribed,
      permissions: safeJsonParse<string[]>(acc.permissions, []),
      lastSyncedAt: acc.lastSyncedAt,
      lastError: acc.lastError,
      connectedAt: acc.connectedAt,
      tokenExpiresAt: acc.oauthToken?.expiresAt ?? null,
      conversationsCount: acc._count.conversations,
      commentsCount: acc._count.comments,
    })),
    metaConfig: {
      configured: integrations.meta.configured,
      mode: integrations.meta.mode,
      graphVersion: integrations.meta.graphVersion,
      redirectUri: getMetaRedirectUri(),
      requiredScopes: REQUIRED_META_SCOPES,
    },
  });
}
