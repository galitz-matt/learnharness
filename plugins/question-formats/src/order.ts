export type OrderStep = { id: string; text: string };
export type OrderPayload = {
  format: "text" | "code";
  language?: string;
  steps: OrderStep[];
  alternatives?: string[][];
  explanation?: string;
};
export type OrderAnswer = string[];
export type OrderResult = {
  correct: boolean;
  inOrder: number;
  total: number;
  /** In the learner's order. */
  steps: { id: string; status: "in-order" | "misplaced" }[];
};

const acceptedOrders = (payload: OrderPayload): string[][] => [payload.steps.map(step => step.id), ...(payload.alternatives ?? [])];
const sameItems = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && a.every(id => b.includes(id));
const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

export function orderProblems(payload: OrderPayload): string[] {
  const problems: string[] = [];
  const ids = payload.steps.map(step => step.id);
  if (new Set(ids).size !== ids.length) problems.push("Step ids must be unique.");
  const texts = payload.steps.map(step => step.text.trim());
  if (new Set(texts).size !== texts.length) problems.push("Two steps have the same text, so the learner cannot tell them apart. Merge or reword them.");
  for (const [index, order] of (payload.alternatives ?? []).entries()) {
    if (!sameItems(order, ids)) problems.push(`alternatives[${index}] must list every step id exactly once.`);
  }
  return problems;
}

/** The ids in answer that already sit in the right relative order: a longest common subsequence. */
function longestInOrder(answer: string[], accepted: string[]): Set<string> {
  const ranks = answer.map(id => accepted.indexOf(id));
  const length = ranks.map(() => 1), previous = ranks.map(() => -1);
  let end = 0;
  for (let i = 0; i < ranks.length; i++) {
    for (let j = 0; j < i; j++) {
      if (ranks[j]! < ranks[i]! && length[j]! + 1 > length[i]!) { length[i] = length[j]! + 1; previous[i] = j; }
    }
    if (length[i]! > length[end]!) end = i;
  }
  const kept = new Set<string>();
  for (let i = answer.length ? end : -1; i >= 0; i = previous[i]!) kept.add(answer[i]!);
  return kept;
}

/** Marks the fewest steps that would need to move, against whichever accepted order is closest. */
export function checkOrder(payload: OrderPayload, answer: OrderAnswer): OrderResult {
  const kept = acceptedOrders(payload).map(order => longestInOrder(answer, order)).reduce((best, next) => next.size > best.size ? next : best);
  return {
    correct: kept.size === payload.steps.length,
    inOrder: kept.size,
    total: payload.steps.length,
    steps: answer.map(id => ({ id, status: kept.has(id) ? "in-order" : "misplaced" })),
  };
}

export function orderAnswerProblems(payload: OrderPayload, answer: unknown): string[] {
  return sameItems(readOrder(answer), payload.steps.map(step => step.id)) ? [] : ["The answer must contain every step exactly once."];
}

export function readOrder(value: unknown): OrderAnswer {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

/** Stable per question, so a reload or remount shows the same starting order. */
export function shuffledSteps(payload: OrderPayload, seed: string): string[] {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const accepted = acceptedOrders(payload);
  let ids = accepted[0]!;
  // Never start on an accepted order; the bound covers payloads that accept every order.
  for (let attempt = 0; attempt < 20 && accepted.some(order => sameOrder(order, ids)); attempt++) {
    ids = [...ids];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
  }
  return ids;
}
