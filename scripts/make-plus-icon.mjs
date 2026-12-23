// Build the LearnHarness Plus Mac icon: the official icon with a plus badge.
// Writes build/icon-plus.icns, which is committed; rerun only when the icon changes (macOS only).
import { Resvg } from "@resvg/resvg-js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const build = path.resolve(import.meta.dirname, "..", "build");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "lh-plus-icon-"));
const source = path.join(work, "source.iconset"), output = path.join(work, "plus.iconset");
execFileSync("iconutil", ["-c", "iconset", path.join(build, "icon.icns"), "-o", source]);
fs.mkdirSync(output);
const base = fs.readFileSync(path.join(source, "icon_512x512@2x.png")).toString("base64");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 1024">
  <image width="1024" height="1024" xlink:href="data:image/png;base64,${base}"/>
  <circle cx="786" cy="786" r="150" fill="#fff" stroke="#141414" stroke-width="28"/>
  <path d="M786 700v172M700 786h172" stroke="#141414" stroke-width="44" stroke-linecap="round"/>
</svg>`;
for (const size of [16, 32, 128, 256, 512]) for (const scale of [1, 2]) {
	const png = new Resvg(svg, { fitTo: { mode: "width", value: size * scale } }).render().asPng();
	fs.writeFileSync(path.join(output, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`), png);
}
execFileSync("iconutil", ["-c", "icns", output, "-o", path.join(build, "icon-plus.icns")]);
if (process.argv[2]) fs.copyFileSync(path.join(output, "icon_256x256.png"), process.argv[2]);
fs.rmSync(work, { recursive: true });
