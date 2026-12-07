import { describe, expect, it } from "vitest";
import { PodcastRelatedController, type RelatedTrackedEvent } from "../miniprogram/domain/related-controller";
import { OFFLINE_TEXT, type RelatedItem } from "../miniprogram/domain/related-items";
import { RELATED_ROUTES, buildTargetUrl, routeFor } from "../miniprogram/config/routes";
import { MOCK_EPISODES } from "../miniprogram/mock/episodes";

function createHarness(items: RelatedItem[], episodeId = "ep-mixed") {
  const events: RelatedTrackedEvent[] = [];
  const navigations: string[] = [];
  const toasts: string[] = [];
  const controller = new PodcastRelatedController(
    { navigate: (url) => navigations.push(url), toast: (text) => toasts.push(text) },
    (event) => {
      events.push(event);
    },
  );
  controller.load(episodeId, items);
  return { controller, events, navigations, toasts };
}

function clickEvent(events: RelatedTrackedEvent[]): RelatedTrackedEvent {
  const found = events.find((event) => event.event === "related_item_click");
  if (!found) throw new Error("click event not found");
  return found;
}

describe("点击上报与路由跳转（AC3）", () => {
  it("活动卡点击事件包含 episode_id、item_type、item_id、source", () => {
    const harness = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    harness.controller.handleTap(0);
    const event = clickEvent(harness.events);
    expect(event).toMatchObject({
      episode_id: "ep-mixed",
      item_type: "activity",
      item_id: "act-2001",
      source: "podcast_episode",
    });
    expect(Object.keys(event)).toEqual(expect.arrayContaining(["episode_id", "item_type", "item_id", "source"]));
  });

  it("课程卡点击事件同样四个字段齐全", () => {
    const harness = createHarness(MOCK_EPISODES["ep-course"].related_items, "ep-course");
    harness.controller.handleTap(0);
    expect(clickEvent(harness.events)).toMatchObject({
      episode_id: "ep-course",
      item_type: "course",
      item_id: "crs-3001",
      source: "podcast_episode",
    });
  });

  it("公开商机卡点击事件同样四个字段齐全", () => {
    const harness = createHarness(MOCK_EPISODES["ep-opportunity"].related_items, "ep-opportunity");
    harness.controller.handleTap(0);
    expect(clickEvent(harness.events)).toMatchObject({
      episode_id: "ep-opportunity",
      item_type: "opportunity",
      item_id: "opp-4001",
      source: "podcast_episode",
    });
  });

  it("按 item_type 跳转到 config/routes.ts 配置的页面", () => {
    const cases: Array<[string, number]> = [
      ["ep-activity", 0],
      ["ep-course", 0],
      ["ep-opportunity", 0],
    ];
    for (const [episodeId, index] of cases) {
      const harness = createHarness(MOCK_EPISODES[episodeId].related_items, episodeId);
      const item = MOCK_EPISODES[episodeId].related_items[index];
      const result = harness.controller.handleTap(index);
      expect(result.kind).toBe("navigate");
      expect(harness.navigations).toEqual([buildTargetUrl(item.item_type, item.item_id)]);
      expect(harness.navigations[0].startsWith(routeFor(item.item_type))).toBe(true);
    }
  });

  it("三种类型分别映射到三个不同页面", () => {
    expect(RELATED_ROUTES.activity).toBe("/pages/activity/detail/index");
    expect(RELATED_ROUTES.course).toBe("/pages/course/detail/index");
    expect(RELATED_ROUTES.opportunity).toBe("/pages/opportunity/detail/index");
    expect(new Set(Object.values(RELATED_ROUTES)).size).toBe(3);
  });

  it("目标内容已下线时提示内容已下线且不跳转", () => {
    const harness = createHarness(MOCK_EPISODES["ep-offline"].related_items, "ep-offline");
    const result = harness.controller.handleTap(0);
    expect(result).toEqual({ kind: "offline", message: OFFLINE_TEXT });
    expect(OFFLINE_TEXT).toBe("内容已下线");
    expect(harness.toasts).toEqual(["内容已下线"]);
    expect(harness.navigations).toHaveLength(0);
    expect(clickEvent(harness.events)).toMatchObject({
      episode_id: "ep-offline",
      item_type: "activity",
      item_id: "act-2002",
      source: "podcast_episode",
    });
  });

  it("越界索引被忽略", () => {
    const harness = createHarness(MOCK_EPISODES["ep-activity"].related_items);
    expect(harness.controller.handleTap(3)).toEqual({ kind: "ignored" });
    expect(harness.controller.handleTap(-1)).toEqual({ kind: "ignored" });
    expect(harness.events).toHaveLength(0);
  });
});

