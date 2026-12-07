import type { RelatedTrackedEvent } from "../domain/related-controller";
import type { TrackingProvider, TrackingReceipt } from "../domain/tracking-port";

export type { TrackingProvider, TrackingReceipt } from "../domain/tracking-port";

/** 本模块收听埋点接口；真实后端就绪前由 mock 通道接收。 */
export const LISTENING_ENDPOINT = "/api/v1/mini/podcast/listening-events";

export type TrackingTransport = (event: RelatedTrackedEvent) => Promise<TrackingReceipt>;

export const trackedEventLog: RelatedTrackedEvent[] = [];

let sequence = 0;

/** 内存 mock 通道：回执编号自增，事件写入 trackedEventLog 供演示与单测断言。 */
export const mockTrackingProvider: TrackingProvider = {
  report(event: RelatedTrackedEvent): Promise<TrackingReceipt> {
    sequence += 1;
    trackedEventLog.push(event);
    const receipt: TrackingReceipt = { ok: true, mock: true, event_id: "mock-" + String(sequence).padStart(4, "0") };
    console.info("[podcast-related] track", JSON.stringify(event));
    return Promise.resolve(receipt);
  },
};

export function mockTransport(event: RelatedTrackedEvent): Promise<TrackingReceipt> {
  return mockTrackingProvider.report(event);
}

let provider: TrackingProvider = mockTrackingProvider;

/** 注入真实上报实现；传 null 恢复内存 mock。 */
export function configureTracking(next: TrackingProvider | null): void {
  provider = next || mockTrackingProvider;
}

export function reportRelatedEvent(event: RelatedTrackedEvent): Promise<TrackingReceipt> {
  return Promise.resolve(provider.report(event));
}

export function resetMockTracking(): void {
  trackedEventLog.length = 0;
  sequence = 0;
}
