import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";

export async function GET() {
  const session = await getSession();
  const integrations = getIntegrationStatus();
  if (!session) {
    return NextResponse.json({ authenticated: false, integrations }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    session,
    integrations,
  });
}
