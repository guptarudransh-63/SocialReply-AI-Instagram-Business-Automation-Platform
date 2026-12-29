import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole, requireSession } from "@/lib/auth";
import { inviteMemberSchema } from "@/lib/validation";
import { getPlanAndUsage } from "@/lib/billing/usage";
import { logAudit } from "@/lib/audit";
import { safeJsonParse } from "@/lib/utils";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const [members, activityLogs, assignmentCounts] = await Promise.all([
    prisma.teamMember.findMany({
      where: { businessId: session.businessId },
      include: {
        user: { select: { id: true, name: true, email: true, lastLoginAt: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    }),
    prisma.auditLog.findMany({
      where: { businessId: session.businessId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.conversation.groupBy({
      by: ["assignedToId"],
      where: { businessId: session.businessId, assignedToId: { not: null } },
      _count: { id: true },
    }),
  ]);

  const countMap = new Map(
    assignmentCounts.map((row) => [row.assignedToId, row._count.id])
  );

  return NextResponse.json({
    members: members.map((m) => ({
      id: m.id,
      role: m.role,
      status: m.status,
      email: m.user?.email || m.invitedEmail || "",
      name: m.user?.name || "Pending Invite",
      userId: m.userId,
      lastLoginAt: m.user?.lastLoginAt ?? null,
      invitedAt: m.invitedAt,
      joinedAt: m.joinedAt,
      assignedConversations: m.userId ? countMap.get(m.userId) ?? 0 : 0,
    })),
    activity: activityLogs.map((l) => ({
      id: l.id,
      action: l.action,
      resourceType: l.resourceType,
      details: safeJsonParse<Record<string, unknown>>(l.details, {}),
      actorName: l.user?.name || "System",
      createdAt: l.createdAt,
    })),
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireRole(["OWNER", "ADMIN"]);
  if (error) return error;

  const body = await request.json();
  const parsed = inviteMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid invite" },
      { status: 400 }
    );
  }

  const { plan, counts } = await getPlanAndUsage(session.businessId);
  if (plan && counts.teamMembers >= plan.maxTeamMembers) {
    return NextResponse.json(
      {
        error: `Your ${plan.name} plan allows up to ${plan.maxTeamMembers} team seat(s). Upgrade to invite more members.`,
      },
      { status: 403 }
    );
  }

  const existingInvite = await prisma.teamMember.findFirst({
    where: {
      businessId: session.businessId,
      OR: [
        { invitedEmail: parsed.data.email },
        { user: { email: parsed.data.email } },
      ],
    },
  });
  if (existingInvite) {
    return NextResponse.json(
      { error: "This email is already a member or has a pending invite." },
      { status: 409 }
    );
  }

  const member = await prisma.teamMember.create({
    data: {
      businessId: session.businessId,
      invitedEmail: parsed.data.email,
      role: parsed.data.role,
      status: "INVITED",
      invitedAt: new Date(),
    },
  });

  await logAudit({
    businessId: session.businessId,
    userId: session.userId,
    action: "TEAM_MEMBER_INVITED",
    resourceType: "TeamMember",
    resourceId: member.id,
    details: { email: parsed.data.email, role: parsed.data.role },
  });

  return NextResponse.json({ member }, { status: 201 });
}
