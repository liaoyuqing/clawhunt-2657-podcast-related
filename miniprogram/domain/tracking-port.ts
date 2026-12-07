import type { RelatedTrackedEvent } from "./related-controller";

/** 收听埋点回执，mock 通道与真实接口共用同一形状。 */
export interface TrackingReceipt {
  ok: boolean;
  mock: boolean;
  event_id: string;
}

/**
 * 埋点上报适配器接口。
 * 接真实接口时实现本接口，并通过 `configureTracking` 注入即可；事件不做本地持久化。
 */
export interface TrackingProvider {
  report(event: RelatedTrackedEvent): Promise<TrackingReceipt>;
}
