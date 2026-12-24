const statusLine = document.querySelector("#status");
const notice = document.querySelector("#notice");
const list = document.querySelector("#replies");
const button = document.querySelector("#refresh");
const buttonLabel = button.querySelector(".refresh-label");
const template = document.querySelector("#reply-template");
const message = (key, substitutions) => chrome.i18n.getMessage(key, substitutions);
const language = message("popup_language");
const localTime = new Intl.DateTimeFormat(language, {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

let tabId = null;
let rows = [];
let canRefresh = false;

const effortLevels = {
  min: 1, minimal: 1, light: 1, low: 1,
  medium: 2, standard: 2, normal: 2,
  high: 3, heavy: 3, extended: 3, xhigh: 3, max: 3
};

const errorText = {
  "signed-out": "error_signed_out",
  "http-401": "error_401",
  "http-403": "error_403",
  "http-404": "error_404",
  "http-429": "error_429",
  timeout: "error_timeout",
  network: "error_network",
  "bad-response": "error_bad_response",
  "no-receiver": "error_no_receiver"
};

function hueOf(text) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return hash % 360;
}

function rawFields(row, primaryKey) {
  const dl = document.createDocumentFragment();
  const field = (key, name, tag) => [
    name, row[key], tag, row.missing.includes(key) ? message("not_returned") : message("empty_value")
  ];
  const fields = [
    [message("field_source"), message("source_" + row.source)],
    field("resolved", "resolved_model_slug"),
    field("model", "model_slug"),
    field("fallback", "default_model_slug", message("default_model")),
    field("effort", "thinking_effort"),
    ["message_id", row.id],
    [message("created_at"), Number.isFinite(row.time) ? localTime.format(row.time * 1000) : null]
  ];
  for (const [key, value, tag, unavailable] of fields) {
    const term = document.createElement("dt");
    const data = document.createElement("dd");
    term.textContent = key;
    if (value) {
      data.textContent = value;
    } else {
      data.textContent = unavailable || "—";
      data.className = "is-null";
    }
    const label = key === primaryKey ? message("displayed_model") : tag;
    if (label && value) {
      const chip = document.createElement("span");
      chip.className = key === primaryKey ? "tag is-primary" : "tag";
      chip.textContent = label;
      data.append(chip);
    }
    dl.append(term, data);
  }
  return dl;
}

function renderRoute(item, row) {
  const section = item.querySelector(".route");
  const route = row.route;
  section.hidden = false;
  if (!route) {
    section.textContent = message("not_captured");
    return;
  }
  const labels = [route.requested, route.stream, route.server];
  const state = new Set(labels.filter(Boolean)).size > 1 ? "diff" : labels.every(Boolean) ? "match" : "partial";
  section.dataset.state = state;
  const title = document.createElement("strong");
  title.textContent = message("route_" + state);
  section.append(title);
  const bool = value => typeof value === "boolean" ? message(value ? "yes" : "no") : null;
  const fields = [
    ["req_model", route.requested], ["live_model", route.stream], ["stats_model", route.server],
    ["req_effort", route.requestedEffort], ["live_effort", route.streamEffort],
    ["mode", route.experience], ["switched", bool(route.switched)], ["enabled", bool(route.enabled)]
  ];
  if (route.winner) fields.push(["winner", route.winner]);
  if (row.source !== "stream") {
    if (route.streamResolved) fields.push(["live_resolved", route.streamResolved]);
    if (route.streamDefault) fields.push(["live_default", route.streamDefault]);
    if (row.model && route.stream && row.model !== route.stream) {
      const warning = document.createElement("div");
      warning.className = "route-warning";
      warning.textContent = message("detail_diff");
      section.append(warning);
    }
  }
  const dl = document.createElement("dl");
  for (const [name, value] of fields) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = message(name);
    dd.textContent = value || "—";
    dl.append(dt, dd);
  }
  section.append(dl);
}

