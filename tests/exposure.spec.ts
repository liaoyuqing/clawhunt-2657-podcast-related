import { beforeEach, describe, expect, it } from "vitest";
import {
  PodcastRelatedController,
  exposureDedupSize,
  resetExposureDedup,
  type RelatedTrackedEvent,
} from "../miniprogram/domain/related-controller";
import type { RelatedItem } from "../miniprogram/domain/related-items";
import { MOCK_EPISODES } from "../miniprogram/mock/episodes";

interface Harness {
  controller: PodcastRelatedController;
  events: RelatedTrackedEvent[];
  navigations: string[];
  toasts: string[];
}

function createHarness(items: RelatedItem[], episodeId = "ep-mixed"): Harness {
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

describe("区块曝光（AC2）", () => {
  beforeEach(() => {
    resetExposureDedup();
  });

  it("同一区块多次滚入视口只上报 1 次曝光", () => {
    const harness = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    expect(harness.controller.snapshot().visible).toBe(true);
    expect(harness.controller.handleVisible()).toBe(true);
    expect(harness.controller.handleVisible()).toBe(false);
    expect(harness.controller.handleVisible()).toBe(false);
    expect(harness.controller.handleVisible()).toBe(false);
    const exposures = harness.events.filter((event) => event.event === "related_block_exposure");
    expect(exposures).toHaveLength(1);
  });

  it("曝光事件带 episode_id、source 与本次展示的条目集合", () => {
    const harness = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    harness.controller.handleVisible();
    const exposure = harness.events[0];
    expect(exposure).toMatchObject({
      event: "related_block_exposure",
      episode_id: "ep-mixed",
      item_type: "related_block",
      item_id: "ep-mixed",
      source: "podcast_episode",
      item_count: 6,
    });
    if (exposure.event !== "related_block_exposure") throw new Error("expected exposure event");
    expect(exposure.item_ids).toEqual(["act-2001", "crs-3001", "opp-4001", "act-2002", "crs-3002", "opp-4002"]);
  });

  it("related_items 为空时区块不渲染，也不上报曝光", () => {
    const harness = createHarness([]);
    expect(harness.controller.snapshot().visible).toBe(false);
    expect(harness.controller.handleVisible()).toBe(false);
    expect(harness.events).toHaveLength(0);
  });

  it("不同区块实例各自上报一次，互不影响", () => {
    const first = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    const second = createHarness(MOCK_EPISODES["ep-activity"].related_items, "ep-activity");
    first.controller.handleVisible();
    second.controller.handleVisible();
    second.controller.handleVisible();
    expect(first.events).toHaveLength(1);
    expect(second.events).toHaveLength(1);
  });

  it("点击卡片不会重置曝光计数", () => {
    const harness = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    harness.controller.handleVisible();
    harness.controller.handleTap(0);
    harness.controller.handleVisible();
    expect(harness.events.filter((event) => event.event === "related_block_exposure")).toHaveLength(1);
  });

  it("组件销毁重建后同一区块不重复上报", () => {
    const first = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    expect(first.controller.handleVisible()).toBe(true);

    // 模拟 detached 后 attached：控制器实例重建，去重表仍在模块级。
    const rebuilt = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    expect(rebuilt.controller.handleVisible()).toBe(false);
    expect(rebuilt.controller.exposureCount).toBe(0);
    expect(first.events.filter((event) => event.event === "related_block_exposure")).toHaveLength(1);
    expect(rebuilt.events).toHaveLength(0);
  });

  it("同页两个实例展示同一区块只上报一次", () => {
    const left = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    const right = createHarness(MOCK_EPISODES["ep-mixed"].related_items);
    expect(left.controller.handleVisible()).toBe(true);
    expect(right.controller.handleVisible()).toBe(false);
    const exposures = [...left.events, ...right.events].filter((event) => event.event === "related_block_exposure");
    expect(exposures).toHaveLength(1);
    expect(exposureDedupSize()).toBe(1);
  });
});
