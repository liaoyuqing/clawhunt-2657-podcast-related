import { afterEach, describe, expect, it } from "vitest";
import { fetchEpisodeDetail, listMockEpisodeIds } from "../miniprogram/services/episode-api";
import { buildClickPayload } from "../miniprogram/domain/related-items";
import { MOCK_EPISODES } from "../miniprogram/mock/episodes";
import { reportRelatedEvent, resetMockTracking, trackedEventLog } from "../miniprogram/services/tracking";

afterEach(() => {
  resetMockTracking();
});

describe("节目详情 mock 接口", () => {
  it("返回 mock 节目详情与 related_items", async () => {
    const detail = await fetchEpisodeDetail("ep-mixed");
    expect(detail.episode_id).toBe("ep-mixed");
    expect(detail.related_items).toHaveLength(6);
    const types = detail.related_items.map((item) => item.item_type);
    expect(types).toContain("activity");
    expect(types).toContain("course");
    expect(types).toContain("opportunity");
  });

  it("未知节目返回错误", async () => {
    await expect(fetchEpisodeDetail("ep-missing")).rejects.toThrow("episode_not_found");
  });

  it("每次返回独立副本，调用方修改不影响 mock 源数据", async () => {
    const first = await fetchEpisodeDetail("ep-activity");
    first.related_items[0].title = "被调用方改写";
    const second = await fetchEpisodeDetail("ep-activity");
    expect(second.related_items[0].title).toBe("会员企业智能制造专场对接会");
    expect(MOCK_EPISODES["ep-activity"].related_items[0].title).toBe("会员企业智能制造专场对接会");
  });

  it("列出全部演示节目，包含三卡与空数组场景", () => {
    const ids = listMockEpisodeIds();
    expect(ids).toEqual(expect.arrayContaining(["ep-mixed", "ep-activity", "ep-course", "ep-opportunity", "ep-empty", "ep-offline"]));
  });
});

describe("收听埋点 mock 通道", () => {
  it("上报点击事件返回 mock 回执并写入内存日志", async () => {
    const event = { event: "related_item_click" as const, ...buildClickPayload("ep-activity", MOCK_EPISODES["ep-activity"].related_items[0]) };
    const receipt = await reportRelatedEvent(event);
    expect(receipt).toMatchObject({ ok: true, mock: true });
    expect(receipt.event_id).toMatch(/^mock-\d{4}$/);
    expect(trackedEventLog).toHaveLength(1);
    expect(trackedEventLog[0]).toMatchObject({ episode_id: "ep-activity", item_type: "activity", item_id: "act-2001", source: "podcast_episode" });
  });

  it("连续上报时回执编号递增", async () => {
    const event = { event: "related_item_click" as const, ...buildClickPayload("ep-activity", MOCK_EPISODES["ep-activity"].related_items[0]) };
    const first = await reportRelatedEvent(event);
    const second = await reportRelatedEvent(event);
    expect(first.event_id).toBe("mock-0001");
    expect(second.event_id).toBe("mock-0002");
  });
});

