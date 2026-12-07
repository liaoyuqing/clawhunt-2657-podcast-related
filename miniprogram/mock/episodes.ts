import type { EpisodeDetail } from "../domain/related-items";

/**
 * 全部为虚构测试数据，仅用于组件演示、截图与单元测试。
 * 后端节目详情接口就绪后，把 fetchEpisodeDetail 的 mock 分支替换为真实请求即可。
 */
export const MOCK_EPISODES: Record<string, EpisodeDetail> = {
  "ep-mixed": {
    episode_id: "ep-mixed",
    title: "第 12 期：会员企业的第二增长曲线",
    published_at: "2026-12-01T10:00:00+08:00",
    related_items: [
      {
        item_id: "act-2001",
        item_type: "activity",
        title: "会员企业智能制造专场对接会",
        start_at: "2026-12-18T19:30:00+08:00",
        mode: "offline",
        signup_status_text: "报名中",
      },
      {
        item_id: "crs-3001",
        item_type: "course",
        title: "AI 产品经理实战课（第 3 期）",
        lesson_count: 12,
      },
      {
        item_id: "opp-4001",
        item_type: "opportunity",
        title: "华东区域渠道合作商机",
        industry_tags: ["智能制造", "企业服务"],
      },
      {
        item_id: "act-2002",
        item_type: "activity",
        title: "会员开放日：供应链协同专场",
        start_at: "2026-12-09T14:00:00+08:00",
        mode: "online",
        signup_status_text: "报名截止",
        offline: true,
      },
      {
        item_id: "crs-3002",
        item_type: "course",
        title: "企业知识库搭建入门",
        lesson_count: 6,
      },
      {
        item_id: "opp-4002",
        item_type: "opportunity",
        title: "园区数字化改造合作需求",
        industry_tags: ["产业园区"],
      },
    ],
  },
  "ep-activity": {
    episode_id: "ep-activity",
    title: "第 09 期：把线下活动做成会员的连接器",
    published_at: "2026-11-20T10:00:00+08:00",
    related_items: [
      {
        item_id: "act-2001",
        item_type: "activity",
        title: "会员企业智能制造专场对接会",
        start_at: "2026-12-18T19:30:00+08:00",
        mode: "offline",
        signup_status_text: "报名中",
      },
    ],
  },
  "ep-course": {
    episode_id: "ep-course",
    title: "第 10 期：会员企业如何做内部能力建设",
    published_at: "2026-11-25T10:00:00+08:00",
    related_items: [
      {
        item_id: "crs-3001",
        item_type: "course",
        title: "AI 产品经理实战课（第 3 期）",
        lesson_count: 12,
      },
    ],
  },
  "ep-opportunity": {
    episode_id: "ep-opportunity",
    title: "第 11 期：公开商机是怎么流转起来的",
    published_at: "2026-11-28T10:00:00+08:00",
    related_items: [
      {
        item_id: "opp-4001",
        item_type: "opportunity",
        title: "华东区域渠道合作商机",
        industry_tags: ["智能制造", "企业服务"],
      },
    ],
  },
  "ep-empty": {
    episode_id: "ep-empty",
    title: "第 13 期：节目改版说明",
    published_at: "2026-12-05T10:00:00+08:00",
    related_items: [],
  },
  "ep-offline": {
    episode_id: "ep-offline",
    title: "第 08 期：活动复盘",
    published_at: "2026-11-12T10:00:00+08:00",
    related_items: [
      {
        item_id: "act-2002",
        item_type: "activity",
        title: "会员开放日：供应链协同专场",
        start_at: "2026-12-09T14:00:00+08:00",
        mode: "online",
        signup_status_text: "报名截止",
        offline: true,
      },
    ],
  },
};

