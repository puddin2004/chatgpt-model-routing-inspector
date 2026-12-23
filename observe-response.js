(() => {
  // 运行在页面 MAIN world：只把模型字段、消息 ID、时间和截短预览交给同标签页的扩展脚本。
  const eventName = "reply-model:conversation";
  const requestEvent = "reply-model:refresh-request";
  const originalFetch = window.fetch;
  const conversationPath = /^\/backend-api\/conversations?\/([0-9a-f-]{36})$/i;
  const idPattern = /^[0-9a-f-]{36}$/i;
  const forwardedHeader = /^(authorization|chatgpt-account-id|oai-[a-z0-9-]+)$/i;
  const intermediateContentTypes = new Set(["thoughts", "reasoning_recap", "model_editable_context"]);
  const previewBudget = 24; // 全角字符记 2，其余记 1：约 12 个汉字或 24 个英文字符
  const wide = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u{1F300}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u;

  // 页面自己调用 backend-api 时用的鉴权头，只留在这个闭包里，不传给扩展。
  let pageHeaders = null;

  function previewOf(message) {
    const content = message.content || {};
    let text = "";
    if (Array.isArray(content.parts)) text = content.parts.filter(part => typeof part === "string").join(" ");
    else if (typeof content.text === "string") text = content.text;
    text = text.slice(0, 600)
      .replace(/\uE200[^\uE201]*\uE201/g, " ") // 引用标记，如 \uE200cite\uE202turn0search1\uE201
      .replace(/[\uE000-\uF8FF]/g, " ")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/```[^\n]*\n?/g, " ")
      .replace(/^\s*(?:[-+*]|\d+[.)])\s+/gm, " ")
      .replace(/[*`#>|~]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) return null;

    let width = 0;
    let out = "";
    for (const char of text) {
      const size = wide.test(char) ? 2 : 1;
      if (width + size > previewBudget) return `${out.trimEnd()}…`;
      width += size;
      out += char;
    }
    return out;
  }

  function summarize(payload) {
    if (!payload || typeof payload !== "object") return null;
    const hasMapping = payload.mapping && typeof payload.mapping === "object" && !Array.isArray(payload.mapping);
    const messages = Array.isArray(payload.messages)
      ? payload.messages
      : Object.values(hasMapping ? payload.mapping : {}).map(node => node?.message);
    if (!messages.length) {
      const messageList = Object.values(payload).find(value =>
        Array.isArray(value) && value.some(message => message?.author?.role === "assistant")
      );
      if (messageList) messages.push(...messageList);
      else if (!hasMapping && !Array.isArray(payload.messages)) return null;
    }

    return messages.flatMap(message => {
      if (message?.author?.role !== "assistant" || message.channel && message.channel !== "final"
          || message.recipient && message.recipient !== "all") return [];
      if (intermediateContentTypes.has(message.content?.content_type)
          || !message.channel && message.end_turn === false) return [];
      const metadata = message.metadata || {};
      if (metadata.is_visually_hidden_from_conversation || typeof message.id !== "string") return [];
      return [{
        id: message.id,
        time: Number.isFinite(message.create_time) ? message.create_time : null,
        model: metadata.model_slug,
        resolved: metadata.resolved_model_slug,
        fallback: metadata.default_model_slug,
        effort: metadata.thinking_effort,
        preview: previewOf(message)
      }];
    });
  }

  function dispatch(detail) {
    document.dispatchEvent(new CustomEvent(eventName, { detail: JSON.stringify(detail) }));
  }

  async function inspect(response) {
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return;
    const url = new URL(response.url);
    const match = url.origin === location.origin && conversationPath.exec(url.pathname);
    if (!match) return;
    dispatch({ conversationId: match[1], rows: summarize(await response.clone().json()) });
  }

  function rememberHeaders(input, init) {
    try {
      const isRequest = input instanceof Request;
      const url = new URL(isRequest ? input.url : String(input), location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith("/backend-api/")) return;
      const headers = new Headers(init?.headers ?? (isRequest ? input.headers : undefined));
      if (!headers.has("authorization")) return;
      const kept = {};
      headers.forEach((value, key) => {
        if (forwardedHeader.test(key)) kept[key] = value;
      });
      pageHeaders = kept;
    } catch {
      // 读不到就退回 /api/auth/session
    }
  }

  async function sessionHeaders() {
    const response = await Reflect.apply(originalFetch, window, ["/api/auth/session", { credentials: "include" }]);
    if (!response.ok) throw Object.assign(new Error(), { code: `http-${response.status}` });
    const session = await response.json().catch(() => null);
    if (typeof session?.accessToken !== "string") throw Object.assign(new Error(), { code: "signed-out" });
    return { authorization: `Bearer ${session.accessToken}` };
  }

  function fetchDetail(conversationId, headers) {
    return Reflect.apply(originalFetch, window, [`/backend-api/conversation/${conversationId}`, {
      headers, credentials: "include", cache: "no-store"
    }]);
  }

  async function refresh({ requestId, conversationId }) {
    let result;
    try {
      let response = pageHeaders ? await fetchDetail(conversationId, pageHeaders) : null;
      if (!response || response.status === 401 || response.status === 403) {
        response = await fetchDetail(conversationId, await sessionHeaders());
      }
      if (!response.ok) {
        result = { error: `http-${response.status}` };
      } else {
        const payload = await response.json().catch(() => null);
        const rows = summarize(payload);
        result = rows ? { rows } : { error: "bad-response" };
      }
    } catch (error) {
      result = { error: typeof error?.code === "string" ? error.code : "network" };
    }
    dispatch({ conversationId, requestId, ...result });
  }

  document.addEventListener(requestEvent, event => {
    if (typeof event.detail !== "string") return;
    let request;
    try {
      request = JSON.parse(event.detail);
    } catch {
      return;
    }
    if (typeof request?.requestId !== "string" || typeof request.conversationId !== "string"
        || !idPattern.test(request.conversationId)) return;
    void refresh(request);
  });

  window.fetch = function (...args) {
    rememberHeaders(args[0], args[1]);
    const result = Reflect.apply(originalFetch, this, args);
    void result.then(response => inspect(response)).catch(() => {});
    return result;
  };
})();
