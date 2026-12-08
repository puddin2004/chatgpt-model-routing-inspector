# ChatGPT 模型路由检查器 · ChatGPT Model Routing Inspector

[简体中文](#中文) · [English](#english)

## 中文

怀疑 ChatGPT 把某条回复路由到了别的模型，或改变了推理档位？这个 Chrome 扩展会列出 **ChatGPT 为每条助手回复报告的模型标识和推理档位**，方便在同一条对话里逐条比较。

如果你在排查俗称的「降智」，可以先查模型或推理档位有没有变化，再结合回复本身判断。扩展展示的是服务端返回的字段，回答质量需要单独评估，字段缺失时也无法推断实际用了什么模型。

<img src="docs/screenshots/reply-model.png" width="380" alt="扩展弹窗中的回复列表、模型标识和展开详情">

截图来自 Chrome 中渲染的扩展界面，使用演示会话数据。弹窗跟随 Chrome 的显示语言，支持简体中文和英文。其他语言显示英文。

### 安装与使用

1. 下载并解压项目源码。在 GitHub 上可以用 **Code → Download ZIP**。
2. 打开 Chrome 的 `chrome://extensions`，启用**开发者模式**，点**加载已解压的扩展程序**，选择包含 `manifest.json` 的目录。需要 Chrome 123 或更高版本。
3. 刷新一个已登录的 ChatGPT 对话页，在 Chrome 工具栏的拼图菜单里打开 **ChatGPT 模型路由检查器**（英文界面为 **ChatGPT Model Routing Inspector**）。
4. 列表按时间倒序显示。点某条回复查看原始字段和创建时间。最新回复还没出现在列表里时，点**请求最新**。

主标签优先使用 `resolved_model_slug`，其次使用 `model_slug`。`default_model_slug` 在展开详情中单独标为默认模型。模型名和推理档位来自服务端字段，缺失时按缺失处理。

### 数据与兼容性

扩展在 `chatgpt.com` 上读取当前对话的会话响应。「请求最新」使用你在当前网页的登录状态，按需请求 ChatGPT 网页的内部会话接口。页面脚本将完整会话内容筛选、截短后，再把消息 ID、短预览、模型字段、推理档位和创建时间交给弹窗。鉴权信息留在页面脚本中，列表缓存只存在标签页内存里。扩展没有定时轮询、持久存储或向第三方发送数据的功能。

这是独立项目。内部接口或响应字段变动时，扩展可能需要更新。更新源码后，在扩展管理页重新加载扩展，再刷新对话页。

## English

Suspect ChatGPT routed a reply to a different model or changed its reasoning effort? This Chrome extension shows **the model identifier and reasoning effort ChatGPT reports for each assistant reply**, so you can compare replies within the same conversation.

Use the reported fields to investigate a suspected downgrade. Assess answer quality separately, and treat missing fields as unknown.

<img src="docs/screenshots/reply-model-en.png" width="380" alt="English popup in Chrome showing reply models and expanded details">

The screenshot shows the extension UI in Chrome with demo conversation data. The popup follows Chrome's display language. It is available in English and Simplified Chinese, with English as the fallback.

### Install and use

1. Download and extract the source. On GitHub, choose **Code → Download ZIP**.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. Chrome 123 or newer is required.
3. Refresh a signed-in ChatGPT conversation and open **ChatGPT Model Routing Inspector** (shown as **ChatGPT 模型路由检查器** in Simplified Chinese) from the Extensions menu in the toolbar.
4. Replies appear newest first. Expand a reply to see its raw fields and creation time. Click **Fetch latest** if the most recent reply has yet to appear.

The main label uses `resolved_model_slug` when available and falls back to `model_slug`. Expanded details show `default_model_slug` separately. Model and reasoning-effort labels come from the response fields, and fields may be absent.

### Data and compatibility

The extension reads the current conversation response on `chatgpt.com`. Fetch latest requests conversation details on demand from ChatGPT’s internal web endpoint using your existing sign-in. The page script passes message IDs, short excerpts, model fields, reasoning effort, and timestamps to the popup. Authentication data stays in the page script, and the reply list is held in tab memory. The extension performs no background polling, persistent storage, or third-party data transfers.

This is an independent project. Changes to the internal endpoint or response fields may require an update. After updating the source, reload the extension in Chrome and refresh the conversation page.

## 源码与开发 · Source and development

| 文件 / File | 用途 / Role |
| --- | --- |
| [manifest.json](manifest.json) | Chrome 扩展入口 / Chrome extension configuration |
| [observe-response.js](observe-response.js) | 读取会话响应并提取字段 / Observe conversation responses and extract fields |
| [tab-models.js](tab-models.js) | 管理当前标签页的数据 / Manage data for the active tab |
| [popup.html](popup.html), [popup.css](popup.css), [popup.js](popup.js) | 弹窗界面 / Popup UI |
| [`_locales`](_locales/) | Chrome 界面文案 / Chrome UI translations |

运行模拟测试 / Run the simulation tests:

```sh
node --test dev/simulate.test.mjs
```

本地弹窗预览 / Local popup preview:

```sh
node dev/popup-preview.mjs
```

[中文预览](http://127.0.0.1:4310/?scenario=many) · [English preview](http://127.0.0.1:4310/?scenario=many&locale=en)

## 许可证 · License

[MIT](LICENSE)
