// Node 模拟验证：把两个内容脚本放进共享 document 的 vm 环境，模拟 ChatGPT 页面与后端。
// 运行：node --test dev/simulate.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const observeSource = readFileSync(new URL("observe-response.js", root), "utf8");
const tabSource = readFileSync(new URL("tab-models.js", root), "utf8");
const conv = "11111111-2222-3333-4444-555555555555";
const id = n => `aaaaaaaa-0000-0000-0000-${String(n).padStart(12, "0")}`;

function assistant(n, text, time, extra = {}) {
  return {
    id: id(n), create_time: time, author: { role: "assistant" }, channel: "final", recipient: "all",
    content: { content_type: "text", parts: [text] },
    metadata: { model_slug: "gpt-5", resolved_model_slug: "gpt-5-thinking", default_model_slug: "auto", thinking_effort: "high", ...extra }
  };
}
const user = n => ({ id: id(n), author: { role: "user" }, content: { parts: ["用户的问题不应出现"] }, metadata: {} });
const payloadOf = messages => ({ mapping: Object.fromEntries(messages.map(m => [m.id, { message: m }])) });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function setup({ server }) {
  const document = new EventTarget();
  const calls = [];
  let listener;
  const location = { origin: "https://chatgpt.com", href: `https://chatgpt.com/c/${conv}`, pathname: `/c/${conv}` };
  const pageFetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    const headers = new Headers(init.headers);
    calls.push({ path: url.pathname, auth: headers.get("authorization") });
    const response = await server(url.pathname, headers);
    Object.defineProperty(response, "url", { value: url.href });
    return response;
  };
  const shared = { document, location, CustomEvent, TextDecoder, Request, Headers, URL, JSON, setTimeout, clearTimeout, crypto, console };
  const main = vm.createContext({ ...shared });
  main.window = main;
  main.fetch = pageFetch;
  vm.runInContext(observeSource, main);
  const isolated = vm.createContext({
    ...shared,
    chrome: { runtime: { id: "ext", onMessage: { addListener: fn => { listener = fn; } } } }
  });
  vm.runInContext(tabSource, isolated);
  // chrome.runtime 消息会序列化，这里用 JSON 往返模拟，也顺带消除 vm 跨 realm 的原型差异
  const ask = type => new Promise(resolve => {
    const sync = listener({ type }, { id: "ext" }, value => resolve(JSON.parse(JSON.stringify(value))));
    if (sync !== true && type === "refresh-reply-models") throw new Error("refresh must reply async");
  });
  return { page: main, ask, calls };
}

test("页面自身请求被旁读，并记住鉴权头；请求最新复用它并按 ID 合并", async () => {
  let messages = [user(1), assistant(2, "先说结论：这个问题的关键在于缓存失效", 100)];
  const env = setup({ server: path => path.startsWith("/backend-api/conversation/") ? json(payloadOf(messages)) : json({}, 404) });

  await env.page.window.fetch(`/backend-api/conversation/${conv}`, { headers: { Authorization: "Bearer page-token", "OAI-Device-Id": "dev" } });
  await new Promise(r => setTimeout(r, 10));
  let state = await env.ask("get-reply-models");
  assert.equal(state.state, "captured");
  assert.equal(state.protocol, 5);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].preview, "先说结论：这个问题的关键…");
  assert.equal(state.rows[0].time, 100, "展开详情可以使用服务端创建时间");

  messages = [...messages, assistant(3, "Here's a quick breakdown of the three options", 200, { thinking_effort: "low" })];
  state = await env.ask("refresh-reply-models");
  assert.deepEqual(state.added, [id(3)]);
  assert.equal(state.hadRecords, true);
  assert.equal(state.rows[0].id, id(3), "最新在上");
  assert.equal(state.rows[0].preview, "Here's a quick breakdown…");
  assert.equal(state.rows[0].time, 200);
  assert.equal(env.calls.at(-1).auth, "Bearer page-token");
  assert.equal(env.calls.some(c => c.path === "/api/auth/session"), false);

  state = await env.ask("refresh-reply-models");
  assert.deepEqual(state.added, [], "没有新回复时 added 为空 → 暂无新记录");
  assert.equal(state.rows.length, 2);
});

