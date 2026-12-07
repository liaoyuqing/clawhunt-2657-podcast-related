Page({
  data: {
    itemId: "",
    from: "",
  },

  onLoad(query: Record<string, string | undefined>) {
    this.setData({
      itemId: String(query.id || ""),
      from: String(query.from || ""),
    });
  },
});

