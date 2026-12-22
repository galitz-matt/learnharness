/** Try the question formats in the real app with a scripted model: no provider, key or learner data.
 * Run from the checkout after `npm run plugins:build-core`: node plugins/question-formats/tests/demo.mjs
 * PORT defaults to 3100; DEMO_START=0-4 picks the first question. Everything is written to a disposable temp directory. */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const checkout = fileURLToPath(new URL("../../../", import.meta.url));
const port = Number(process.env.PORT ?? 3100), base = `http://localhost:${port}`;
const home = fs.mkdtempSync(path.join(os.tmpdir(), "lh-formats-demo-"));
const data = path.join(home, "data"), model = "scripted-demo", chatId = "chat_formats_demo";

const cloze = [
  { question: "Complete the explanation of why binary search is fast.", payload: {
    format: "text",
    template: "Each comparison rules out {{g1}} of the remaining items. Searching n sorted items therefore takes about {{g2}} steps, but only if the list is already {{g3}}.",
    gaps: [{ id: "g1", accepted: ["half", "1/2", "50%"] }, { id: "g2", accepted: ["log n", "log2 n", "log2(n)", "log(n)"] }, { id: "g3", accepted: ["sorted", "ordered", "in order"] }],
    explanation: "**Why:** halving n repeatedly reaches 1 after about $\\log_2 n$ steps, and order is what makes discarding a half safe." } },
  { question: "Complete the binary search so it terminates and finds `target`.", payload: {
    format: "code", language: "Python",
    template: "def search(items, target):\n    lo, hi = 0, len(items) - 1\n    while {{g1}}:\n        mid = (lo + hi) // 2\n        if items[mid] == target:\n            return mid\n        if items[mid] < target:\n            lo = {{g2}}\n        else:\n            hi = {{g3}}\n    return None",
    gaps: [{ id: "g1", accepted: ["lo <= hi", "lo<=hi", "hi >= lo"] }, { id: "g2", accepted: ["mid + 1", "mid+1"] }, { id: "g3", accepted: ["mid - 1", "mid-1"] }] } },
];
const order = [
  { question: "Put one round of binary search in order.", payload: {
    format: "text",
    steps: [["s1", "Find the middle of the current range"], ["s2", "Compare the middle item with the target"], ["s3", "Choose the half that could still contain the target"], ["s4", "Shrink the range to that half"]].map(([id, text]) => ({ id, text })),
    explanation: "**Why:** you can only discard a half after comparing, and you need a middle item to compare." } },
  { question: "Rebuild the function that counts how often each word appears.", payload: {
    format: "code", language: "Python",
    steps: [["l1", "def count(words):"], ["l2", "    totals = {}"], ["l3", "    for word in words:"], ["l4", "        totals[word] = totals.get(word, 0) + 1"], ["l5", "    return totals"]].map(([id, text]) => ({ id, text })) } },
];
const coding = { question: "Write `square(x)` so it returns x multiplied by itself.", payload: {
  language: "Python", starterCode: "def square(x):\n    pass\n",
  modelSolution: "```python\ndef square(x):\n    return x * x\n```",
  run: { program: "python3", args: ["-"], code: "exec(open('answer.txt').read())\nfor x in (2, 5):\n    print(f'square({x}) =', square(x))\n" },
  tests: { program: "python3", args: ["-"], code: "import json, sys\nscope = {}\nexec(open('answer.txt').read(), scope)\ncases = []\nfor name, x, want in [('a positive number', 3, 9), ('a negative number', -2, 4), ('zero', 0, 0)]:\n    try: got = scope['square'](x)\n    except Exception as error: got = repr(error)\n    cases.append({'name': name, 'passed': got == want, 'expected': repr(want), 'actual': repr(got)})\njson.dump(cases, open('results.json', 'w'))\nsys.exit(0 if all(c['passed'] for c in cases) else 1)\n" } } };
