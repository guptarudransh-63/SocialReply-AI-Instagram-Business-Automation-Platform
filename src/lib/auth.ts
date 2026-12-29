import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

export const SESSION_COOKIE = "sr_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type TeamRole = "OWNER" | "ADMIN" | "AGENT";

export interface SessionContext {
  userId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  businessId: string;
  businessName: string;
  businessSlug: string;
  onboardingCompleted: boolean;
  role: TeamRole;
}

function getSessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set to a strong random value in production.");
    }
    return new TextEncoder().encode("socialreply-dev-session-secret-change-in-production");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(payload: {
  userId: string;
  businessId: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; businessId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    if (typeof payload.userId !== "string" || typeof payload.businessId !== "string") {
      return null;
    }
    return { userId: payload.userId, businessId: payload.businessId };
  } catch {
    return null;
  }
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Resolves the verified session and enforces active workspace membership.
 * Never trusts client-supplied businessId — always derives tenant from DB membership.
 */
export async function getSession(): Promise<SessionContext | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const verified = await verifySessionToken(token);
    if (!verified) return null;

    const membership = await prisma.teamMember.findFirst({
      where: {
        userId: verified.userId,
        businessId: verified.businessId,
        status: "ACTIVE",
      },
      include: {
        user: {
          select: { id: true, email: true, name: true, avatarUrl: true },
        },
        business: {
          select: { id: true, name: true, slug: true, onboardingCompleted: true },
        },
      },
    });

    if (!membership || !membership.user) return null;

    return {
      userId: membership.user.id,
      email: membership.user.email,
      name: membership.user.name,
      avatarUrl: membership.user.avatarUrl,
      businessId: membership.business.id,
      businessName: membership.business.name,
      businessSlug: membership.business.slug,
      onboardingCompleted: membership.business.onboardingCompleted,
      role: (membership.role as TeamRole) || "AGENT",
    };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<
  { session: SessionContext; error: null } | { session: null; error: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { session, error: null };
}

export function hasRole(role: TeamRole, allowed: TeamRole[]): boolean {
  return allowed.includes(role);
}

export async function requireRole(
  allowed: TeamRole[]
): Promise<
  { session: SessionContext; error: null } | { session: null; error: NextResponse }
> {
  const result = await requireSession();
  if (result.error) return result;
  if (!hasRole(result.session.role, allowed)) {
    return {
      session: null,
      error: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      ),
    };
  }
  return result;
}
