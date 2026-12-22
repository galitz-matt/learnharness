import assert from "node:assert/strict";
import test from "node:test";
import { checkCloze, clozeProblems, parseTemplate, type ClozePayload } from "../src/cloze.ts";

const text: ClozePayload = {
  format: "text", template: "Water boils at {{g1}} degrees, turning into {{g2}}.",
  gaps: [{ id: "g1", accepted: ["100", "one hundred"] }, { id: "g2", accepted: ["steam", "water vapour"] }],
};

test("each gap is checked separately", () => {
  assert.deepEqual(checkCloze(text, { g1: " One   Hundred ", g2: "gas" }), {
    correct: 1, total: 2,
    gaps: [{ id: "g1", answer: " One   Hundred ", status: "correct" }, { id: "g2", answer: "gas", status: "unmatched" }],
  });
  assert.deepEqual(checkCloze(text, { g1: "  " }).gaps.map(gap => gap.status), ["blank", "blank"]);
});

test("code respects case unless a gap overrides it", () => {
  const code: ClozePayload = { format: "code", template: "x = {{g1}}", gaps: [{ id: "g1", accepted: ["None"] }] };
  assert.equal(checkCloze(code, { g1: "none" }).correct, 0);
  assert.equal(checkCloze({ ...code, gaps: [{ ...code.gaps[0]!, caseSensitive: false }] }, { g1: "none" }).correct, 1);
});

test("templates that do not match their gaps are refused", () => {
  assert.deepEqual(clozeProblems(text), []);
  assert.equal(clozeProblems({ ...text, template: "Only {{g1}} and {{g9}}" }).length, 2);
  assert.equal(clozeProblems({ ...text, template: "{{g1}} {{g1}} {{g2}}" }).length, 1);
  assert.equal(clozeProblems({ ...text, gaps: [...text.gaps, text.gaps[0]!] }).length, 1);
});

test("text around gaps is preserved exactly", () => {
  assert.deepEqual(parseTemplate("  a\n{{g1}}"), [{ kind: "text", text: "  a\n" }, { kind: "gap", id: "g1" }]);
});
