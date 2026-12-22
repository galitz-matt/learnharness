import assert from "node:assert/strict";
import test from "node:test";
import { checkOrder, orderAnswerProblems, orderProblems, shuffledSteps, type OrderPayload } from "../src/order.ts";

const payload: OrderPayload = { format: "text", steps: ["a", "b", "c", "d", "e"].map(id => ({ id, text: `Step ${id}` })) };
const misplaced = (value: OrderPayload, answer: string[]) => checkOrder(value, answer).steps.filter(step => step.status === "misplaced").map(step => step.id);

test("one displaced step does not mark its neighbours", () => {
  assert.equal(checkOrder(payload, ["a", "b", "c", "d", "e"]).correct, true);
  assert.deepEqual(misplaced(payload, ["e", "a", "b", "c", "d"]), ["e"]);
  assert.equal(checkOrder(payload, ["e", "a", "b", "c", "d"]).inOrder, 4);
  assert.equal(checkOrder(payload, ["e", "d", "c", "b", "a"]).inOrder, 1);
});

test("the closest accepted order is used", () => {
  const value = { ...payload, alternatives: [["b", "a", "c", "d", "e"]] };
  assert.equal(checkOrder(value, ["b", "a", "c", "d", "e"]).correct, true);
  assert.deepEqual(misplaced(value, ["b", "a", "d", "e", "c"]), ["c"]);
});

test("invalid questions and answers are refused", () => {
  assert.deepEqual(orderProblems(payload), []);
  assert.equal(orderProblems({ ...payload, alternatives: [["a", "b"]] }).length, 1);
  assert.equal(orderProblems({ ...payload, steps: [...payload.steps, { id: "f", text: "Step a" }] }).length, 1);
  assert.equal(orderAnswerProblems(payload, ["a", "a", "b", "c", "d"]).length, 1);
  assert.equal(orderAnswerProblems(payload, ["a", "b", "c", "d"]).length, 1);
});

test("the starting order is stable per question and never already correct", () => {
  for (let seed = 0; seed < 300; seed++) {
    const start = shuffledSteps(payload, `q${seed}`);
    assert.deepEqual(start, shuffledSteps(payload, `q${seed}`));
    assert.deepEqual(orderAnswerProblems(payload, start), []);
    assert.equal(checkOrder(payload, start).correct, false);
  }
});
