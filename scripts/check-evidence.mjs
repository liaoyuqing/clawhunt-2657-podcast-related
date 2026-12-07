#!/usr/bin/env node
/** 交付物自检：截图、实测日志、测试日志、源码是否齐全。 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const checks = join(root, "docs", "checks");

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
}

function fileReady(rel, minBytes) {
  const full = join(root, rel);
  if (!existsSync(full)) return { ok: false, detail: "missing" };
  const size = statSync(full).size;
  return { ok: size >= minBytes, detail: size + " bytes" };
}

function readText(rel) {
  const full = join(root, rel);
  return existsSync(full) ? readFileSync(full, "utf8") : "";
}

const sources = [
  "miniprogram/components/podcast-related/index.wxml",
  "miniprogram/components/podcast-related/index.ts",
  "miniprogram/components/podcast-related/index.wxss",
  "miniprogram/components/podcast-related/index.json",
  "miniprogram/domain/related-items.ts",
  "miniprogram/domain/related-controller.ts",
  "miniprogram/domain/tracking-port.ts",
  "miniprogram/config/routes.ts",
  "miniprogram/services/episode-api.ts",
  "miniprogram/services/tracking.ts",
  "miniprogram/mock/episodes.ts",
  "tests/related-items.spec.ts",
  "tests/exposure.spec.ts",
  "tests/click.spec.ts",
  "tests/mock-api.spec.ts",
  "README.md",
];
for (const rel of sources) {
  const state = fileReady(rel, 1);
  check("source " + rel, state.ok, state.detail);
}

const screenshots = [
  "ac1-activity",
  "ac1-course",
  "ac1-opportunity",
  "ac1-empty",
  "ac1-mixed",
  "ac3-offline-toast",
];
for (const name of screenshots) {
  const state = fileReady(join("docs", "checks", name + ".png"), 8000);
  check("screenshot " + name + ".png", state.ok, state.detail);
}

const states = readText(join("docs", "checks", "ac-states.log"));
const stateChecks = [
  ["AC1 活动卡", "| AC1 | 活动卡 |"],
  ["AC1 课程卡", "| AC1 | 课程卡 |"],
  ["AC1 公开商机卡", "| AC1 | 公开商机卡 |"],
  ["AC1 空数组", "| AC1 | 空数组 |"],
  ["AC1 三类同屏", "| AC1 | 三种卡片同屏 |"],
  ["AC2 滚动去重", "| AC2 | 多次滚入视口 |"],
  ["AC3 四字段", "| AC3 | 活动卡点击事件 |"],
  ["AC3 已下线", "| AC3 | 已下线内容点击 |"],
];
for (const [name, needle] of stateChecks) {
  check("ac-states.log " + name, states.includes(needle), needle);
}
check("ac-states.log AC3 含 source 字段", states.includes("podcast_episode"), "podcast_episode");
const ac2Line = states.split("\n").find((line) => line.startsWith("| AC2 |")) || "";
check("AC2 曝光仅一次", ac2Line.includes("exposures=1"), ac2Line);
const ac2Calls = Number((ac2Line.match(/markVisible=(\d+)/) || [])[1]);
check("AC2 视口重复进入两次", ac2Calls >= 2, "markVisible=" + (Number.isNaN(ac2Calls) ? "?" : ac2Calls));

const capture = readText(join("docs", "checks", "capture.log"));
check("capture AC2 PASS", capture.includes("AC2 exposure-once PASS"), "AC2 exposure-once PASS");
check("capture AC3 点击 PASS", capture.includes("AC3 click-fields PASS"), "AC3 click-fields PASS");
check("capture 全部通过", capture.includes("RESULT failed=0"), "RESULT failed=0");

const testLog = readText(join("docs", "checks", "test.log"));
check("test.log 30 通过", testLog.includes("Tests  30 passed"), "Tests  30 passed");
check("test.log 4 个文件通过", testLog.includes("Test Files  4 passed"), "Test Files  4 passed");
const typeLog = readText(join("docs", "checks", "typecheck.log"));
check("typecheck.log 退出码 0", typeLog.includes("[exit code] 0"), "exit code 0");

let failed = 0;
for (const item of results) {
  if (!item.ok) failed += 1;
  process.stdout.write((item.ok ? "PASS " : "FAIL ") + item.name + "  (" + item.detail + ")\n");
}
process.stdout.write("\n" + (results.length - failed) + "/" + results.length + " checks passed\n");
if (failed > 0) process.exitCode = 1;
