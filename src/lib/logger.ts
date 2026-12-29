const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "encryptedaccesstoken",
  "secret",
  "authorization",
  "cookie",
  "apikey",
  "openai_api_key",
  "meta_app_secret",
  "stripe_secret_key",
]);

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[max-depth]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  }
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitize(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, context?: Record<string, unknown>) {
    console.log(
      JSON.stringify({
        level: "info",
        ts: new Date().toISOString(),
        message,
        ...(context ? { context: sanitize(context) } : {}),
      })
    );
  },
  warn(message: string, context?: Record<string, unknown>) {
    console.warn(
      JSON.stringify({
        level: "warn",
        ts: new Date().toISOString(),
        message,
        ...(context ? { context: sanitize(context) } : {}),
      })
    );
  },
  error(message: string, context?: Record<string, unknown>) {
    console.error(
      JSON.stringify({
        level: "error",
        ts: new Date().toISOString(),
        message,
        ...(context ? { context: sanitize(context) } : {}),
      })
    );
  },
};
