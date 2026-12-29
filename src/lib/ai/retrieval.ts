export interface KBDocInput {
  id: string;
  title: string;
  category: string;
  content: string;
}

export interface RetrievedChunk {
  docId: string;
  title: string;
  category: string;
  snippet: string;
  score: number;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "you", "your",
  "have", "has", "was", "were", "can", "will", "just", "about", "what", "when",
  "where", "which", "how", "does", "did", "not", "but", "all", "any", "get",
  "got", "its", "our", "out", "hey", "hi", "hello", "please", "thanks", "thank",
  "would", "could", "should", "there", "their", "been", "being", "into", "more",
  "some", "also", "very", "like", "know", "much", "many", "on", "in", "at",
  "to", "of", "by", "is", "it", "be", "as", "an", "or", "if", "so", "no",
  "do", "go", "me", "my", "we", "us", "he", "up", "am", "im", "pm", "ya",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9$%.\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/**
 * Lightweight deterministic KB retriever that ranks individual lines/paragraphs
 * against the incoming query for strict anti-hallucination grounding.
 */
export function retrieveKnowledge(
  query: string,
  docs: KBDocInput[],
  topK = 4
): RetrievedChunk[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || docs.length === 0) return [];

  const chunks: RetrievedChunk[] = [];

  for (const doc of docs) {
    const segments = doc.content
      .split(/\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 5);

    const titleTokens = new Set(tokenize(`${doc.title} ${doc.category}`));

    if (segments.length === 0) continue;

    for (const seg of segments) {
      const segTokens = tokenize(seg);
      const segSet = new Set(segTokens);
      let hits = 0;
      let partialHits = 0;

      for (const qt of queryTokens) {
        if (segSet.has(qt)) {
          hits += 2;
        } else if (
          qt.length >= 4 &&
          segTokens.some((st) => st.startsWith(qt.slice(0, 4)) || qt.startsWith(st.slice(0, 4)))
        ) {
          partialHits += 1;
        } else if (titleTokens.has(qt)) {
          partialHits += 0.6;
        }
      }

      // Bonus for intent-category alignment
      const lowerQ = query.toLowerCase();
      if (
        (doc.category === "PRICING" && /price|cost|how much|bundle|\$|discount/.test(lowerQ)) ||
        (doc.category === "POLICY" && /ship|deliver|return|refund|guarantee/.test(lowerQ)) ||
        (doc.category === "CONTACT" && /hour|open|address|location|email|contact|where/.test(lowerQ)) ||
        (doc.category === "SERVICE" && /book|consult|appointment|schedule|slot/.test(lowerQ))
      ) {
        partialHits += 1.2;
      }

      const rawScore = hits + partialHits;
      if (rawScore >= 1.5) {
        chunks.push({
          docId: doc.id,
          title: doc.title,
          category: doc.category,
          snippet: seg,
          score: rawScore,
        });
      }
    }
  }

  return chunks
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function classifyIntent(text: string): {
  intent: string;
  isLead: boolean;
  leadScore: number;
} {
  const lower = text.toLowerCase();
  if (/refund|damaged|broken|allergic|complaint|manager|human|agent|cancel/.test(lower)) {
    return { intent: "support", isLead: false, leadScore: 20 };
  }
  if (/book|appointment|consult|schedule|slot|demo|call/.test(lower)) {
    return { intent: "booking", isLead: true, leadScore: 90 };
  }
  if (/price|cost|how much|quote|bundle|discount|rate|fee|\$/.test(lower)) {
    return { intent: "price_inquiry", isLead: true, leadScore: 84 };
  }
  if (/order|shipping|ship|delivery|track|arrive|package|where is my/.test(lower)) {
    return { intent: "order_status", isLead: false, leadScore: 45 };
  }
  if (/hour|open|close|location|address|studio|store|email|contact/.test(lower)) {
    return { intent: "business_hours", isLead: false, leadScore: 40 };
  }
  if (/stock|available|serum|moisturizer|cleanser|product|size|vegan|ingredient|buy|purchase/.test(lower)) {
    return { intent: "product_inquiry", isLead: true, leadScore: 72 };
  }
  if (/interested|info|details|email|send me|want one/.test(lower)) {
    return { intent: "lead", isLead: true, leadScore: 80 };
  }
  return { intent: "general", isLead: false, leadScore: 30 };
}
