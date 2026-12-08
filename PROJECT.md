# ChatGPT 模型路由检查器

独立 Chrome MV3 扩展，用于查看对话中逐条回复的服务端模型标识；弹窗可一键请求当前对话的最新会话详情。

- 安装、数据范围和开发验证命令见 [README.md](README.md)。
- 当前状态（2026-12-08，v0.2.1）：源码按 MIT 许可证公开在 [GitHub](https://github.com/puddin2004/chatgpt-model-routing-inspector)，通过 Chrome 加载解压目录安装。扩展名称、描述和弹窗文案随 Chrome 显示语言切换，支持简体中文和英文，默认回退英文。隔离 Chrome 核对简体中文、英文和法语环境的英文回退。Node 模拟测试 8 项通过。
- 真实环境验证：在已登录的 Chrome 对话中看到扩展返回多种模型标识与推理档位，弹窗显示成功补入回复。验收只记录结果。
- 变更记录见 [CHANGELOG.md](CHANGELOG.md)。
