import { trackedEventLog } from "./services/tracking";
import { resetExposureDedup } from "./domain/related-controller";

App({
  globalData: {
    siteName: "会员空间",
    trackedEvents: trackedEventLog,
    // 供演示 / 取证脚本切换场景前复位曝光去重表。
    resetRelatedExposureDedup: resetExposureDedup,
  },
});
