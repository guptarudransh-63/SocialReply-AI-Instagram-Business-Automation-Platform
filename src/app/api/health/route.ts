import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getIntegrationStatus } from "@/lib/env";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      service: "socialreply-ai",
      database: "connected",
      integrations: getIntegrationStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, database: "error" },
      { status: 500 }
    );
  }
}
