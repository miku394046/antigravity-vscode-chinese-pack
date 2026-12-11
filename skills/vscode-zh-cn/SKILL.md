---
name: vscode-zh-cn
description: >-
  管理 VS Code 版 Google Antigravity 扩展的简体中文汉化：检查汉化状态、应用或重新同步汉化补丁、
  一键还原官方英文原版，以及增删自定义界面翻译词条。当用户询问汉化状态、扩展更新后界面变回英文、
  需要补充/修改某句界面翻译，或想恢复英文界面时使用本技能。
---

# VS Code Antigravity 简体中文汉化管理

本插件通过内置 MCP 工具（服务器名 `vscode-chinese-pack_zh-cn`）管理本机 VS Code 版 `google.google-antigravity` 扩展的简体中文汉化，同时提供 CLI 脚本作为兜底。

## 优先使用 MCP 工具

1. **检查汉化状态**：调用 `vscode_zh_status`
   - 返回已检测到的 VS Code 扩展路径、版本号、是否已应用汉化、原始备份是否完整、词库规模与自定义词条数量。
2. **应用 / 更新汉化**：调用 `vscode_zh_apply`
   - 原子化备份官方原版 `package.json` 与 `extension.js`（仅首次或上游升级后创建纯净备份），翻译菜单/命令/设置/原生通知，并注入本地 Webview 反向代理与 React 安全 DOM 翻译引擎。
   - 完成后务必提示用户在 VS Code 中按下 `Ctrl+Shift+P`（macOS 为 `Cmd+Shift+P`）执行 **`Developer: Reload Window`（重新加载窗口）** 使最新界面生效。
3. **还原官方英文原版**：调用 `vscode_zh_restore`
   - 校验备份版本一致性后，无损恢复官方原版 `package.json` 与 `extension.js` 并清理注入文件。
   - 完成后提示用户重新加载 VS Code 窗口。
4. **管理自定义界面词条**：调用 `vscode_zh_custom_dict`
   - 支持 `action: "list" | "set" | "delete" | "clear"`。
   - 添加或修改词条后，会自动热更新扩展目录中的 `i18n-bundle.js`（如扩展已汉化），无需重新打全量补丁；刷新或重开 Antigravity 面板即可看到新译文。

## CLI 兜底命令

若 MCP 服务器尚未加载，可在插件目录执行：

- `node scripts/cli.js status`
- `node scripts/cli.js apply`
- `node scripts/cli.js restore`
- `node scripts/cli.js custom-list`
- `node scripts/cli.js custom-set "<英文原文>" "<中文译文>"`
- `node scripts/cli.js custom-del "<英文原文>"`

## 安全原则

- 严禁强杀正在运行的 VS Code 宿主进程，所有修改均在磁盘原子替换完成，由用户自行执行「重新加载窗口」生效。
- 仅在官方原版备份校验通过时执行覆盖或还原；遇到版本不一致的旧备份时必须拒绝覆盖并向用户报告。
- 自定义词条仅用于固定 UI 标签与提示，禁止覆盖代码区、用户输入、文件路径、模型名称或 Markdown 正文。
