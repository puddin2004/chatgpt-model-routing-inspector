# 变更记录 · Changelog

[简体中文](#中文) · [English](#english)

## 中文

### 2026-12-23 · 文档更新

- Astra 为变更记录补充英文版和语言导航。

### 2026-12-23 · v0.4.0

- Astra 增加实时路由对照，按请求和轮次关联服务端统计，按消息 ID 合并详情。更新中英文弹窗与预览工具，未新增权限。
- Astra 完成 14 项 Node 模拟测试和中英文弹窗预览测试（一致、差异、信息不足及刷新）。Chrome 临时对话实测自动捕获，三处模型标识一致，手动刷新后保留对照且没有重复。未实测真实自动切换。回退可重载 v0.3.0 并刷新网页。

### 2026-12-23 · v0.3.0

- Astra 修正刷新时缓存补齐模型字段的问题。弹窗区分页面响应、请求最新和仅缓存，标明未返回或空值，历史补入不再标成新生成。无法识别的详情格式提示错误并保留原列表。
- Astra 完成 11 项 Node 模拟测试，重载本机 Chrome 后核对页面响应与手动请求。临时对话新生成的 Thinking 回复与网络响应逐字段一致，缺少 resolved_model_slug 时仍可显示 model_slug。未增加权限。回退可重载 v0.2.1 并刷新聊天页。

### 2026-12-08 · 发布后更新

- Astra 在双语 README 中添加 GitHub Issues 反馈入口，并说明报告问题时应提供的信息。
- Astra 改写双语安装和首次使用说明，补充 ZIP 下载、解压目录选择、安装确认和常见弹窗提示。

### 2026-12-08 · v0.2.1 首次公开发布

- Astra 在 GitHub 公开发布 Chrome 扩展，采用 MIT 许可证。逐条显示 ChatGPT 报告的模型标识、推理档位和创建时间，支持按需请求最新回复。
- 扩展界面跟随 Chrome 显示语言，支持简体中文和英文，默认回退英文。README 提供双语安装说明和使用演示截图。
- 在已登录的 ChatGPT 对话中确认扩展能补入回复，并显示不同模型标识。8 项 Node 模拟测试通过。

## English

### 2026-12-23 · Documentation update

- Astra added an English translation of the changelog and links to both language sections.

### 2026-12-23 · v0.4.0

- Astra added a live comparison of model IDs from the request, streamed reply, and server statistics. The extension matches statistics by request and turn, then merges conversation details by message ID. Astra updated the bilingual popup and preview tool without adding permissions.
- Astra ran 14 Node.js simulations and tested both popup languages with matching, differing, and incomplete model IDs, as well as manual refreshes. In a Chrome temporary chat, the extension captured the reply automatically. All three IDs matched, and fetching the latest details preserved the comparison without duplicating the reply. A live automatic model switch remains untested. To roll back, reload v0.3.0 and refresh the page.

### 2026-12-23 · v0.3.0

- Astra fixed a bug that filled missing model fields with cached values during refresh. The popup now distinguishes page responses, manually fetched details, and cached replies. It also distinguishes absent fields from empty values. Older replies added during a fetch no longer appear as newly generated. If the extension cannot read the response format, it shows an error and keeps the existing list.
- Astra ran 11 Node.js simulations, reloaded the extension in Chrome, and checked both page responses and manual fetches. For a new Thinking reply in a temporary chat, each displayed field matched the network response. The popup showed `model_slug` when `resolved_model_slug` was absent. No permissions were added. To roll back, reload v0.2.1 and refresh the chat page.

### 2026-12-08 · Post-release updates

- Astra added a GitHub Issues link to the bilingual README and explained what to include in a bug report.
- Astra revised the installation and first-use instructions in both languages to cover downloading the ZIP, selecting the extracted folder, confirming installation, and understanding common popup messages.

### 2026-12-08 · v0.2.1 First public release

- Astra published the Chrome extension on GitHub under the MIT License. It shows the model ID, reasoning effort, and creation time ChatGPT reports for each reply. Users can fetch the latest replies on demand.
- The popup follows Chrome’s display language and supports Simplified Chinese and English, with English as the fallback. The README includes bilingual installation instructions and screenshots.
- Testing in a signed-in ChatGPT conversation confirmed that the extension could fetch additional replies and display different model IDs. All eight Node.js simulations passed.
