import type { FAQItem } from '../types';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'have', 'has', 'had', 'can', 'could', 'would', 'should', 'will',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'about', 'by', 'from',
  'me', 'my', 'your', 'you', 'we', 'our', 'it', 'this', 'that', 'and', 'or',
  'what', 'when', 'where', 'who', 'how', 'why', 'please', 'tell', 'hi', 'hello',
]);

const SYNONYMS: Record<string, string[]> = {
  hours: ['hour', 'time', 'timing', 'timings', 'open', 'opening', 'close', 'closing', 'schedule'],
  price: ['pricing', 'cost', 'costing', 'fee', 'fees', 'charge', 'charges', 'plan', 'plans', 'rate', 'rates', 'pay', 'free'],
  book: ['booking', 'appointment', 'reserve', 'reservation', 'slot', 'slots', 'schedule', 'visit'],
  park: ['parking', 'valet', 'car', 'bike', 'wheeler', 'vehicle'],
  wifi: ['wi-fi', 'internet', 'laptop', 'work', 'outlet', 'outlets', 'power', 'charging'],
  milk: ['oat', 'almond', 'vegan', 'dairy', 'lactose', 'plant', 'oatly'],
  safe: ['security', 'secure', 'encrypt', 'encrypted', 'encryption', 'aes', 'privacy', 'data', 'token'],
  location: ['address', 'where', 'map', 'directions', 'reach', 'near', 'street', 'road'],
  phone: ['call', 'contact', 'number', 'reach', 'whatsapp', 'email'],
  delivery: ['deliver', 'order', 'takeaway', 'pickup', 'swiggy', 'zomato', 'ship'],
};

function normalizeToken(raw: string): string {
  const token = raw.toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!token) return '';
  if (token.length > 4 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

function tokenize(text: string): Map<string, number> {
  const vec = new Map<string, number>();
  const words = text.toLowerCase().split(/[\s/?!,.:;()&]+/);

  for (const raw of words) {
    const clean = raw.replace(/[^a-z0-9-]/g, '');
    if (!clean || STOP_WORDS.has(clean)) continue;
    vec.set(clean, (vec.get(clean) ?? 0) + 1);

    const stem = normalizeToken(clean);
    if (stem && stem !== clean && !STOP_WORDS.has(stem)) {
      vec.set(stem, (vec.get(stem) ?? 0) + 0.7);
    }

    for (const [canonical, group] of Object.entries(SYNONYMS)) {
      if (clean === canonical || group.includes(clean)) {
        vec.set(`syn:${canonical}`, (vec.get(`syn:${canonical}`) ?? 0) + 0.9);
      }
    }
  }

  return vec;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [key, val] of a.entries()) {
    normA += val * val;
    const other = b.get(key);
    if (other !== undefined) {
      dot += val * other;
    }
  }
  for (const val of b.values()) {
    normB += val * val;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface MatchResult {
  faq: FAQItem | null;
  score: number;
  matched: boolean;
  elapsedMs: number;
}

export function matchFaqByCosine(
  query: string,
  faqs: FAQItem[],
  threshold = 0.22
): MatchResult {
  const start = performance.now();
  const qVec = tokenize(query);

  let bestFaq: FAQItem | null = null;
  let bestScore = 0;

  for (const faq of faqs) {
    const qOnly = tokenize(faq.question);
    const full = tokenize(`${faq.question} ${faq.answer}`);
    const score = Math.max(
      cosineSimilarity(qVec, qOnly) * 1.15,
      cosineSimilarity(qVec, full)
    );
    if (score > bestScore) {
      bestScore = Math.min(1, score);
      bestFaq = faq;
    }
  }

  const elapsedMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));
  const matched = bestFaq !== null && bestScore >= threshold;

  return {
    faq: matched ? bestFaq : null,
    score: Number(bestScore.toFixed(2)),
    matched,
    elapsedMs,
  };
}
