# ChatGPT 模型路由检查器

独立 Chrome MV3 扩展，用于查看对话中逐条回复的服务端模型标识；弹窗可一键请求当前对话的最新会话详情。

- 安装、数据范围和开发验证命令见 [README.md](README.md)。
- 当前状态（2026-12-23）v0.3.0 已在本机 Chrome 验证。[GitHub](https://github.com/puddin2004/chatgpt-model-routing-inspector) 源码，MIT 许可证。
- 模型字段按单次响应展示，展开可区分来源、未返回和空值。页面脚本协议 4，更新扩展后需刷新已打开的聊天页。
- Node 模拟测试 11 项通过。已在登录状态验证英文弹窗的页面读取和手动请求。后续跟踪同一模型不同日期的样本。
- 变更记录见 [CHANGELOG.md](CHANGELOG.md)。