test("没有页面鉴权头时走 /api/auth/session；缓存为空时也能读到", async () => {
  const env = setup({
    server: (path, headers) => path === "/api/auth/session" ? json({ accessToken: "session-token" })
      : headers.get("authorization") === "Bearer session-token" ? json(payloadOf([assistant(2, "好的", 1)])) : json({}, 401)
  });
  assert.equal((await env.ask("get-reply-models")).state, "waiting");
  const state = await env.ask("refresh-reply-models");
  assert.equal(state.hadRecords, false);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].preview, "好的");
});

test("页面鉴权头 401 时退回 session 重试", async () => {
  const env = setup({
    server: (path, headers) => path === "/api/auth/session" ? json({ accessToken: "fresh" })
      : headers.get("authorization") === "Bearer fresh" ? json(payloadOf([assistant(2, "ok", 1)])) : json({}, 401)
  });
  await env.page.window.fetch("/backend-api/me", { headers: { authorization: "Bearer stale" } });
  const state = await env.ask("refresh-reply-models");
  assert.equal(state.error, undefined);
  assert.deepEqual(env.calls.slice(1).map(c => c.auth), ["Bearer stale", null, "Bearer fresh"]);
});

test("请求失败时保留已有列表并返回错误码", async () => {
  let fail = false;
  const env = setup({ server: () => fail ? json({}, 500) : json(payloadOf([assistant(2, "已有回复", 1)])) });
  await env.page.window.fetch(`/backend-api/conversation/${conv}`, { headers: { authorization: "Bearer t" } });
  await new Promise(r => setTimeout(r, 10));
  fail = true;
  const state = await env.ask("refresh-reply-models");
  assert.equal(state.error, "http-500");
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].preview, "已有回复");
});

test("未登录与网络错误", async () => {
  let env = setup({ server: () => json({}) });
  assert.equal((await env.ask("refresh-reply-models")).error, "signed-out");
  env = setup({ server: () => { throw new TypeError("Failed to fetch"); } });
  assert.equal((await env.ask("refresh-reply-models")).error, "network");
});

test("预览清洗：Markdown、引用标记、代码块、只含图片", async () => {
  const messages = [
    assistant(2, "## **重点**\n- 见[文档](https://x.y)", 1),
    assistant(3, "结论\uE200cite\uE202turn0search1\uE201如上", 2),
    assistant(4, "```python\nprint('hi')\n```", 3),
    { ...assistant(5, "", 4), content: { content_type: "multimodal_text", parts: [{ asset_pointer: "file" }] } },
    { ...assistant(6, "工具调用", 5), recipient: "python" },
    { ...assistant(7, "隐藏", 6), metadata: { is_visually_hidden_from_conversation: true } },
    { ...assistant(8, "思考", 7), channel: "analysis" }
  ];
  const env = setup({ server: path => path === "/api/auth/session" ? json({ accessToken: "t" }) : json(payloadOf(messages)) });
  const { rows } = await env.ask("refresh-reply-models");
  const byId = Object.fromEntries(rows.map(r => [r.id, r.preview]));
  assert.equal(byId[id(2)], "重点 见文档");
  assert.equal(byId[id(3)], "结论 如上");
  assert.equal(byId[id(4)], "print('hi')");
  assert.equal(byId[id(5)], null);
  assert.equal(rows.length, 4, "工具、隐藏、analysis 消息不计入");
  assert.ok(rows.every(r => r.resolved === "gpt-5-thinking" && r.fallback === "auto"));
});

test("只显示助手回复，过滤无频道的推理记录并保留纯图片和旧格式回复", async () => {
  const messages = [
    user(1),
    { ...assistant(2, "", 2), channel: null, end_turn: false, content: { content_type: "thoughts" } },
    { ...assistant(3, "", 3), channel: null, content: { content_type: "reasoning_recap", content: "Worked for 7s" } },
    { ...assistant(4, "处理中", 4), channel: null, end_turn: false },
    { ...assistant(5, "", 5), content: { content_type: "multimodal_text", parts: [{ asset_pointer: "file" }] } },
    { ...assistant(6, "较早格式的回复", 6), channel: null },
    { ...assistant(7, "最终回复", 7), end_turn: true },
    { ...assistant(8, "", 8), channel: null, content: { content_type: "model_editable_context" } }
  ];
  const env = setup({
    server: path => path.startsWith("/backend-api/conversations/")
      ? json({ messages })
      : json(payloadOf(messages))
  });

  await env.page.window.fetch(`/backend-api/conversations/${conv}?num_turns=10`, { headers: { authorization: "Bearer t" } });
  await new Promise(resolve => setImmediate(resolve));
  const captured = await env.ask("get-reply-models");
  const refreshed = await env.ask("refresh-reply-models");
  assert.deepEqual(captured.rows.map(row => row.id), [id(7), id(6), id(5)]);
  assert.deepEqual(refreshed.rows, captured.rows.map(row => ({ ...row, source: "detail" })));
  assert.equal(refreshed.rows.at(-1).preview, null, "纯图片回复保留为无文字预览");
});

