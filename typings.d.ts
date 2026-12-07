/// <reference types="miniprogram-api-typings" />

interface IAppOption {
  globalData: {
    siteName: string;
    trackedEvents: import("./miniprogram/domain/related-controller").RelatedTrackedEvent[];
  };
}
