#!/usr/bin/env node
/** 日志脱敏：把仓库绝对路径替换为 <repo>，并确认没有主机名、回环地址等本机信息。 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dir = join(root, "docs", "checks");
const escaped = root.replace(/\\/g, "\\\\");
const slashed = root.replace(/\\/g, "/");
const header = "# 本文件为真实运行输出，仓库绝对路径已脱敏为 <repo>。";

const scrub = (text) =>
  text
    .split(root).join("<repo>")
    .split(escaped).join("<repo>")
    .split(slashed).join("<repo>");

let touched = 0;
for (const name of readdirSync(dir)) {
  if (!name.endsWith(".log")) continue;
  const file = join(dir, name);
  const before = readFileSync(file, "utf8");
  const after = scrub(before);
  if (after === before) continue;
  writeFileSync(file, after, "utf8");
  touched += 1;
}

for (const name of readdirSync(dir)) {
  if (!name.endsWith(".log")) continue;
  const file = join(dir, name);
  const text = readFileSync(file, "utf8");
  if (text.split("\n")[0] === header) continue;
  writeFileSync(file, header + "\n" + text, "utf8");
}

const suspicious = [];
for (const name of readdirSync(dir)) {
  if (!name.endsWith(".log")) continue;
  const text = readFileSync(join(dir, name), "utf8");
  for (const pattern of [/[A-Za-z]:\\/, /localhost/i, /127\.0\.0\.1/]) {
    if (pattern.test(text)) suspicious.push(name + " matches " + pattern);
  }
}
process.stdout.write("redacted " + touched + " log file(s)\n");
if (suspicious.length) {
  process.stdout.write("suspicious: " + suspicious.join(", ") + "\n");
  process.exitCode = 1;
}
