// 弹窗预览服务器：用真实的 popup.html / popup.css / popup.js，只注入一个模拟 chrome API。
// 运行：node dev/popup-preview.mjs  然后打开 http://127.0.0.1:4310/?scenario=many&locale=en
// scenario：many（默认，点按钮补到 1 条）| same（点按钮暂无新记录）| fail（点按钮失败）| waiting | nochat | noreceiver | stale
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const catalogs = Object.fromEntries(["en", "zh_CN"].map(locale => [
  locale,
  JSON.parse(readFileSync(new URL(`_locales/${locale}/messages.json`, root), "utf8"))
]));

const stub = String.raw`
(() => {
  const params = new URLSearchParams(location.search);
  const scenario = params.get("scenario") || "many";
  const english = params.get("locale") === "en";
  const catalog = ${JSON.stringify(catalogs)}[english ? "en" : "zh_CN"];
  const preview = (zh, en) => english ? en : zh;
  const id = n => "aaaaaaaa-0000-0000-0000-" + String(n).padStart(12, "0");
  const rows = [
    { id: id(6), preview: preview("可以，我把三个方案按成本…", "I ranked the options by cost…"), resolved: "gpt-5-thinking", model: "gpt-5-thinking", fallback: "gpt-5", effort: "high", time: 1795780879.917382 },
    { id: id(5), preview: "Here's a quick breakdown…", resolved: null, model: "gpt-5-instant", fallback: "gpt-5", effort: null },
    { id: id(4), preview: preview("先说结论：这个报错来自缓…", "The error comes from the cache…"), resolved: "gpt-5-thinking", model: "gpt-5-thinking", fallback: "gpt-5", effort: "medium" },
    { id: id(3), preview: null, resolved: "gpt-image-1", model: "gpt-4o", fallback: null, effort: null },
    { id: id(2), preview: preview("好的。", "Sure."), resolved: "o3", model: "o3", fallback: "gpt-5", effort: "low" },
    { id: id(1), preview: preview("这段代码的问题在第 12 行…", "The issue is on line 12…"), resolved: null, model: null, fallback: "gpt-5", effort: null }
  ];
  const fresh = { id: id(7), preview: preview("补充一下刚才漏掉的第三点…", "One more thing to consider…"), resolved: "gpt-5-thinking", model: "gpt-5-thinking", fallback: "gpt-5", effort: "high", time: 1795781179.917382 };
  for (const row of [...rows, fresh]) {
    row.source = "page";
    row.missing = ["model", "resolved", "fallback", "effort"].filter(key => row[key] == null);
  }
  rows[0].source = "stream";
  rows[0].route = { requested: rows[0].model, stream: rows[0].model, server: rows[0].model,
    requestedEffort: "high", streamEffort: "high", experience: "thinking", switched: false, enabled: true };
  rows[1].route = { requested: "auto", stream: rows[1].model, server: rows[1].model };
  rows[2].route = { stream: rows[2].model };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.chrome = {
    i18n: {
      getMessage(key, substitution) {
        const entry = catalog[key];
        if (!entry) throw new Error("Missing translation: " + key);
        return entry.message.replace(/\$([a-z_]+)\$/gi, (_, name) => {
          const index = Number(entry.placeholders[name.toLowerCase()].content.slice(1)) - 1;
          return [substitution].flat()[index] ?? "";
        });
      }
    },
    tabs: {
      query: async () => [{ id: 1 }],
      async sendMessage(tabId, message) { return { protocol: scenario === "stale" ? 4 : 5, ...(await this.answer(message)) }; },
      async answer(message) {
        if (scenario === "noreceiver") throw new Error("Could not establish connection");
        if (scenario === "nochat") return { state: "no-conversation" };
        if (message.type === "get-reply-models") return scenario === "waiting" ? { state: "waiting", rows: [] } : { state: "captured", rows };
        await wait(900);
        if (scenario === "fail") return { state: "captured", rows, error: "http-401" };
        for (const row of [...rows, fresh]) row.source = "detail";
        if (scenario === "waiting") return { state: "captured", rows, added: rows.map(r => r.id), hadRecords: false };
        if (scenario === "same") return { state: "captured", rows, added: [], hadRecords: true };
        return { state: "captured", rows: [fresh, ...rows], added: [fresh.id], hadRecords: true };
      }
    }
  };
})();`;

createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/__stub.js") return res.writeHead(200, { "content-type": "text/javascript" }).end(stub);
  const file = path === "/" ? "popup.html" : path.slice(1);
  if (!/^popup\.(html|css|js)$/.test(file)) return res.writeHead(404).end();
  let body = readFileSync(new URL(file, root), "utf8");
  if (file === "popup.html") body = body.replace('<script src="popup.js"', '<script src="/__stub.js"></script>\n  <script src="popup.js"');
  res.writeHead(200, { "content-type": `${types[file.slice(file.lastIndexOf("."))]}; charset=utf-8` }).end(body);
}).listen(4310, "127.0.0.1", () => console.log("popup preview on http://127.0.0.1:4310/"));
