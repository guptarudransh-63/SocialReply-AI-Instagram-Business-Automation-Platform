import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { generateAIReply } from "@/lib/ai/engine";
import { checkRateLimit } from "@/lib/rate-limit";

const testSchema = z.object({
  channel: z.enum(["COMMENT", "DM"]).default("DM"),
  message: z.string().trim().min(1, "Enter a sample message").max(1000),
  style: z
    .enum(["friendly", "professional", "funny", "promotional", "short_direct"])
    .optional(),
  instructions: z.string().max(600).optional(),
  authorUsername: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  const limit = checkRateLimit(`ai-test:${session.businessId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached. Wait a moment before running more tests." },
      { status: 429 }
    );
  }

  const body = await request.json();
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const result = await generateAIReply({
    businessId: session.businessId,
    channel: parsed.data.channel,
    customerMessage: parsed.data.message,
    authorUsername: parsed.data.authorUsername || "sample_buyer",
    overrideStyle: parsed.data.style,
    overrideInstructions: parsed.data.instructions,
    dryRun: true,
  });

  return NextResponse.json({ result });
}
