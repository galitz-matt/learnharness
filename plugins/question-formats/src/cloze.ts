export type ClozeGap = { id: string; accepted: string[]; caseSensitive?: boolean };
export type ClozePayload = {
  format: "text" | "code";
  language?: string;
  template: string;
  gaps: ClozeGap[];
  explanation?: string;
};
export type ClozeAnswer = Record<string, string>;
export type GapStatus = "correct" | "unmatched" | "blank";
export type ClozeResult = {
  correct: number;
  total: number;
  gaps: { id: string; answer: string; status: GapStatus }[];
};
export type Segment = { kind: "text"; text: string } | { kind: "gap"; id: string };

const MARKER = /\{\{([A-Za-z0-9_-]+)\}\}/g;

export function parseTemplate(template: string): Segment[] {
  const segments: Segment[] = [];
  let end = 0;
  for (const match of template.matchAll(MARKER)) {
    if (match.index > end) segments.push({ kind: "text", text: template.slice(end, match.index) });
    segments.push({ kind: "gap", id: match[1]! });
    end = match.index + match[0].length;
  }
  if (end < template.length) segments.push({ kind: "text", text: template.slice(end) });
  return segments;
}

/** Problems the authoring agent can fix; empty means the question can be posed. */
export function clozeProblems(payload: ClozePayload): string[] {
  const problems: string[] = [];
  const markers = parseTemplate(payload.template).flatMap(segment => segment.kind === "gap" ? [segment.id] : []);
  const ids = payload.gaps.map(gap => gap.id);
  for (const id of new Set(ids)) {
    if (ids.filter(other => other === id).length > 1) problems.push(`Gap id "${id}" is defined more than once.`);
    const uses = markers.filter(marker => marker === id).length;
    if (uses !== 1) problems.push(`Gap "${id}" must appear exactly once in template as {{${id}}}; found ${uses}.`);
  }
  for (const marker of new Set(markers)) {
    if (!ids.includes(marker)) problems.push(`Template marker {{${marker}}} has no entry in gaps.`);
  }
  for (const gap of payload.gaps) {
    if (!gap.accepted.some(answer => /\S/.test(answer))) problems.push(`Gap "${gap.id}" needs a nonblank accepted answer.`);
  }
  return problems;
}

function normalize(value: string, caseSensitive: boolean): string {
  const text = value.normalize("NFC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim();
  return caseSensitive ? text : text.toLowerCase();
}

export function checkCloze(payload: ClozePayload, answer: ClozeAnswer): ClozeResult {
  const gaps = payload.gaps.map(gap => {
    const given = Object.hasOwn(answer, gap.id) ? answer[gap.id]! : "";
    const caseSensitive = gap.caseSensitive ?? payload.format === "code";
    const value = normalize(given, caseSensitive);
    const status: GapStatus = value === "" ? "blank"
      : gap.accepted.some(accepted => normalize(accepted, caseSensitive) === value) ? "correct" : "unmatched";
    return { id: gap.id, answer: given, status };
  });
  return { correct: gaps.filter(gap => gap.status === "correct").length, total: gaps.length, gaps };
}

export function readAnswer(value: unknown): ClozeAnswer {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}
