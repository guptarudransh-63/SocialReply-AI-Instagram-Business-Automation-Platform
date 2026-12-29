import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { requireRole } from "@/lib/auth";
import { buildMetaOAuthUrl, isLiveMetaAvailable } from "@/lib/meta/client";
import { getAppUrl } from "@/lib/env";

function getStateSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET || "socialreply-dev-state-secret-change-in-prod";
  return new TextEncoder().encode(s);
}

export async function GET() {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  if (!isLiveMetaAvailable()) {
    return NextResponse.redirect(
      `${getAppUrl()}/instagram?error=meta_not_configured`
    );
  }

  const state = await new SignJWT({
    businessId: session.businessId,
    userId: session.userId,
    purpose: "meta_oauth",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getStateSecret());

  const url = buildMetaOAuthUrl(state);
  return NextResponse.redirect(url);
}
