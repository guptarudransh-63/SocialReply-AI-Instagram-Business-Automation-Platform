import { prisma } from "./db";
import { logger } from "./logger";

export async function logAudit(params: {
  businessId: string;
  userId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        businessId: params.businessId,
        userId: params.userId ?? null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId ?? null,
        details: JSON.stringify(params.details ?? {}),
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    logger.warn("Failed to write audit log", {
      action: params.action,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
