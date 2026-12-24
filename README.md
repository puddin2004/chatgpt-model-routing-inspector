# ChatGPT 模型路由检查器 · ChatGPT Model Routing Inspector

[简体中文](#中文) · [English](#english)

## 中文

怀疑 ChatGPT 把某条回复路由到了别的模型，或改变了推理档位？这个 Chrome 扩展会列出 **ChatGPT 为每条助手回复报告的模型标识和推理档位**，方便在同一条对话里逐条比较。

如果你在排查俗称的「降智」，可以先查模型或推理档位有没有变化，再结合回复本身判断。扩展展示的是服务端返回的字段，回答质量需要单独评估，字段缺失时也无法推断实际用了什么模型。

<img src="docs/screenshots/reply-model.png" width="380" alt="扩展弹窗中的回复列表、模型标识和展开详情">

截图来自 Chrome 中渲染的扩展界面，使用演示会话数据。弹窗跟随 Chrome 的显示语言，支持简体中文和英文。其他语言显示英文。

### 安装到 Chrome

需要电脑上的 Chrome 123 或更新版本。扩展从 GitHub 下载后手动加载，不需要 Git、Node.js 或命令行。

1. **下载。** 点击[下载 ZIP](https://github.com/puddin2004/chatgpt-model-routing-inspector/archive/refs/heads/main.zip)，或者在 GitHub 项目首页点绿色的 **Code → Download ZIP**。
2. **解压。** 在「下载」里找到 ZIP，Windows 上右键点**全部解压缩**，macOS 上双击压缩包。打开解压后的文件夹，找到和 `README.md` 并排的 `manifest.json`。记住这一层文件夹的位置，下一步要选它。
3. **加载。** 在 Chrome 地址栏输入 `chrome://extensions` 并回车，打开右上角的**开发者模式**，再点**加载已解压的扩展程序**。在文件选择窗口中，选中刚才找到的那一层文件夹，通常叫 `chatgpt-model-routing-inspector-main`。选的是文件夹本身。如果 Chrome 提示找不到清单文件，再检查是不是多选了一层外层文件夹。
4. **确认。** 扩展管理页出现「ChatGPT 模型路由检查器」或「ChatGPT Model Routing Inspector」的卡片就装好了。解压后的文件夹是 Chrome 加载扩展的位置，装好后也需要保留。

### 第一次使用

1. 在同一个 Chrome 窗口登录 [ChatGPT](https://chatgpt.com/)，打开一条**已经有助手回复**的对话。如果安装前就开着那条对话，先刷新一下。
2. 留在对话页，点 Chrome 右上角的**拼图图标**，再点 **ChatGPT 模型路由检查器**。想以后少点一步，可以点它旁边的**图钉**，把扩展固定到工具栏。
3. 列表每行对应一条助手回复，最新的在最上面。用第一行文字预览认出是哪条回复，再看下方的**模型标识**和有值时显示的**推理档位**。点开这一行可以看原始字段与创建时间。
4. 刚收到的回复还没出现在列表里，或者弹窗说「还没读到这场对话的记录」，点右上角**请求最新**。「未补入回复」表示这次请求没有补到新的回复。如果提示「页面里还是旧版脚本」，到 `chrome://extensions` 点扩展卡片上的**重新加载**，再刷新对话页。

展开后可查看模型字段来源。页面响应和「请求最新」分别显示各自收到的字段。同一条回复不会沿用上次的模型字段。「仅缓存」表示本次详情中没有这条回复。「未返回」表示该消息的 metadata 中缺少这个键。「空值或格式无效」表示键存在但值为空或未通过格式校验。补入的回复也可能是历史消息。

主标签优先使用 `resolved_model_slug`，其次使用 `model_slug`。`default_model_slug` 在展开详情中单独标为默认模型。模型名和推理档位来自服务端字段，缺失时按缺失处理。

### 实时路由

安装或升级后先刷新聊天页。在同一标签页生成新回复，等生成结束后打开或重新打开弹窗，展开该条回复。扩展对比请求的 `model`、实时最终消息的 `model_slug` 和服务端统计的 `model_slug`，同时显示请求与回复的推理档位、请求模式和自动切换标记。可用标识不同只表示字符串有差异，不能据此断定切换了模型。三处相同也无法独立验证后台实际执行的模型。

「请求最新」按消息 ID 合并详情，并保留已捕获的实时记录。刷新或关闭网页会清空实时记录，历史详情无法补回。未观察到完整的 SSE 最终回复时仍可查看会话详情。缺失的切换标记显示为「—」。

### 问题反馈

遇到问题或有功能建议，可以到 [GitHub Issues](https://github.com/puddin2004/chatgpt-model-routing-inspector/issues) 搜一下是否已有讨论。如果没有，点 **New issue** 发一条，中英文都可以。

报告问题时，请附上 Chrome 和扩展的版本、触发问题的步骤、预期结果，以及实际看到的提示。如果附截图，记得遮住私人聊天内容、会话链接和账号信息。Issue 是公开的。

### 数据与兼容性

扩展在 `chatgpt.com` 上读取生成请求的模型和档位、实时响应副本及会话详情。请求 ID 和轮次 ID 同时匹配时才关联统计事件。「请求最新」使用你在当前网页的登录状态，按需请求 ChatGPT 网页的内部会话接口。页面脚本将完整会话内容筛选、截短后，再把消息 ID、短预览、模型字段、推理档位、路由标记和创建时间交给弹窗。鉴权信息留在页面脚本中，列表缓存只存在标签页内存里。扩展没有定时轮询、持久存储或向第三方发送数据的功能。

这是独立项目。内部接口或响应字段变动时，扩展可能需要更新。更新源码后，在扩展管理页重新加载扩展，再刷新对话页。

## English

Suspect ChatGPT routed a reply to a different model or changed its reasoning effort? This Chrome extension shows **the model identifier and reasoning effort ChatGPT reports for each assistant reply**, so you can compare replies within the same conversation.

Use the reported fields to investigate a suspected downgrade. Assess answer quality separately, and treat missing fields as unknown.

<img src="docs/screenshots/reply-model-en.png" width="380" alt="English popup in Chrome showing reply models and expanded details">

The screenshot shows the extension UI in Chrome with demo conversation data. The popup follows Chrome's display language. It is available in English and Simplified Chinese, with English as the fallback.

### Install in Chrome

Use desktop Chrome 123 or later. You'll download and load the extension from GitHub. You can do it all without Git, Node.js, or a terminal.

1. **Download.** Click [Download ZIP](https://github.com/puddin2004/chatgpt-model-routing-inspector/archive/refs/heads/main.zip), or open the green **Code** menu on the GitHub repository page and choose **Download ZIP**.
2. **Unzip.** Find the ZIP in Downloads. On Windows, right-click it and choose **Extract All**. On macOS, double-click it. Open the extracted folder and find `manifest.json` next to `README.md`. Remember the location of that folder for the next step.
3. **Load.** Type `chrome://extensions` in Chrome's address bar and press Enter. Turn on **Developer mode** at the upper right, then click **Load unpacked**. In the folder picker, select the folder that directly contains `manifest.json`. It's usually named `chatgpt-model-routing-inspector-main`. Select the folder itself. If Chrome says the manifest is missing, you may have selected its parent folder.
4. **Check.** The Extensions page should now show a card for **ChatGPT Model Routing Inspector** or **ChatGPT 模型路由检查器**. Chrome loads the extension from the extracted folder, so keep that folder after installation.

### Use it for the first time

1. In the same Chrome window, sign in to [ChatGPT](https://chatgpt.com/) and open a conversation that **already has an assistant reply**. If the conversation was already open when you installed the extension, refresh the tab.
2. Stay on the conversation page. Click Chrome's **puzzle-piece icon** in the upper right, then select **ChatGPT Model Routing Inspector**. Click the **pin icon** next to its name if you'd like to keep it in the toolbar.
3. Each row is an assistant reply, with the newest at the top. Find the reply by its text preview, then look below it for the **model identifier** and, when available, **reasoning effort**. Click the row to expand the raw fields and creation time.
4. Click **Fetch latest** if a recent reply is missing or the popup says **Waiting for conversation data**. **No replies added** means the request found nothing new to add. If you see **The page script is out of date**, open `chrome://extensions`, click the extension card's **reload icon**, then refresh the ChatGPT conversation.

Expand a reply to see the source of its model fields. Each page response or manual fetch supplies its own values. Cached replies were absent from the latest fetch. “Not returned” means the key was absent in message metadata. “Empty or invalid” means the key existed but the value was empty or failed validation. Added replies may include older messages.

The main label uses `resolved_model_slug` when available and falls back to `model_slug`. Expanded details show `default_model_slug` separately. Model and reasoning-effort labels come from the response fields, and fields may be absent.

### Live routing

Refresh the chat page after installation or an update. Generate a reply in that tab, then open or reopen the popup after generation finishes. Expand the reply to compare the requested `model`, the streamed final message’s `model_slug`, and the server statistics’ `model_slug`. The panel also shows requested and streamed effort, requested mode and auto-switch flags. Different labels alone do not establish a switch. Matching labels cannot independently verify backend execution.

Fetch latest merges details by message ID and preserves captured live observations. Refreshing or closing the tab clears live data. Historical details cannot restore it. If a completed SSE reply was missed, you can still fetch details. Missing switch flags appear as “—”.

### Report a problem

For bugs or feature requests, check [GitHub Issues](https://github.com/puddin2004/chatgpt-model-routing-inspector/issues) for an existing discussion. If there isn't one, click **New issue**. English and Chinese are both welcome.

For bug reports, include your Chrome and extension versions, the steps to reproduce the problem, what you expected, and what you saw. Issues are public. Please redact private chat content, conversation links, and account details from any screenshots.

### Data and compatibility

The extension reads the requested model and effort, a copy of the event stream, and conversation details on `chatgpt.com`. Server statistics require matching request and turn exchange IDs. Fetch latest requests conversation details on demand from ChatGPT’s internal web endpoint using your existing sign-in. The page script passes message IDs, short excerpts, model fields, reasoning effort, routing flags, and timestamps to the popup. Authentication data stays in the page script, and the reply list is held in tab memory. The extension performs no background polling, persistent storage, or third-party data transfers.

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
