import type { RelatedTrackedEvent } from "../domain/related-controller";

/** 本模块收听埋点接口；真实后端就绪前由 mock 通道接收。 */
export const LISTENING_ENDPOINT = "/api/v1/mini/podcast/listening-events";

export interface TrackingReceipt {
  ok: boolean;
  mock: boolean;
  event_id: string;
}

export type TrackingTransport = (event: RelatedTrackedEvent) => Promise<TrackingReceipt>;

export const trackedEventLog: RelatedTrackedEvent[] = [];

let sequence = 0;

export function mockTransport(event: RelatedTrackedEvent): Promise<TrackingReceipt> {
  sequence += 1;
  trackedEventLog.push(event);
  const receipt: TrackingReceipt = { ok: true, mock: true, event_id: "mock-" + String(sequence).padStart(4, "0") };
  console.info("[podcast-related] track", JSON.stringify(event));
  return Promise.resolve(receipt);
}

let transport: TrackingTransport = mockTransport;

export function configureTracking(next: TrackingTransport | null): void {
  transport = next || mockTransport;
}

export function reportRelatedEvent(event: RelatedTrackedEvent): Promise<TrackingReceipt> {
  return transport(event);
}

export function resetMockTracking(): void {
  trackedEventLog.length = 0;
  sequence = 0;
}

