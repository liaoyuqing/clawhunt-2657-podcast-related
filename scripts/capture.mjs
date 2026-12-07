#!/usr/bin/env node
/**
 * 用本机微信开发者工具采集节目相关推荐区块的三类卡片与空数组截图，并记录页面状态。
 *
 * 前置：开发者工具已启动并登录；USERPROFILE 指向登录用户目录；隔离位空闲。
 * 用法：node scripts/capture.mjs        （WECHATIDE_CLIENT 指定隔离位，默认 dsh-4）
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync, appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const project = resolve(here, "..");
const checksDir = join(project, "docs", "checks");
mkdirSync(checksDir, { recursive: true });

const CLIENT = process.env.WECHATIDE_CLIENT || "dsh-4";
const DEVTOOLS = "E:\\微信web开发者工具";
const SKIP_EXE = new Set(["node.exe", "node-18.exe", "wxfilewatcher.exe", "wxfilewatcher_x64.exe", "notification_helper.exe", "wechatdevtools.exe"]);

function findElectron() {
  if (process.env.WECHATIDE_ELECTRON) return process.env.WECHATIDE_ELECTRON;
  for (const name of readdirSync(DEVTOOLS)) {
    if (!name.toLowerCase().endsWith(".exe") || SKIP_EXE.has(name.toLowerCase())) continue;
    const full = join(DEVTOOLS, name);
    if (statSync(full).size > 50_000_000) return full;
  }
  throw new Error("找不到开发者工具 Electron 可执行文件");
}

const ELECTRON = findElectron();
const SKILL_INDEX = join(DEVTOOLS, "resources", "app.asar.unpacked", "js", "common", "cli", "skill-index.js");
const BOOTSTRAP_JS =
  "const e=process.argv[1],a=process.argv.slice(2).filter(function(x){return x!=='--electron'});" +
  "if(!process.env.cwd)process.env.cwd=process.cwd();" +
  "process.argv=[process.execPath,e,'--electron'].concat(a);require(e)";
const env = {
  ...process.env,
  USERPROFILE: process.env.USERPROFILE || "C:\\Users\\Administrator",
  ELECTRON_RUN_AS_NODE: "1",
};
const PAGE = "pages/podcast/episode/index";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function run(tool, args) {
  const result = spawnSync(ELECTRON, ["-e", BOOTSTRAP_JS, SKILL_INDEX, "-c", CLIENT, tool, ...args], {
    encoding: "utf8",
    env,
    cwd: project,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 180000,
  });
  const raw = String(result.stdout || "") + String(result.stderr || "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, raw: raw.slice(0, 600) };
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { ok: false, raw: raw.slice(0, 600) };
  }
}

const log = [];
const states = [];
function record(line) {
  log.push(line);
  process.stdout.write(line + "\n");
}

function shotPath(name) {
  return join(checksDir, name + ".png");
}

async function openPage(episodeId) {
  // 先清空内存埋点日志，再 reLaunch 清空页面栈，保证每个场景从零开始计数。
  const reset = evaluate(
    "function(){var a=getApp();if(a&&a.globalData){if(a.globalData.trackedEvents){a.globalData.trackedEvents.length=0;}if(a.globalData.resetRelatedExposureDedup){a.globalData.resetRelatedExposureDedup();}}return 'cleared';}"
  );
  record("reset tracking " + JSON.stringify(reset));
  const url = "/" + PAGE + "?id=" + encodeURIComponent(episodeId);
  const rel = evaluate("function(){wx.reLaunch({url:'" + url + "'});return 'relaunched';}");
  record("reLaunch id=" + episodeId + " " + JSON.stringify(rel));
  await sleep(5200);
  const state = evaluate(STATE_FN);
  const actual = state.value ? state.value.episode : "unknown";
  record("open id=" + episodeId + " actual=" + actual + " ok=" + (actual === episodeId));
  if (actual !== episodeId) {
    const open = run("simulator_open_page", ["--project", project, "--page", PAGE, "--query", "id=" + episodeId]);
    record("open_page fallback id=" + episodeId + " ok=" + (open.ok === true));
    await sleep(5000);
  }
  return state;
}

function evaluate(js) {
  const res = run("automation_evaluate", ["--project", project, "--fn-source", js]);
  if (res.ok !== true) return { ok: false, detail: JSON.stringify(res).slice(0, 400) };
  let value = res.result;
  for (let depth = 0; depth < 4; depth += 1) {
    if (value && typeof value === "object" && value.result !== undefined) {
      value = value.result;
      continue;
    }
    break;
  }
  return { ok: true, value };
}

const STATE_FN =
  "function(){var pages=getCurrentPages();var p=pages[pages.length-1];var c=p&&p.selectComponent?p.selectComponent('#podcast-related'):null;" +
  "var app=getApp();var t=(app&&app.globalData&&app.globalData.trackedEvents)||[];" +
  "var clicks=t.filter(function(e){return e.event==='related_item_click'});" +
  "return {route:p?p.route:'',episode:p?p.data.episodeId:'',component:!!c,visible:c?c.data.visible:false," +
  "cardCount:c?c.data.cards.length:0,types:(c?c.data.cards:[]).map(function(x){return x.item_type})," +
  "exposures:t.filter(function(e){return e.event==='related_block_exposure'}).length," +
  "visCalls:c?(c.__visCalls||0):0,ctrlExposure:c&&c.controller?c.controller.exposureCount:-1," +
  "clicks:clicks.length,lastClick:clicks.length?clicks[clicks.length-1]:null};}";

const TAP_FN =
  "function(){var pages=getCurrentPages();var p=pages[pages.length-1];if(!p)return 'no-page';" +
  "var c=p.selectComponent?p.selectComponent('#podcast-related'):null;if(!c)return 'no-component';" +
  "c.onCardTap({currentTarget:{dataset:{index:0}},detail:{}});return 'called';}";

const WRAP_FN =
  "function(){var pages=getCurrentPages();var p=pages[pages.length-1];var c=p.selectComponent?p.selectComponent('#podcast-related'):null;" +
  "if(!c)return 'no-component';if(c.__visWrapped)return 'already';var orig=c.markVisible.bind(c);c.__visCalls=0;" +
  "c.markVisible=function(){c.__visCalls+=1;return orig();};c.__visWrapped=true;return 'wrapped';}";

function scrollFn(top) {
  return (
    "function(){return new Promise(function(resolve){wx.pageScrollTo({scrollTop:" + top + ",duration:0});" +
    "setTimeout(function(){wx.createSelectorQuery().selectViewport().scrollOffset().exec(function(r){resolve(r&&r[0]?r[0].scrollTop:-1);});},700);});}"
  );
}

async function screenshot(name, selector, note, waitSeconds) {
  const file = shotPath(name);
  let res = { ok: false };
  let bytes = 0;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const wait = waitSeconds === 0 ? 0 : 3 + attempt;
    const args = ["--project", project, "--path", file, "--wait", String(wait), "--optimize", "false"];
    res = run("simulator_screenshot", args);
    bytes = existsSync(file) ? statSync(file).size : 0;
    if (res.ok === true && bytes > 8000) {
      record("SHOT_OK   " + name + " bytes=" + bytes + " size=" + (res.result?.imageWidth || "?") + "x" + (res.result?.imageHeight || "?") + " attempt=" + attempt + " note=" + note);
      return { ok: true, bytes, name };
    }
    record("SHOT_RETRY " + name + " attempt=" + attempt + " bytes=" + bytes + " " + JSON.stringify(res).slice(0, 200));
    await sleep(2000);
  }
  record("SHOT_FAIL " + name + " bytes=" + bytes + " note=" + note);
  return { ok: false, bytes, name };
}

function recordState(ac, item, expected, actual, evidence) {
  states.push("| " + ac + " | " + item + " | " + expected + " | " + actual + " | " + evidence + " |");
}

async function main() {
  let failed = 0;
  const imported = run("project_import", ["--project", project]);
  record("project_import ok=" + (imported.ok === true) + " alreadyImported=" + (imported.result && imported.result.alreadyImported === true));
  const built = run("build_npm", ["--project", project]);
  record("build_npm ok=" + (built.ok === true) + " " + JSON.stringify(built.result || built).slice(0, 160));
  const device = run("simulator_set_device", ["--project", project, "--device", "iPhone 14/15 Pro Max"]);
  record("simulator_set_device ok=" + (device.ok === true) + " " + JSON.stringify(device.result || device).slice(0, 160));
  const opened = run("open_project_window", ["--project", project]);
  record("open_project_window ok=" + (opened.ok === true) + " " + JSON.stringify(opened).slice(0, 160));
  await sleep(5000);

  const scenarios = [
    { name: "ac1-activity", id: "ep-activity", selector: "#related-card-activity", ac: "AC1", item: "活动卡", expected: "visible=true 且仅渲染 activity 卡" },
    { name: "ac1-course", id: "ep-course", selector: "#related-card-course", ac: "AC1", item: "课程卡", expected: "visible=true 且仅渲染 course 卡" },
    { name: "ac1-opportunity", id: "ep-opportunity", selector: "#related-card-opportunity", ac: "AC1", item: "公开商机卡", expected: "visible=true 且仅渲染 opportunity 卡" },
    { name: "ac1-empty", id: "ep-empty", selector: ".episode", ac: "AC1", item: "空数组", expected: "visible=false 且不出现相关推荐区块" },
    { name: "ac1-mixed", id: "ep-mixed", selector: "#podcast-related", ac: "AC1", item: "三种卡片同屏", expected: "visible=true，6 条，三种类型齐全" },
  ];

  for (const scenario of scenarios) {
    await openPage(scenario.id);
    const state = evaluate(STATE_FN);
    const value = state.ok ? state.value : null;
    record("STATE " + scenario.name + " " + JSON.stringify(value));
    const shot = await screenshot(scenario.name, scenario.selector, scenario.item);
    if (!shot.ok) failed += 1;
    if (!state.ok || !value) failed += 1;
    const types = value ? value.types.join(",") : "unknown";
    const actual = value ? "visible=" + value.visible + "; cards=" + value.cardCount + "; types=" + types + "; route=" + value.route : "state_query_failed";
    recordState(scenario.ac, scenario.item, scenario.expected, actual, "docs/checks/" + scenario.name + ".png");
  }

  // 同一区块多次滚入视口：真滚出视口再滚回，曝光计数应保持 1；同时统计 markVisible 被调用次数。
  await openPage("ep-mixed");
  const wrap = evaluate(WRAP_FN);
  record("SCROLL wrap " + JSON.stringify(wrap));
  const before = evaluate(STATE_FN);
  record("SCROLL before " + JSON.stringify(before.value));
  let scrollTops = [];
  for (let round = 1; round <= 2; round += 1) {
    const down = evaluate(scrollFn(1600));
    await sleep(1400);
    const top = evaluate(scrollFn(0));
    await sleep(1600);
    scrollTops.push([down.value, top.value]);
    const current = evaluate(STATE_FN);
    record("SCROLL round" + round + " down=" + JSON.stringify(down.value) + " up=" + JSON.stringify(top.value) + " state=" + JSON.stringify(current.value));
  }
  const afterScroll = evaluate(STATE_FN);
  const exposureValue = afterScroll.value ? afterScroll.value.exposures : -1;
  const calls = afterScroll.value ? afterScroll.value.visCalls : -1;
  const ctrlExposure = afterScroll.value ? afterScroll.value.ctrlExposure : -1;
  const scrolled = scrollTops.every(([down, up]) => down === 1600 && up === 0);
  record("SCROLL scrolled=" + scrolled + " markVisibleCalls=" + calls + " controllerExposure=" + ctrlExposure);
  recordState("AC2", "多次滚入视口", "滚出视口再滚回 2 轮，曝光仅 1 次", "scrollTop=" + JSON.stringify(scrollTops) + "; markVisible=" + calls + "; exposures=" + exposureValue, "docs/checks/capture.log");
  if (exposureValue === 1 && calls >= 2 && scrolled) {
    record("AC2 exposure-once PASS exposures=" + exposureValue + " markVisible=" + calls);
  } else {
    record("AC2 exposure-once FAIL exposures=" + exposureValue + " markVisible=" + calls + " scrolled=" + scrolled);
    failed += 1;
  }

  // 点击活动卡：核对四个字段与跳转后的路由。
  // 该版本开发者工具的坐标触控不可用、元素选择器无法穿透自定义组件，
  // 因此以组件事件处理方法注入的方式驱动同一条点击链路。
  await openPage("ep-activity");
  record("TAP_MODE component-method-injection");
  const tap = evaluate(TAP_FN);
  record("tap activity " + JSON.stringify(tap));
  await sleep(2500);
  const afterTap = evaluate(STATE_FN);
  const tapped = afterTap.value;
  record("STATE after-tap " + JSON.stringify(tapped));
  const clickOk = !!(tapped && tapped.lastClick && tapped.lastClick.episode_id === "ep-activity" && tapped.lastClick.item_type === "activity" && tapped.lastClick.item_id === "act-2001" && tapped.lastClick.source === "podcast_episode");
  record("AC3 click-fields " + (clickOk ? "PASS" : "FAIL") + " route=" + (tapped ? tapped.route : "unknown"));
  recordState("AC3", "活动卡点击事件", "四字段齐全且跳转 activity 页", tapped ? "route=" + tapped.route + "; lastClick=" + JSON.stringify(tapped.lastClick) : "state_query_failed", "docs/checks/capture.log");
  if (!clickOk) failed += 1;
  if (!tapped || tapped.route !== "pages/activity/detail/index") failed += 1;

  // 已下线内容：点击后提示「内容已下线」且不跳转。
  await openPage("ep-offline");
  const offlineTap = evaluate(TAP_FN);
  record("tap offline " + JSON.stringify(offlineTap));
  const offlineShot = await screenshot("ac3-offline-toast", ".episode", "点击已下线活动卡后的内容已下线提示", 0);
  await sleep(2500);
  if (!offlineShot.ok) failed += 1;
  const offlineState = evaluate(STATE_FN);
  const offlineValue = offlineState.value;
  const offlineOk = !!(offlineValue && offlineValue.route === "pages/podcast/episode/index" && offlineValue.lastClick && offlineValue.lastClick.item_id === "act-2002");
  record("AC3 offline-route " + (offlineOk ? "PASS" : "FAIL") + " route=" + (offlineValue ? offlineValue.route : "unknown"));
  recordState("AC3", "已下线内容点击", "提示内容已下线且停留原页", offlineValue ? "route=" + offlineValue.route + "; lastClick=" + JSON.stringify(offlineValue.lastClick) : "state_query_failed", "docs/checks/ac3-offline-toast.png");
  if (!offlineOk) failed += 1;

  const header = [
    "# 节目相关推荐区块 · AC 状态实测记录",
    "",
    "| AC | 状态项 | 期望值 | 实测值 | 证据文件 |",
    "| --- | --- | --- | --- | --- |",
  ];
  record("RESULT failed=" + failed);
  const statesText = header.concat(states).join("\n") + "\n";
  const esc = project.replace(/\\/g, "\\\\");
  const scrub = (text) => text.split(project).join("<repo>").split(esc).join("<repo>");
  writeFileSync(join(checksDir, "ac-states.log"), scrub(statesText), "utf8");
  writeFileSync(join(checksDir, "capture.log"), scrub(log.join("\n") + "\n"), "utf8");
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  record("FATAL " + String(error && error.stack ? error.stack : error));
  writeFileSync(join(checksDir, "capture.log"), log.join("\n") + "\n", "utf8");
  process.exitCode = 1;
});
