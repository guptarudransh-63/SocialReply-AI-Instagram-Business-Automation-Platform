/**
 * Server-only capability flags. Never returns actual API keys or secrets.
 */
export function getIntegrationStatus() {
  const metaConfigured = Boolean(
    process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim()
  );
  const openAiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const stripeConfigured = Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim()
  );
  const googleAuthConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());

  return {
    meta: {
      configured: metaConfigured,
      mode: metaConfigured ? ("LIVE" as const) : ("DEMO" as const),
      graphVersion: process.env.META_GRAPH_VERSION || "v21.0",
    },
    ai: {
      configured: openAiConfigured,
      mode: openAiConfigured ? ("LIVE" as const) : ("DEMO" as const),
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    },
    stripe: {
      configured: stripeConfigured,
      mode: stripeConfigured ? ("LIVE" as const) : ("DEMO" as const),
    },
    googleAuth: {
      configured: googleAuthConfigured,
    },
    email: {
      configured: emailConfigured,
    },
  };
}

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}
