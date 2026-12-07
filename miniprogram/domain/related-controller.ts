import { OFFLINE_TEXT, buildClickPayload, buildExposurePayload, normalizeRelatedItems, RelatedCardView, RelatedItem, toCardView } from "./related-items";
import { buildTargetUrl, routeFor } from "../config/routes";

export type RelatedTrackedEvent =
  | ({ event: "related_block_exposure" } & ReturnType<typeof buildExposurePayload>)
  | ({ event: "related_item_click" } & ReturnType<typeof buildClickPayload>);

export type RelatedEventSink = (event: RelatedTrackedEvent) => void | Promise<unknown>;

export interface RelatedNavigationPorts {
  navigate(url: string): void;
  toast(text: string): void;
}

export interface RelatedBlockState {
  visible: boolean;
  cards: RelatedCardView[];
  episodeId: string;
}

export type RelatedTapResult =
  | { kind: "navigate"; url: string }
  | { kind: "offline"; message: string }
  | { kind: "ignored" };

/**
 * 模块级曝光去重表：键为 `${episode_id}:${item_type}:${item_id}`。
 * 组件销毁重建、同页多实例共享同一张表，保证同一区块只上报一次。
 */
const reportedExposureKeys = new Set<string>();

export function exposureDedupKey(payload: {
  episode_id: string;
  item_type: string;
  item_id: string;
}): string {
  return payload.episode_id + ":" + payload.item_type + ":" + payload.item_id;
}

/** 仅供演示 / 取证脚本在切换场景前复位去重表，业务代码不要调用。 */
export function resetExposureDedup(): void {
  reportedExposureKeys.clear();
}

export function exposureDedupSize(): number {
  return reportedExposureKeys.size;
}

export class PodcastRelatedController {
  private readonly ports: RelatedNavigationPorts;
  private readonly sink: RelatedEventSink;
  private items: RelatedItem[] = [];
  private cards: RelatedCardView[] = [];
  private episodeId = "";
  private emittedExposure = false;

  constructor(ports: RelatedNavigationPorts, sink: RelatedEventSink) {
    this.ports = ports;
    this.sink = sink;
  }

  load(episodeId: string, rawRelatedItems: unknown): RelatedBlockState {
    this.episodeId = episodeId;
    this.items = normalizeRelatedItems(rawRelatedItems);
    this.cards = this.items.map(toCardView);
    this.emittedExposure = false;
    return this.snapshot();
  }

  snapshot(): RelatedBlockState {
    return { visible: this.cards.length > 0, cards: this.cards.slice(), episodeId: this.episodeId };
  }

  get visible(): boolean {
    return this.cards.length > 0;
  }

  get exposureCount(): number {
    return this.emittedExposure ? 1 : 0;
  }

  handleVisible(): boolean {
    if (!this.visible) return false;
    const payload = buildExposurePayload(this.episodeId, this.items);
    const key = exposureDedupKey(payload);
    if (reportedExposureKeys.has(key)) return false;
    reportedExposureKeys.add(key);
    this.emittedExposure = true;
    this.emit({ event: "related_block_exposure", ...payload });
    return true;
  }

  handleTap(index: number): RelatedTapResult {
    if (!Number.isInteger(index) || index < 0 || index >= this.items.length) return { kind: "ignored" };
    const item = this.items[index];
    this.emit({ event: "related_item_click", ...buildClickPayload(this.episodeId, item) });
    if (item.offline === true) {
      this.ports.toast(OFFLINE_TEXT);
      return { kind: "offline", message: OFFLINE_TEXT };
    }
    const url = buildTargetUrl(item.item_type, item.item_id);
    this.ports.navigate(url);
    return { kind: "navigate", url };
  }

  private emit(event: RelatedTrackedEvent): void {
    try {
      const outcome = this.sink(event);
      if (outcome && typeof (outcome as Promise<unknown>).catch === "function") {
        (outcome as Promise<unknown>).catch(() => undefined);
      }
    } catch {
      // 埋点失败不影响卡片交互。
    }
  }
}

export { routeFor };
