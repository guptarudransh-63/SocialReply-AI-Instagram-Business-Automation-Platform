import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const roleSchema = z.object({
  role: z.enum(["ADMIN", "AGENT"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const member = await prisma.teamMember.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }
  if (member.role === "OWNER") {
    return NextResponse.json({ error: "Cannot change workspace owner role." }, { status: 400 });
  }

  const body = await request.json();
  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  const updated = await prisma.teamMember.update({
    where: { id: member.id },
    data: { role: parsed.data.role },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "TEAM_ROLE_UPDATED",
    resourceType: "TeamMember",
    resourceId: member.id,
    details: { role: parsed.data.role },
  });

  return NextResponse.json({ member: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const { id } = await context.params;
  const member = await prisma.teamMember.findFirst({
    where: { id, businessId: session.businessId },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }
  if (member.role === "OWNER") {
    return NextResponse.json({ error: "Cannot remove workspace owner." }, { status: 400 });
  }

  await prisma.teamMember.delete({ where: { id: member.id } });
  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "TEAM_MEMBER_REMOVED",
    resourceType: "TeamMember",
    resourceId: id,
  });

  return NextResponse.json({ ok: true });
}
