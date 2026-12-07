import type { RelatedItemType } from "../domain/related-items";

export const RELATED_ROUTES = {
  activity: "/pages/activity/detail/index",
  course: "/pages/course/detail/index",
  opportunity: "/pages/opportunity/detail/index",
} as const satisfies Record<RelatedItemType, string>;

export function routeFor(itemType: RelatedItemType): string {
  return RELATED_ROUTES[itemType];
}

export function buildTargetUrl(itemType: RelatedItemType, itemId: string): string {
  return routeFor(itemType) + "?id=" + encodeURIComponent(itemId) + "&from=podcast_episode";
}
