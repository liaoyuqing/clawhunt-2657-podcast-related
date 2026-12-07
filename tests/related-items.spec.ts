import { describe, expect, it } from "vitest";
import {
  MAX_RELATED_ITEMS,
  formatActivityDate,
  normalizeRelatedItems,
  toCardView,
  type ActivityRelatedItem,
  type CourseRelatedItem,
  type OpportunityRelatedItem,
} from "../miniprogram/domain/related-items";
import { MOCK_EPISODES } from "../miniprogram/mock/episodes";

const activity: ActivityRelatedItem = {
  item_id: "act-2001",
  item_type: "activity",
  title: "会员企业智能制造专场对接会",
  start_at: "2026-12-18T19:30:00+08:00",
  mode: "offline",
  signup_status_text: "报名中",
};

const course: CourseRelatedItem = {
  item_id: "crs-3001",
  item_type: "course",
  title: "AI 产品经理实战课（第 3 期）",
  lesson_count: 12,
};

const opportunity: OpportunityRelatedItem = {
  item_id: "opp-4001",
  item_type: "opportunity",
  title: "华东区域渠道合作商机",
  industry_tags: ["智能制造", "企业服务"],
};

function makeActivity(index: number): ActivityRelatedItem {
  return { ...activity, item_id: "act-" + index, title: "活动 " + index };
}

describe("related_items 归一化与卡片视图（AC1）", () => {
  it("空数组归一化为空列表，表示区块不渲染", () => {
    expect(normalizeRelatedItems([])).toEqual([]);
    expect(normalizeRelatedItems(undefined)).toEqual([]);
    expect(normalizeRelatedItems(null)).toEqual([]);
    expect(normalizeRelatedItems("not-an-array")).toEqual([]);
  });

  it("最多保留 6 条，超出的条目被截断", () => {
    const raw = Array.from({ length: 9 }, (_, i) => makeActivity(i + 1));
    const items = normalizeRelatedItems(raw);
    expect(items).toHaveLength(MAX_RELATED_ITEMS);
    expect(items.map((item) => item.item_id)).toEqual(["act-1", "act-2", "act-3", "act-4", "act-5", "act-6"]);
  });

  it("丢弃类型不符、字段缺失与重复的条目", () => {
    const items = normalizeRelatedItems([
      activity,
      { ...activity, item_id: "" },
      { item_id: "x-1", item_type: "video", title: "未知类型" },
      { item_id: "crs-bad", item_type: "course", title: "缺课时数" },
      { ...course, lesson_count: -1 },
      { item_id: "opp-bad", item_type: "opportunity", title: "缺行业标签" },
      activity,
      course,
      opportunity,
    ]);
    expect(items.map((item) => item.item_type + ":" + item.item_id)).toEqual([
      "activity:act-2001",
      "course:crs-3001",
      "opportunity:opp-4001",
    ]);
  });

  it("活动卡包含标题、日期、线上/线下与报名状态", () => {
    const card = toCardView(activity);
    expect(card).toMatchObject({
      item_type: "activity",
      item_id: "act-2001",
      title: "会员企业智能制造专场对接会",
      badgeText: "活动",
      dateText: "2026-12-18 19:30",
      modeText: "线下",
      signupText: "报名中",
    });
    expect(formatActivityDate(activity.start_at)).toBe("2026-12-18 19:30");
  });

  it("课程卡包含标题与课时数", () => {
    const card = toCardView(course);
    expect(card).toMatchObject({ item_type: "course", badgeText: "课程", lessonText: "12 课时" });
  });

  it("公开商机卡包含标题、行业标签与公开商机标识", () => {
    const card = toCardView(opportunity);
    expect(card).toMatchObject({
      item_type: "opportunity",
      badgeText: "公开商机",
      badgeTheme: "warning",
      tags: ["智能制造", "企业服务"],
    });
  });

  it("线上活动显示线上", () => {
    const card = toCardView({ ...activity, mode: "online" });
    expect(card.modeText).toBe("线上");
  });
});

describe("mock 数据覆盖三种类型与空数组（交付物）", () => {
  it("mock 节目详情覆盖 activity / course / opportunity", () => {
    const types = new Set<string>();
    for (const detail of Object.values(MOCK_EPISODES)) {
      for (const item of detail.related_items) types.add(item.item_type);
    }
    expect([...types].sort()).toEqual(["activity", "course", "opportunity"]);
  });

  it("存在 related_items 为空数组的 mock 节目", () => {
    expect(MOCK_EPISODES["ep-empty"].related_items).toEqual([]);
  });

  it("ep-mixed 的 6 条数据覆盖三种卡片", () => {
    const cards = normalizeRelatedItems(MOCK_EPISODES["ep-mixed"].related_items).map(toCardView);
    expect(cards).toHaveLength(MAX_RELATED_ITEMS);
    expect(new Set(cards.map((card) => card.item_type)).size).toBe(3);
  });
});

