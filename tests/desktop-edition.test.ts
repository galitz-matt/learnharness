import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const { readEdition, seedPlugins } = createRequire(import.meta.url)("../electron/edition.cjs") as {
	readEdition(file?: string): Record<string, unknown>;
	seedPlugins(dataDir: string, ids?: string[]): boolean;
};
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "lh-edition-"));

test("this checkout and unreadable metadata have no edition, so official behaviour stands", () => {
	assert.deepEqual(readEdition(), {});
	assert.deepEqual(readEdition(path.join(scratch(), "missing.json")), {});
});

test("reads a packaged edition stamp", () => {
	const file = path.join(scratch(), "package.json");
	fs.writeFileSync(file, JSON.stringify({ name: "learnharness", lhEdition: { name: "Plus", updates: false } }));
	assert.deepEqual(readEdition(file), { name: "Plus", updates: false });
});

test("turns plugins on for a new data folder and never touches an existing one", () => {
	const data = path.join(scratch(), "data"), state = path.join(data, "plugins-state.json");
	assert.equal(seedPlugins(data, ["question-formats"]), true);
	assert.deepEqual(JSON.parse(fs.readFileSync(state, "utf8")), { version: 1, enabled: { "question-formats": true } });
	fs.rmSync(state);
	assert.equal(seedPlugins(data, ["question-formats"]), false);
	assert.equal(fs.existsSync(state), false);
	assert.equal(seedPlugins(path.join(scratch(), "data")), false);
});
