import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { supportTicketSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const session = await getSession();
  const body = await request.json();
  const parsed = supportTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please complete all fields." },
      { status: 400 }
    );
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      businessId: session?.businessId ?? null,
      userId: session?.userId ?? null,
      subject: parsed.data.subject,
      category: parsed.data.category,
      message: parsed.data.message,
      status: "OPEN",
    },
  });

  return NextResponse.json(
    {
      ticket: { id: ticket.id, status: ticket.status },
      message: "Support request saved. Our team will respond via email.",
    },
    { status: 201 }
  );
}
