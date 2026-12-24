# ChatGPT 模型路由检查器

独立 Chrome MV3 扩展，用于查看对话中逐条回复的服务端模型标识；弹窗可一键请求当前对话的最新会话详情。

- 安装、数据范围和开发验证命令见 [README.md](README.md)。
- 当前状态（2026-12-23）v0.4.0 已在本机 Chrome 验证。[GitHub](https://github.com/puddin2004/chatgpt-model-routing-inspector) 源码，MIT 许可证。
- 实时对比请求、SSE 最终回复和统计模型标识，手动获取详情后保留同一条回复的实时记录。页面脚本协议 5，更新扩展后需刷新已打开的聊天页。
- Node 模拟测试 14 项通过。已在 Chrome 临时对话验证自动捕获、三处标识一致、手动补取详情及去重。后续关注自动切换样本和其他传输方式。
- 变更记录见 [CHANGELOG.md](CHANGELOG.md)。