function renderRow(row, index, newIds) {
  const item = template.content.firstElementChild.cloneNode(true);
  const isNew = newIds.has(row.id);
  if (isNew) item.classList.add("is-new");

  const preview = item.querySelector(".preview");
  preview.textContent = row.preview || message("no_text");
  preview.classList.toggle("is-empty", !row.preview);

  const badge = item.querySelector(".badge");
  if (isNew || index === 0) {
    badge.hidden = false;
    badge.textContent = message(isNew ? "new_reply" : "latest_reply");
    badge.classList.toggle("is-new", isNew);
  }

  const model = row.resolved || row.model;
  const chip = item.querySelector(".model");
  item.querySelector(".model-name").textContent = model || message("missing_model");
  if (model) {
    chip.style.setProperty("--h", hueOf(model));
    chip.title = row.resolved ? "resolved_model_slug" : "model_slug";
  } else {
    chip.classList.add("is-missing");
  }

  if (row.effort) {
    const effort = item.querySelector(".effort");
    effort.hidden = false;
    effort.dataset.level = effortLevels[row.effort.toLowerCase()] ?? 0;
    effort.title = "thinking_effort";
    effort.querySelector(".effort-name").textContent = row.effort;
  }

  const primaryKey = row.resolved ? "resolved_model_slug" : row.model ? "model_slug" : null;
  renderRoute(item, row);
  item.querySelector(".raw").append(rawFields(row, primaryKey));
  return item;
}

function render(newIds = new Set()) {
  const open = new Set(Array.from(list.querySelectorAll("details[open]"), node => node.closest("li").dataset.id));
  list.replaceChildren(...rows.map((row, index) => {
    const item = renderRow(row, index, newIds);
    item.dataset.id = row.id;
    if (open.has(row.id)) item.querySelector("details").open = true;
    return item;
  }));
}

function showNotice(kind, text) {
  notice.hidden = !text;
  notice.dataset.kind = kind;
  notice.textContent = text || "";
}

function showFetchError(code) {
  const key = Object.hasOwn(errorText, code) ? errorText[code] : "error_generic";
  showNotice("warn", message("list_unchanged", message(key)));
}

function applyState(result) {
  if (result.state === "no-conversation") {
    rows = [];
    render();
    statusLine.textContent = message("open_conversation");
    canRefresh = false;
    button.disabled = true;
    return;
  }
  canRefresh = true;
  button.disabled = false;
  rows = Array.isArray(result.rows) ? result.rows : [];
  if (result.state === "waiting") {
    statusLine.textContent = message("waiting");
  } else {
    statusLine.textContent = rows.length ? message("reply_count", String(rows.length)) : message("no_replies");
  }
}

async function load() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tab?.id ?? null;
    const result = await chrome.tabs.sendMessage(tabId, { type: "get-reply-models" });
    if (result?.protocol !== 5) {
      // 协议 5 增加实时路由信息，旧版页面脚本需要重载。
      statusLine.textContent = message("stale_script");
      showNotice("warn", message("reload_extension"));
      canRefresh = false;
      button.disabled = true;
      return;
    }
    applyState(result);
    render();
    if (result.state === "waiting") showNotice("info", message("fetch_hint"));
  } catch {
    statusLine.textContent = message("open_on_chatgpt");
    showNotice("info", message("reload_page"));
    button.disabled = true;
  }
}

async function requestLatest() {
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  buttonLabel.textContent = message("fetching");
  showNotice("", "");
  try {
    const result = await chrome.tabs.sendMessage(tabId, { type: "refresh-reply-models" });
    if (result.error) {
      // 失败时保留弹窗里已有的列表，只给提示
      showFetchError(result.error);
    } else {
      applyState(result);
      const added = new Set(result.hadRecords ? result.added : []);
      render(added);
      if (!result.hadRecords) {
        showNotice(rows.length ? "ok" : "info", rows.length ? message("loaded_count", String(rows.length)) : message("no_new_replies"));
      } else {
        showNotice(added.size ? "ok" : "info", added.size ? message("new_count", String(added.size)) : message("no_new_replies"));
      }
    }
  } catch {
    showFetchError("no-receiver");
  } finally {
    button.removeAttribute("aria-busy");
    buttonLabel.textContent = message("fetch_latest");
    button.disabled = !canRefresh;
  }
}

document.documentElement.lang = language;
document.title = document.querySelector("h1").textContent = message("popup_title");
statusLine.textContent = message("loading");
buttonLabel.textContent = message("fetch_latest");
list.setAttribute("aria-label", message("reply_list"));
button.addEventListener("click", () => void requestLatest());
void load();
