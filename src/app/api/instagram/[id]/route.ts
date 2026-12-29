import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const account = await prisma.instagramAccount.findFirst({
    where: { id, businessId: session.businessId },
  });

  if (!account) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  await prisma.instagramAccount.delete({ where: { id: account.id } });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "INSTAGRAM_DISCONNECTED",
    resourceType: "InstagramAccount",
    resourceId: id,
    details: { username: account.username, mode: account.connectionMode },
  });

  return NextResponse.json({ ok: true });
}
