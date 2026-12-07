import { trackedEventLog } from "./services/tracking";

App({
  globalData: {
    siteName: "会员空间",
    trackedEvents: trackedEventLog,
  },
});
