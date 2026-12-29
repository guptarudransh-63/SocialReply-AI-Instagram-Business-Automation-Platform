import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import {
  discoverInstagramBusinessAccount,
  exchangeCodeForLongLivedToken,
  REQUIRED_META_SCOPES,
} from "@/lib/meta/client";

function getStateSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET || "socialreply-dev-state-secret-change-in-prod";
  return new TextEncoder().encode(s);
}

export async function GET(request: Request) {
  const appUrl = getAppUrl();
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(`${appUrl}/instagram?error=${encodeURIComponent(oauthError)}`);
  }
  if (!code || !state) {
    return NextResponse.redirect(`${appUrl}/instagram?error=missing_oauth_params`);
  }

  try {
    const { payload } = await jwtVerify(state, getStateSecret());
    if (
      payload.purpose !== "meta_oauth" ||
      typeof payload.businessId !== "string" ||
      typeof payload.userId !== "string"
    ) {
      return NextResponse.redirect(`${appUrl}/instagram?error=invalid_state`);
    }

    const tokenData = await exchangeCodeForLongLivedToken(code);
    const discovered = await discoverInstagramBusinessAccount(tokenData.accessToken);
    if (!discovered) {
      return NextResponse.redirect(`${appUrl}/instagram?error=no_professional_ig_account`);
    }

    const expiresAt = new Date(Date.now() + tokenData.expiresInSeconds * 1000);
    const encrypted = encryptSecret(discovered.pageAccessToken || tokenData.accessToken);

    const account = await prisma.instagramAccount.upsert({
      where: { igUserId: discovered.igUserId },
      update: {
        businessId: payload.businessId,
        username: discovered.username,
        name: discovered.name,
        profilePictureUrl: discovered.profilePictureUrl,
        followersCount: discovered.followersCount,
        mediaCount: discovered.mediaCount,
        connectionMode: "LIVE",
        status: "CONNECTED",
        webhookSubscribed: false,
        permissions: JSON.stringify(REQUIRED_META_SCOPES),
        lastSyncedAt: new Date(),
        lastError: null,
      },
      create: {
        businessId: payload.businessId,
        igUserId: discovered.igUserId,
        username: discovered.username,
        name: discovered.name,
        profilePictureUrl: discovered.profilePictureUrl,
        accountType: discovered.accountType,
        followersCount: discovered.followersCount,
        mediaCount: discovered.mediaCount,
        connectionMode: "LIVE",
        status: "CONNECTED",
        webhookSubscribed: false,
        permissions: JSON.stringify(REQUIRED_META_SCOPES),
        lastSyncedAt: new Date(),
      },
    });

    await prisma.oAuthToken.upsert({
      where: { instagramAccountId: account.id },
      update: {
        encryptedAccessToken: encrypted,
        expiresAt,
        scopes: JSON.stringify(REQUIRED_META_SCOPES),
        refreshedAt: new Date(),
      },
      create: {
        instagramAccountId: account.id,
        encryptedAccessToken: encrypted,
        expiresAt,
        scopes: JSON.stringify(REQUIRED_META_SCOPES),
      },
    });

    await logAudit({
      businessId: payload.businessId,
      userId: payload.userId,
      action: "INSTAGRAM_CONNECTED",
      resourceType: "InstagramAccount",
      resourceId: account.id,
      details: { username: account.username, mode: "LIVE" },
    });

    return NextResponse.redirect(`${appUrl}/instagram?connected=true`);
  } catch (err) {
    logger.error("Meta OAuth callback error", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.redirect(`${appUrl}/instagram?error=oauth_exchange_failed`);
  }
}
