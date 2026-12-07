Page({
  data: {
    episodeId: "ep-mixed",
    headline: "会员企业如何把一次对谈变成长期连接",
    summary: "本期邀请会员企业增长负责人，聊会员空间平台里的资源对接、课程与公开商机如何串起来。示例内容均为虚构。",
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = String(query.id || "ep-mixed");
    this.setData({ episodeId: id });
  },
});

