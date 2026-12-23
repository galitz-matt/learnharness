/**
 * Optional edition stamp. A separately branded build (electron-builder.plus.yml)
 * adds `lhEdition` to the packaged package.json; official and development builds
 * have none and keep the defaults.
 *
 *   name            app name, and therefore its own Application Support folder
 *   updates: false  never contact the official update feed
 *   enabledPlugins  core plugins turned on when the data folder is first created
 */
const fs = require("node:fs");
const path = require("node:path");

function readEdition(file = path.join(__dirname, "..", "package.json")) {
	try {
		return JSON.parse(fs.readFileSync(file, "utf8")).lhEdition ?? {};
	} catch {
		return {};
	}
}

/** First launch only: once a data folder exists, every plugin choice is the learner's. */
function seedPlugins(dataDir, enabledPlugins) {
	if (!enabledPlugins?.length || fs.existsSync(dataDir)) return false;
	fs.mkdirSync(dataDir, { recursive: true });
	const enabled = Object.fromEntries(enabledPlugins.map((id) => [id, true]));
	fs.writeFileSync(path.join(dataDir, "plugins-state.json"), JSON.stringify({ version: 1, enabled }));
	return true;
}

module.exports = { readEdition, seedPlugins };
