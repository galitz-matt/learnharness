import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { PluginBackendContext } from "learnharness-plugin-api";
import { activate } from "../src/backend.ts";
import { testResultBadge } from "../src/result-view.ts";
import { runTests } from "../src/runner.ts";
import { readTestCases, readTestResult, type CodingTestResult } from "../src/test-result.ts";

const temporary = async (t: { after(fn: () => unknown): void }) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "coding-run-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
};
const node = (code: string) => ({ program: process.execPath, args: ["-"], code });

test("Run uses only the saved recipe, and cannot be pointed at another program", async t => {
  const dataDirectory = await temporary(t);
  let run!: (input: unknown) => Promise<unknown>;
  const graded: string[] = [];
  const none = () => () => {};
  const posed = (run?: unknown) => ({ pluginId: "coding-questions", input: { payload: { run } } });
  activate({
    dataDirectory, manifest: { id: "coding-questions" }, signal: new AbortController().signal,
    registerQuestionType(value: { gradeAnswer: () => void }) { t.mock.method(value, "gradeAnswer", () => { graded.push("graded"); }); return () => {}; },
    registerProblemType: none, registerInstructions: none,
    handle(_name: string, handler: typeof run) { run = handler; return () => {}; },
    learning: { getSession: (id: string) => id !== "chat" ? null : { messages: [
      { lhQuestions: { a: { questionId: "q", ...posed({ program: process.execPath, args: ["answer.txt"] }) }, b: { questionId: "old", ...posed() }, c: { questionId: "other", ...posed({ program: process.execPath, args: [] }), pluginId: "someone-else" } } },
      { details: { pluginProblem: { problemId: "p", ...posed(node("console.log('driver')")) } } },
    ] } },
  } as unknown as PluginBackendContext);

  const result = await run({ chatId: "chat", id: "q", code: "console.log(6 * 7)", program: "/bin/echo", run: { program: "/bin/echo" } }) as CodingTestResult;
  assert.equal(result.stdout, "42\n");
  assert.equal((await run({ chatId: "chat", id: "p", code: "ignored" }) as CodingTestResult).stdout, "driver\n");
  assert.deepEqual(graded, [], "running is not submitting");
  assert.deepEqual(await readdir(path.join(dataDirectory, "test-runs", "q")), []);
  for (const id of ["old", "other", "missing"]) await assert.rejects(run({ chatId: "chat", id, code: "1" }), /cannot be run/);
  await assert.rejects(run({ chatId: "elsewhere", id: "q", code: "1" }), /cannot be run/);
  await assert.rejects(run({ chatId: "chat", id: "q" }), /needs/);
});

test("the driver's results.json becomes a per-test list; bad reports fall back to plain output", async t => {
  const dataDirectory = await temporary(t);
  const report = (contents: string, exit = 1) => runTests({ dataDirectory, questionId: "q", answer: "x", tests: node(`require('node:fs').writeFileSync('results.json', ${JSON.stringify(contents)}); console.log('out'); process.exitCode = ${exit};`) });
  const good = await report(JSON.stringify([{ name: "small", passed: true }, { name: "large", passed: false, expected: 9, actual: [3] }]));
  assert.deepEqual(good.cases, [{ name: "small", passed: true }, { name: "large", passed: false, expected: "9", actual: "[3]" }]);
  assert.deepEqual(readTestResult(JSON.parse(JSON.stringify(good))), good, "survives saving");
  for (const bad of ["not json", "[]", "{}", JSON.stringify([{ name: "x" }]), JSON.stringify([null])]) {
    const result = await report(bad);
    assert.equal("cases" in result, false);
    assert.equal(result.stdout, "out\n");
  }
  assert.equal(readTestCases(Array.from({ length: 51 }, () => ({ name: "x", passed: true }))), undefined);
});

test("the badge never contradicts the exit status", () => {
  const base: CodingTestResult = { status: "passed", exitCode: 0, stdout: "", stderr: "", stdoutTruncated: false, stderrTruncated: false };
  const pass = { name: "a", passed: true }, fail = { name: "b", passed: false };
  assert.deepEqual(testResultBadge({ ...base, cases: [pass] }), { text: "1 of 1 tests passed", color: "var(--lh-success)" });
  assert.deepEqual(testResultBadge({ ...base, status: "failed", exitCode: 1, cases: [pass, fail] }), { text: "1 of 2 tests passed", color: "var(--lh-error)" });
  assert.equal(testResultBadge({ ...base, cases: [pass, fail] }).color, "var(--lh-error)");
  assert.equal(testResultBadge({ ...base, status: "failed", exitCode: 1, cases: [pass] }).text, "Tests failed");
  assert.equal(testResultBadge(base).text, "Tests passed");
});
