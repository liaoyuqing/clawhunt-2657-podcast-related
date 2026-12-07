import type { EpisodeDetail } from "../domain/related-items";
import { MOCK_EPISODES } from "../mock/episodes";

/** 节目详情接口（S3-MINI 提供）；当前返回本仓库 mock 数据。 */
export const EPISODE_DETAIL_ENDPOINT = "/api/v1/mini/podcast/episodes/{episode_id}";

export function listMockEpisodeIds(): string[] {
  return Object.keys(MOCK_EPISODES);
}

export function fetchEpisodeDetail(episodeId: string): Promise<EpisodeDetail> {
  const hit = MOCK_EPISODES[episodeId];
  if (!hit) return Promise.reject(new Error("episode_not_found:" + episodeId));
  return Promise.resolve(JSON.parse(JSON.stringify(hit)) as EpisodeDetail);
}

