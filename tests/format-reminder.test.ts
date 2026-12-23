import assert from "node:assert/strict";
import { test } from "node:test";
import type { Message } from "@earendil-works/pi-ai";
import { gradedFormats, withFormatReminders } from "../src/agent/format-reminder.ts";
import { createPracticeAgent, createProberAgent, createTeacherAgent } from "../src/agent/teacher-agent.ts";

const blanks = { label: "Fill in the blanks", gradeAnswer: () => null, probe: { toolName: "fill_blanks_probe" }, teach: { toolName: "fill_blanks" } };
const formats = gradedFormats([blanks, { label: "Survey", teach: { toolName: "survey" } }]);
const answer = (toolName: string, isError = false): Message =>
	({ role: "toolResult", toolCallId: toolName, toolName, content: [{ type: "text", text: "{}" }], isError, timestamp: 1 });
/** The reminder on each result, or null. */
const reminders = (...messages: Message[]) => withFormatReminders(messages, formats).map(message => {
	const extra = (message.content as { text?: string }[])[1];
	return extra ? extra.text!.split(". ")[0] : null;
});

test("reminds from the second question in a row, counting across the assessment and the lesson", () => {
	assert.deepEqual(reminders(answer("probe"), answer("quiz"), answer("quiz")),
		[null, "The last 2 graded questions were multiple choice", "The last 3 graded questions were multiple choice"]);
	assert.deepEqual(reminders(answer("fill_blanks_probe"), answer("fill_blanks")), [null, "The last 2 graded questions were fill in the blanks"]);
});

test("a different format restarts the count; other tools, ungraded questions and rejected calls do not affect it", () => {
	assert.deepEqual(reminders(answer("quiz"), answer("fill_blanks"), answer("quiz")), [null, null, null]);
	assert.deepEqual(reminders(answer("quiz"), answer("read"), answer("survey"), answer("fill_blanks", true), answer("quiz")),
		[null, null, null, null, "The last 2 graded questions were multiple choice"]);
});

test("leaves the saved messages unchanged", () => {
	const saved = [answer("quiz"), answer("quiz")], before = structuredClone(saved);
	withFormatReminders(saved, formats);
	assert.deepEqual(saved, before);
});

test("reaches the assessment and lesson tutors in Mixed only, and never practice", async () => {
	const engine = { model: { api: "faux", provider: "faux", id: "faux-model", contextWindow: 8192 }, streamFn: () => { throw new Error("not streamed"); } } as never;
	const ctx = {} as never;
	const reminded = async (agent: ReturnType<typeof createProberAgent>) =>
		JSON.stringify(await agent.convertToLlm([answer("probe"), answer("quiz")])).includes("The last 2 graded questions were multiple choice");
	for (const [explain, expected] of [[undefined, true], [true, false], [false, false]] as const) {
		const opts = { engine, toolToggles: explain === undefined ? {} : { explain } };
		assert.equal(await reminded(createProberAgent(ctx, opts)), expected, `assessment, explain: ${explain}`);
		assert.equal(await reminded(createTeacherAgent(ctx, opts)), expected, `lesson, explain: ${explain}`);
	}
	assert.equal(await reminded(createPracticeAgent({ chatId: "c", chatStore: { getChat: () => null } } as never, { engine })), false);
});
