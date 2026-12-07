export type RelatedItemType = "activity" | "course" | "opportunity";

export interface RelatedItemBase {
  item_id: string;
  item_type: RelatedItemType;
  title: string;
  offline?: boolean;
}

export interface ActivityRelatedItem extends RelatedItemBase {
  item_type: "activity";
  start_at: string;
  mode: "online" | "offline";
  signup_status_text: string;
}

export interface CourseRelatedItem extends RelatedItemBase {
  item_type: "course";
  lesson_count: number;
}

export interface OpportunityRelatedItem extends RelatedItemBase {
  item_type: "opportunity";
  industry_tags: string[];
}

export type RelatedItem = ActivityRelatedItem | CourseRelatedItem | OpportunityRelatedItem;

export interface EpisodeDetail {
  episode_id: string;
  title: string;
  published_at: string;
  related_items: RelatedItem[];
}

export const MAX_RELATED_ITEMS = 6;
export const EVENT_SOURCE = "podcast_episode";
export const OFFLINE_TEXT = "内容已下线";

export interface RelatedCardView {
  key: string;
  item_type: RelatedItemType;
  item_id: string;
  title: string;
  badgeText: string;
  badgeTheme: "primary" | "success" | "warning";
  dateText: string;
  modeText: string;
  signupText: string;
  lessonText: string;
  tags: string[];
  offline: boolean;
}

export interface ClickEventPayload {
  episode_id: string;
  item_type: RelatedItemType;
  item_id: string;
  source: string;
}

export interface ExposureEventPayload {
  episode_id: string;
  item_type: "related_block";
  item_id: string;
  source: string;
  item_ids: string[];
  item_count: number;
}

export function isRelatedItemType(value: unknown): value is RelatedItemType {
  return value === "activity" || value === "course" || value === "opportunity";
}

const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

export function formatActivityDate(startAt: string): string {
  const match = DATE_TIME_PATTERN.exec(startAt);
  if (!match) return "";
  return match[1] + "-" + match[2] + "-" + match[3] + " " + match[4] + ":" + match[5];
}

export function formatMode(mode: "online" | "offline"): string {
  return mode === "online" ? "线上" : "线下";
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizeOne(raw: unknown): RelatedItem | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (!isRelatedItemType(value.item_type)) return null;
  if (!isNonEmptyString(value.item_id) || !isNonEmptyString(value.title)) return null;
  const offline = value.offline === true;
  const base = { item_id: value.item_id.trim(), title: value.title.trim(), offline };
  if (value.item_type === "activity") {
    if (!isNonEmptyString(value.start_at)) return null;
    if (value.mode !== "online" && value.mode !== "offline") return null;
    if (!isNonEmptyString(value.signup_status_text)) return null;
    return { ...base, item_type: "activity", start_at: value.start_at, mode: value.mode, signup_status_text: value.signup_status_text };
  }
  if (value.item_type === "course") {
    if (typeof value.lesson_count !== "number" || !Number.isFinite(value.lesson_count) || value.lesson_count < 0) return null;
    return { ...base, item_type: "course", lesson_count: value.lesson_count };
  }
  if (!Array.isArray(value.industry_tags)) return null;
  return { ...base, item_type: "opportunity", industry_tags: value.industry_tags.filter(isNonEmptyString) };
}

export function normalizeRelatedItems(raw: unknown): RelatedItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: RelatedItem[] = [];
  for (const entry of raw) {
    const item = normalizeOne(entry);
    if (!item) continue;
    const key = item.item_type + ":" + item.item_id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= MAX_RELATED_ITEMS) break;
  }
  return result;
}

export function toCardView(item: RelatedItem): RelatedCardView {
  const base: RelatedCardView = {
    key: item.item_type + ":" + item.item_id,
    item_type: item.item_type,
    item_id: item.item_id,
    title: item.title,
    badgeText: "",
    badgeTheme: "primary",
    dateText: "",
    modeText: "",
    signupText: "",
    lessonText: "",
    tags: [],
    offline: item.offline === true,
  };
  if (item.item_type === "activity") {
    return {
      ...base,
      badgeText: "活动",
      badgeTheme: "primary",
      dateText: formatActivityDate(item.start_at),
      modeText: formatMode(item.mode),
      signupText: item.signup_status_text,
    };
  }
  if (item.item_type === "course") {
    return { ...base, badgeText: "课程", badgeTheme: "success", lessonText: item.lesson_count + " 课时" };
  }
  return { ...base, badgeText: "公开商机", badgeTheme: "warning", tags: item.industry_tags.slice() };
}

export function buildClickPayload(episodeId: string, item: RelatedItem): ClickEventPayload {
  return {
    episode_id: episodeId,
    item_type: item.item_type,
    item_id: item.item_id,
    source: EVENT_SOURCE,
  };
}

export function buildExposurePayload(episodeId: string, items: RelatedItem[]): ExposureEventPayload {
  return {
    episode_id: episodeId,
    item_type: "related_block",
    item_id: episodeId,
    source: EVENT_SOURCE,
    item_ids: items.map((item) => item.item_id),
    item_count: items.length,
  };
}