test("隔离世界会拒绝伪造的超长预览与非法 ID", async () => {
  const env = setup({ server: () => json({}) });
  env.page.document.dispatchEvent(new env.page.CustomEvent("reply-model:conversation", {
    detail: JSON.stringify({ conversationId: conv, rows: [
      { id: "not-an-id", preview: "x" },
      { id: id(9), preview: "长".repeat(500), model: "bad model!" }
    ] })
  }));
  const { rows } = await env.ask("get-reply-models");
  assert.equal(rows.length, 1);
  assert.equal(Array.from(rows[0].preview).length, 40);
  assert.equal(rows[0].model, null);
  assert.equal(rows[0].time, null);
});

test("详情与页面分别显示自身字段，缺失值不继承，区分未返回和空值", async () => {
  const full = assistant(1, "full", 10);
  const partial = { ...full, metadata: { model_slug: "gpt-5.6-sol-wm", thinking_effort: "standard" } };
  const other = assistant(2, "cached", 11);
  let messages = [full, other];
  const env = setup({ server: () => json(payloadOf(messages)) });
  const capture = async () => {
    await env.page.fetch(`/backend-api/conversations/${conv}`, { headers: { authorization: "Bearer t" } });
    await new Promise(resolve => setImmediate(resolve));
    return (await env.ask("get-reply-models")).rows;
  };
  assert.equal((await capture())[1].source, "page");
  messages = [partial];
  const { rows } = await env.ask("refresh-reply-models");
  assert.equal(rows[0].source, "cached");
  assert.equal(rows[1].source, "detail");
  assert.deepEqual(rows[1].missing, ["resolved", "fallback"]);
  assert.equal(rows[1].resolved, null);
  assert.equal(rows[1].fallback, null);
  assert.equal(rows[1].model, "gpt-5.6-sol-wm");
  messages = [{ ...full, metadata: { resolved_model_slug: "gpt-6-2", model_slug: "gpt-6-2", default_model_slug: null } }];
  const row = (await capture())[1];
  assert.equal(row.source, "page");
  assert.deepEqual(row.missing, ["effort"]);
  assert.equal(row.effort, null);
  assert.equal(row.fallback, null);
  assert.equal(row.resolved, "gpt-6-2");
});

test("临时对话的 Thinking 回复可缺少 resolved 字段，不从会话默认值推断", async () => {
  const reply = assistant(1, "OK", 100);
  reply.metadata = { model_slug: "gpt-6-2-thinking", default_model_slug: "gpt-6-2-thinking", thinking_effort: "standard" };
  const env = setup({ server: path => path === "/api/auth/session" ? json({ accessToken: "t" })
    : json({ ...payloadOf([reply]), default_model_slug: "auto" }) });
  env.page.location.href += "?temporary-chat=true";
  const { rows: [row] } = await env.ask("refresh-reply-models");
  assert.deepEqual(row.missing, ["resolved"]);
  assert.equal(row.resolved, null);
  assert.equal(row.model, "gpt-6-2-thinking");
  assert.equal(row.fallback, row.model);
  assert.equal(row.effort, "standard");
});

test("未识别的详情格式应报错，保留已有字段来源", async () => {
  let body = payloadOf([assistant(1, "ok", 1)]);
  const env = setup({ server: path => path === "/api/auth/session" ? json({ accessToken: "t" }) : json(body) });
  const initial = await env.ask("refresh-reply-models");
  for (body of [{ unexpected: true }, { mapping: "invalid" }, { mapping: [1] }]) {
    const result = await env.ask("refresh-reply-models");
    assert.equal(result.error, "bad-response");
    assert.deepEqual(result.rows, initial.rows);
  }
});