// Alternate formats so every message shows something different.
const questions = [{ tool: "coding_question", ...coding }, { tool: "fill_blanks", ...cloze[0] }, { tool: "order_steps", ...order[0] }, { tool: "fill_blanks", ...cloze[1] }, { tool: "order_steps", ...order[1] }];
const problems = questions.map(({ tool, question, payload: { explanation, modelSolution, ...payload } }) => ({ tool: tool === "coding_question" ? "coding_problem" : `${tool}_problem`, statement: question, mode: "recall", modelSolution: modelSolution ?? explanation ?? "The model solution appears here.", payload }));
let posed = Number(process.env.DEMO_START ?? 0);
const mock = http.createServer((req, res) => {
  if (req.method === "GET") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ object: "list", data: [{ id: model, object: "model", owned_by: "demo" }] })); return; }
  let body = "";
  req.on("data", chunk => { body += chunk; });
  req.on("end", () => {
    const input = JSON.parse(body), last = input.messages.at(-1);
    const names = (input.tools ?? []).map(tool => tool.function?.name);
    const suffix = ["", "_probe", "_problem"].find(ending => names.includes(`fill_blanks${ending}`));
    // A practice attempt arrives as a user message, so conclude after the second one.
    const attempt = suffix === "_problem" && JSON.stringify(last?.content ?? "").includes("submission");
    res.writeHead(200, { "content-type": "text/event-stream" });
    const chunk = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ id: "demo", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
    chunk({ role: "assistant" });
    if (last?.role === "tool" || attempt || suffix === undefined) {
      const content = typeof last?.content === "string" ? last.content : JSON.stringify(last?.content);
      chunk({ content: suffix === undefined ? "The question format tools are not available in this turn." : `This is what the agent receives:\n\n\`\`\`\n${content}\n\`\`\`\n\n${attempt ? "Revise and submit again if you like." : "Send any message for the next question."}` });
      chunk({}, "stop");
    } else {
      const { tool, ...next } = (suffix === "_problem" ? problems : questions)[posed++ % questions.length];
      const name = suffix === "_probe" ? `${tool}_probe` : tool;
      const args = suffix === "" ? { type: "predict", nodeId: "search", ...next } : next;
      chunk({ tool_calls: [{ index: 0, id: `demo_${posed}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
      chunk({}, "tool_calls");
    }
    res.end("data: [DONE]\n\n");
  });
});
await new Promise(resolve => mock.listen(0, "127.0.0.1", resolve));

const tree = { nodes: [{ id: "search", title: "Binary search" }], edges: [], version: 1 };
const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
const assistant = (id, content, stopReason = "toolUse") => ({ id, role: "assistant", api: "openai-completions", provider: "custom", model, content, stopReason, timestamp: 2, usage });
const result = (id, toolCallId, toolName, details) => ({ id, role: "toolResult", toolCallId, toolName, content: [{ type: "text", text: "Done." }], details, isError: false, timestamp: 3 });
fs.mkdirSync(path.join(data, "chats"), { recursive: true });
fs.writeFileSync(path.join(home, "auth.json"), "{}\n");
fs.writeFileSync(path.join(data, "chats", `${chatId}.json`), JSON.stringify({
  version: 1, id: chatId, title: "Question formats demo", tree, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  settings: { model: { provider: "custom", id: model } },
  messages: [
    { id: "u1", role: "user", content: "Teach me binary search.", timestamp: 1 },
    assistant("a1", [{ type: "toolCall", id: "c1", name: "probe_done", arguments: { assessment: { strands: [{ strand: "Search", assessment: "Ready." }] } } }]),
    result("r1", "c1", "probe_done", { ok: true }),
    assistant("a2", [{ type: "toolCall", id: "c2", name: "plan_init", arguments: { mermaid: "graph TD\n  search[Binary search]" } }]),
    result("r2", "c2", "plan_init", { ok: true, tree }),
    assistant("a3", [{ type: "text", text: "This is a scripted demo. Send any message to get a question." }], "stop"),
  ],
}, null, 2));
fs.writeFileSync(path.join(data, "chats", "chat_formats_practice.json"), JSON.stringify({
  version: 1, id: "chat_formats_practice", kind: "practice", title: "Practice formats demo", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  settings: { model: { provider: "custom", id: model } },
  messages: [
    { id: "u1", role: "user", content: "Practice binary search.", timestamp: 1 },
    assistant("a1", [{ type: "text", text: "This is a scripted practice demo. Send any message to get a problem." }], "stop"),
  ],
}, null, 2));

const child = spawn(process.execPath, [path.join(checkout, "node_modules/next/dist/bin/next"), "dev", "-H", "localhost", "-p", String(port)], {
  cwd: checkout, stdio: "inherit", env: { ...process.env, LH_DATA_DIR: data, LH_AUTH_FILE: path.join(home, "auth.json"), LH_IGNORE_ENV_KEYS: "1" },
});
const stop = () => { child.kill(); mock.close(); fs.rmSync(home, { recursive: true, force: true }); process.exit(); };
process.on("SIGINT", stop); process.on("SIGTERM", stop); child.on("exit", stop);

const headers = { "content-type": "application/json", Origin: base, "Sec-Fetch-Site": "same-origin" };
const deadline = Date.now() + 90_000;
for (;;) {
  try { if ((await fetch(`${base}/api/plugins`)).ok) break; } catch { /* still starting */ }
  if (Date.now() > deadline) { console.error("App did not start in 90 seconds."); stop(); }
  await new Promise(resolve => setTimeout(resolve, 500));
}
const enable = id => fetch(`${base}/api/plugins/${id}`, { method: "PUT", headers, body: JSON.stringify({ enabled: true }) });
const enabled = await enable("question-formats"), coded = await enable("coding-questions");
const etag = (await fetch(`${base}/api/custom-provider`)).headers.get("etag");
const provider = await fetch(`${base}/api/custom-provider`, { method: "POST", headers: { ...headers, "If-Match": etag }, body: JSON.stringify({ baseUrl: `http://127.0.0.1:${mock.address().port}/v1`, authMode: "keyless" }) });
for (const [name, response] of [["question formats", enabled], ["coding questions", coded], ["provider", provider]]) if (!response.ok) console.error(`Could not set up ${name}: ${response.status} ${await response.text()}`);
console.log(`\nLesson demo:   ${base}/chat/${chatId}\nPractice demo: ${base}/chat/chat_formats_practice\n`);
