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

export class PodcastRelatedController {
  private readonly ports: RelatedNavigationPorts;
  private readonly sink: RelatedEventSink;
  private items: RelatedItem[] = [];
  private cards: RelatedCardView[] = [];
  private episodeId = "";
  private exposureReported = false;

  constructor(ports: RelatedNavigationPorts, sink: RelatedEventSink) {
    this.ports = ports;
    this.sink = sink;
  }

  load(episodeId: string, rawRelatedItems: unknown): RelatedBlockState {
    this.episodeId = episodeId;
    this.items = normalizeRelatedItems(rawRelatedItems);
    this.cards = this.items.map(toCardView);
    this.exposureReported = false;
    return this.snapshot();
  }

  snapshot(): RelatedBlockState {
    return { visible: this.cards.length > 0, cards: this.cards.slice(), episodeId: this.episodeId };
  }

  get visible(): boolean {
    return this.cards.length > 0;
  }

  get exposureCount(): number {
    return this.exposureReported ? 1 : 0;
  }

  handleVisible(): boolean {
    if (!this.visible || this.exposureReported) return false;
    this.exposureReported = true;
    this.emit({ event: "related_block_exposure", ...buildExposurePayload(this.episodeId, this.items) });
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
