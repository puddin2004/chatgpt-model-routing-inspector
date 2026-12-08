(() => {
  // 运行在扩展隔离世界：缓存只在当前标签页内存里，刷新或关闭标签页即清空。
  const cache = new Map();
  const pending = new Map();
  const requestTimeoutMs = 20000;
  const allowedLabel = /^[a-z0-9][a-z0-9._-]{0,119}$/i;
  const allowedId = /^[0-9a-f-]{36}$/i;
  const errorCode = /^(http-\d{3}|signed-out|network|bad-response)$/;
  const cleanLabel = value => typeof value === "string" && allowedLabel.test(value) ? value : null;
  const cleanPreview = value => {
    if (typeof value !== "string") return null;
    const text = Array.from(value.replace(/[\u0000-\u001f\u007f]/g, " ").trim()).slice(0, 40).join("");
    return text || null;
  };
  const currentConversation = () => /\/c\/([0-9a-f-]{36})\/?$/i.exec(location.pathname)?.[1];
  let sequence = 0;

  function merge(conversationId, items) {
    const rows = cache.get(conversationId) || new Map();
    const added = [];
    for (const item of items) {
      if (typeof item?.id !== "string" || !allowedId.test(item.id)) continue;
      const old = rows.get(item.id);
      if (!old) added.push(item.id);
      rows.set(item.id, {
        id: item.id,
        seq: old?.seq ?? sequence++,
        time: Number.isFinite(item.time) && Math.abs(item.time) <= 8640000000000 ? item.time : old?.time ?? null,
        model: cleanLabel(item.model) ?? old?.model ?? null,
        resolved: cleanLabel(item.resolved) ?? old?.resolved ?? null,
        fallback: cleanLabel(item.fallback) ?? old?.fallback ?? null,
        effort: cleanLabel(item.effort) ?? old?.effort ?? null,
        preview: cleanPreview(item.preview) ?? old?.preview ?? null
      });
    }
    cache.set(conversationId, rows);
    return added;
  }

  // 同时间或无时间时按收到顺序，新的在上。
  function snapshot(conversationId) {
    const rows = cache.get(conversationId);
    if (!rows) return [];
    return Array.from(rows.values())
      .sort((a, b) => (b.time ?? -Infinity) - (a.time ?? -Infinity) || b.seq - a.seq)
      .map(({ id, time, model, resolved, fallback, effort, preview }) =>
        ({ id, time, model, resolved, fallback, effort, preview }));
  }

  document.addEventListener("reply-model:conversation", event => {
    if (typeof event.detail !== "string") return;
    let record;
    try {
      record = JSON.parse(event.detail);
    } catch {
      return;
    }
    if (typeof record?.conversationId !== "string" || !allowedId.test(record.conversationId)) return;

    const waiter = typeof record.requestId === "string" ? pending.get(record.requestId) : null;
    if (waiter && waiter.conversationId !== record.conversationId) return;
    if (waiter && typeof record.error === "string") {
      waiter.finish({ error: errorCode.test(record.error) ? record.error : "network" });
      return;
    }
    if (!Array.isArray(record.rows)) return;
    const added = merge(record.conversationId, record.rows);
    waiter?.finish({ added });
  });

  function requestLatest(conversationId) {
    const requestId = crypto.randomUUID();
    return new Promise(resolve => {
      const timer = setTimeout(() => waiter.finish({ error: "timeout" }), requestTimeoutMs);
      const waiter = {
        conversationId,
        finish(result) {
          clearTimeout(timer);
          pending.delete(requestId);
          resolve(result);
        }
      };
      pending.set(requestId, waiter);
      document.dispatchEvent(new CustomEvent("reply-model:refresh-request", {
        detail: JSON.stringify({ requestId, conversationId })
      }));
    });
  }

  chrome.runtime.onMessage.addListener((message, sender, sendReply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type !== "get-reply-models" && message?.type !== "refresh-reply-models") return;
    // protocol 让弹窗认出旧版内容脚本：解压扩展的弹窗文件改了立即生效，内容脚本要重新加载扩展并刷新页面才更新
    const reply = value => sendReply({ protocol: 3, ...value });
    const conversationId = currentConversation();
    if (!conversationId) {
      reply({ state: "no-conversation" });
      return;
    }

    if (message.type === "get-reply-models") {
      reply({ state: cache.has(conversationId) ? "captured" : "waiting", rows: snapshot(conversationId) });
      return;
    }

    const hadRecords = cache.has(conversationId);
    void requestLatest(conversationId).then(result => {
      reply(result.error
        ? { state: hadRecords ? "captured" : "waiting", rows: snapshot(conversationId), error: result.error }
        : { state: "captured", rows: snapshot(conversationId), added: result.added, hadRecords });
    });
    return true;
  });
})();