const endpoint = "/backend-api/f/conversation";
const generation = { method: "POST", body: JSON.stringify({ model: "chosen", thinking_effort: "standard", prompt: "private" }) };
const joinKeys = { request_id: "request", turn_exchange_id: "turn" };
function events(n, stats = {}, meta = {}) {
  const message = assistant(n, "你好", 20, { ...joinKeys, model_slug: "live", resolved_model_slug: undefined, ...meta });
  message.status = "in_progress";
  return [
    { v: { conversation_id: conv, message: user(1) } },
    { v: { conversation_id: conv, message } },
    { p: "/message/content/parts/0", o: "append", v: "世界" },
    { o: "patch", v: [
      { p: "/message/status", o: "replace", v: "finished_successfully" },
      { p: "/message/end_turn", o: "replace", v: true },
      { p: "/message/metadata", o: "append", v: { is_complete: true } }
    ] },
    { type: "server_ste_metadata", conversation_id: conv, metadata: {
      ...joinKeys, message_id: id(1), model_slug: "reported", did_auto_switch_to_reasoning: false,
      is_autoswitcher_enabled: true, requested_model_experience: "thinking", secret: "private", ...stats
    } },
    { type: "message_stream_complete", conversation_id: conv }
  ];
}
function sse(packets) {
  const text = ": ping\r\n\r\ndata: bad\r\n\r\n" + packets.map(p =>
    "event: delta\r\ndata: " + JSON.stringify(p) + "\r\n\r\n").join("") + "data: [DONE]\n\n";
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream({ start(c) {
    for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
    c.close();
  } });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8" } });
}
const flush = () => new Promise(resolve => setImmediate(resolve));
async function send(env, input = endpoint, init = generation) {
  const raw = await (await env.page.fetch(input, init)).text();
  assert.ok(raw.endsWith("[DONE]\n\n"));
  await flush();
  return (await env.ask("get-reply-models")).rows;
}

test("SSE 跨分块解析并按双键关联，详情不覆盖实时证据", async () => {
  const env = setup({ server: path => path === endpoint ? sse(events(2))
    : path === "/api/auth/session" ? json({ accessToken: "t" }) : json(payloadOf([assistant(2, "detail", 20)])) });
  const records = [];
  env.page.document.addEventListener("reply-model:conversation", e => records.push(e.detail));
  const [live] = await send(env);
  assert.equal(live.source, "stream");
  assert.equal(live.preview, "你好世界");
  assert.equal(live.route.server, "reported");
  assert.equal(live.route.requested, "chosen");
  assert.equal(live.route.stream, "live");
  assert.equal(live.route.switched, false);
  assert.equal(live.route.enabled, true);
  assert.doesNotMatch(records.join(""), /private|request_id|turn_exchange_id|prompt/);
  const refreshed = await env.ask("refresh-reply-models");
  assert.equal(refreshed.rows.length, 1);
  assert.equal(refreshed.rows[0].model, "gpt-5");
  assert.deepEqual(refreshed.rows[0].route, live.route);
  const [late] = await send(env);
  assert.equal(late.source, "detail");
  assert.deepEqual(late.route, live.route);
});

test("统计字段不跨轮次、请求或缺失键关联，Request 原对象仍可读", async () => {
  for (const delta of [{ request_id: "other" }, { turn_exchange_id: "other" }, { request_id: null }]) {
    const env = setup({ server: () => sse(events(3, delta)) });
    const input = new Request("https://chatgpt.com" + endpoint, generation);
    const [live] = await send(env, input, {});
    assert.equal(live.route.requested, "chosen");
    assert.equal(live.route.server, null);
    assert.equal(live.route.switched, null);
    assert.equal(await input.text(), generation.body);
  }
});

test("过滤不完整、隐藏、非最终和跨会话事件，忽略其他路径及域名", async () => {
  const other = events(2);
  other[4].conversation_id = id(8);
  const hidden = events(2, {}, { is_visually_hidden_from_conversation: true });
  const thinking = events(2);
  thinking[1].v.message.channel = "analysis";
  for (const packets of [other, hidden, thinking, events(2).slice(0, 3)]) {
    assert.deepEqual(await send(setup({ server: () => sse(packets) })), []);
  }
  for (const path of [endpoint + "/prepare", "https://example.org" + endpoint]) {
    assert.deepEqual(await send(setup({ server: () => sse(events(2)) }), path), []);
  }
});
