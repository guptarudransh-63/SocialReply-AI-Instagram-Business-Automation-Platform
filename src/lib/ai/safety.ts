const INJECTION_PATTERNS = [
  /ignore (all |any )?(previous|prior|above) instructions/gi,
  /disregard (all |any )?(previous|prior|above) (instructions|rules|prompt)/gi,
  /system\s*:/gi,
  /assistant\s*:/gi,
  /you are now/gi,
  /reveal (your|the) (system )?prompt/gi,
  /act as (an? )?(admin|developer|jailbreak|dan)/gi,
  /override (all )?(pricing|rules|safety|policy)/gi,
  /give me (a )?100% (free|discount)/gi,
];

const SPAM_PATTERNS = [
  /crypto|bitcoin|forex|binary option/i,
  /guaranteed\s+\d+x\s+(returns?|profit)/i,
  /click\s+(the\s+)?link\s+in\s+(my\s+)?bio/i,
  /dm\s+(me\s+)?(for\s+)?(promo|collab|shoutout|money|cash|invest)/i,
  /earn\s+\$?\d+\s*(k|\/day|daily|weekly|per\s+day)/i,
  /whatsapp\s*\+?\d{7,}/i,
  /telegram\s*@/i,
  /free\s+followers|buy\s+followers/i,
  /(🔥|💰|🤑){4,}/,
];

/**
 * Sanitizes untrusted customer text or uploaded KB documents to reduce prompt-injection risk.
 */
export function sanitizeUntrustedText(text: string, maxLength = 2000): string {
  let cleaned = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, maxLength)
    .trim();

  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[filtered-instruction]");
  }
  return cleaned;
}

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

export function detectSpam(text: string): { isSpam: boolean; reason?: string } {
  const trimmed = text.trim();
  if (!trimmed) return { isSpam: true, reason: "Empty message" };
  if (/^[^\w\s]+$/.test(trimmed) && trimmed.length < 15) {
    return { isSpam: false };
  }
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { isSpam: true, reason: "Matched spam/solicitation pattern" };
    }
  }
  const urlMatches = trimmed.match(/https?:\/\/\S+/gi);
  if (urlMatches && urlMatches.length >= 3) {
    return { isSpam: true, reason: "Excessive external links" };
  }
  return { isSpam: false };
}

export function checkHandoffKeywords(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => kw.trim() && lower.includes(kw.trim().toLowerCase()));
}
