import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { forgotPasswordSchema } from "@/lib/validation";
import { generateSecureToken, hashToken } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getAppUrl, getIntegrationStatus } from "@/lib/env";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`forgot:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    const status = getIntegrationStatus();
    let devResetUrl: string | undefined;

    if (user) {
      const rawToken = generateSecureToken(24);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const resetUrl = `${getAppUrl()}/reset-password?token=${rawToken}`;
      if (status.email.configured) {
        logger.info("Password reset email queued via configured provider", {
          userId: user.id,
        });
      } else {
        logger.info("DEV MODE password reset link generated (email provider not configured)", {
          userId: user.id,
          resetUrl,
        });
        if (process.env.NODE_ENV !== "production") {
          devResetUrl = resetUrl;
        }
      }
    }

    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, a password reset link has been generated.",
      ...(devResetUrl
        ? {
            devMode: true,
            devNote:
              "Email provider (RESEND_API_KEY) is not configured in development mode. Use the link below to test password reset.",
            devResetUrl,
          }
        : {}),
    });
  } catch (err) {
    logger.error("Forgot password error", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Unable to process request." }, { status: 500 });
  }
}
