import { PodcastRelatedController, RelatedTrackedEvent } from "../../domain/related-controller";
import { RelatedCardView } from "../../domain/related-items";
import { fetchEpisodeDetail } from "../../services/episode-api";
import { reportRelatedEvent } from "../../services/tracking";

interface RelatedComponentInstance {
  controller: PodcastRelatedController | null;
  observer: WechatMiniprogram.IntersectionObserver | null;
  loadedEpisodeId: string;
  loadEpisode(episodeId: string): void;
  bindObserver(): void;
  markVisible(): void;
  onCardTap(event: WechatMiniprogram.TouchEvent): void;
}

function instanceOf(component: unknown): RelatedComponentInstance {
  return component as RelatedComponentInstance;
}

function controllerOf(component: unknown): PodcastRelatedController {
  const instance = instanceOf(component);
  if (!instance.controller) {
    instance.controller = new PodcastRelatedController(
      {
        navigate(url: string) {
          wx.navigateTo({
            url,
            fail() {
              wx.showToast({ title: "页面暂不可用", icon: "none" });
            },
          });
        },
        toast(text: string) {
          wx.showToast({ title: text, icon: "none", duration: 3000 });
        },
      },
      (event: RelatedTrackedEvent) => reportRelatedEvent(event),
    );
  }
  return instance.controller;
}

Component({
  properties: {
    episodeId: { type: String, value: "" },
  },

  data: {
    visible: false,
    cards: [] as RelatedCardView[],
  },

  lifetimes: {
    attached() {
      const instance = instanceOf(this);
      instance.controller = null;
      instance.observer = null;
      instance.loadedEpisodeId = "";
      instance.loadEpisode(this.properties.episodeId);
    },
    detached() {
      const instance = instanceOf(this);
      if (instance.observer) {
        instance.observer.disconnect();
        instance.observer = null;
      }
    },
  },

  observers: {
    episodeId(value: string) {
      if (!value) return;
      instanceOf(this).loadEpisode(value);
    },
  },

  methods: {
    loadEpisode(episodeId: string) {
      const instance = instanceOf(this);
      const id = String(episodeId || "");
      if (!id || instance.loadedEpisodeId === id) return;
      instance.loadedEpisodeId = id;
      fetchEpisodeDetail(id).then(
        (detail) => {
          const state = controllerOf(this).load(detail.episode_id, detail.related_items);
          this.setData({ visible: state.visible, cards: state.cards }, () => {
            if (state.visible) instanceOf(this).bindObserver();
          });
        },
        (error: unknown) => {
          instance.loadedEpisodeId = "";
          this.setData({ visible: false, cards: [] });
          console.warn("[podcast-related] episode load failed", String(error));
        },
      );
    },

    bindObserver() {
      const instance = instanceOf(this);
      if (instance.observer) {
        instance.observer.disconnect();
        instance.observer = null;
      }
      instance.observer = wx.createIntersectionObserver(this as unknown as WechatMiniprogram.Component.TrivialInstance, {
        thresholds: [0.1],
      });
      instance.observer.relativeToViewport().observe("#podcast-related", (result) => {
        if (result.intersectionRatio > 0) instanceOf(this).markVisible();
      });
    },

    markVisible() {
      const reported = controllerOf(this).handleVisible();
      console.info("[podcast-related] viewport visible", JSON.stringify({ reported }));
    },

    onCardTap(event: WechatMiniprogram.TouchEvent) {
      const index = Number(event.currentTarget.dataset.index);
      if (!Number.isInteger(index)) return;
      const result = controllerOf(this).handleTap(index);
      console.info("[podcast-related] card tap", JSON.stringify(result));
    },
  },
});

