# VS Code 简体中文汉化插件 (`vscode-chinese-pack`)

专为 **VS Code 版 Google Antigravity 扩展** 打造的**原生 Antigravity 插件**（非 VS Code 扩展），在 Antigravity 的 **Customizations → Plugins** 中统一管理。

## 核心能力

1. **全量界面汉化（内置零依赖 MCP 服务 `zh-cn`）**
   - **VS Code 扩展清单全覆盖**：翻译扩展描述、自定义查看器、全部 40 条命令、子菜单以及全部配置项说明。
   - **原生弹窗与提示翻译**：无损拦截 `showInformationMessage` / `showWarningMessage` / `showErrorMessage` 与状态栏消息，保留原始按钮回调语义。
   - **Webview 本地微型反向代理**：动态向 Antigravity Language Server 的 Webview iframe 注入 React 安全 DOM 翻译引擎（含数千条官方 UI 词条 + 官方插件市场描述来源守卫），严格物理隔离代码编辑器、Markdown 聊天正文、输入框与文件路径；同时兼容本地窗口与 SSH Remote。
   - **原子化备份与安全回滚**：写入前在内存中执行 JS 语法校验，通过同目录临时文件原子替换；随时可无损还原官方英文原版。
2. **智能体中文交互规则（`rules/AGENTS.md`）**
   - 插件启用期间自动生效，让 Antigravity 默认使用简体中文对话、规划与输出产物文档，同时保留代码与技术标识符原文。
3. **自定义词典热更新（`vscode_zh_custom_dict`）**
   - 直接在对话中对 Antigravity 说「把 XXX 翻译成 YYY」，插件会自动持久化到 `$PLUGIN_DATA/custom-dict.json` 并热更新 Webview 翻译包，无需重启 VS Code。
4. **扩展更新自动检测钩子（`hooks.json`）**
   - 每次开启新会话时极速检查（<30ms）：若 VS Code 自动更新覆盖了 Antigravity 扩展导致界面变回英文，会在对话中自动提示一键恢复汉化；已汉化状态下零输出、零干扰。

## 安装方式

本插件零外部依赖（仅需系统已安装 Node.js），将本仓库克隆到 Antigravity 的全局插件目录即可自动加载：

- **Windows (PowerShell)**：

```powershell
git clone https://github.com/miku394046/antigravity-vscode-chinese-pack.git "$env:USERPROFILE\.gemini\config\plugins\vscode-chinese-pack"
```

- **macOS / Linux**：

```bash
git clone https://github.com/miku394046/antigravity-vscode-chinese-pack.git ~/.gemini/config/plugins/vscode-chinese-pack
```

克隆完成后，在 Antigravity 的 **Customizations → Plugins** 中确认 `vscode-chinese-pack` 已启用，然后直接对话输入「应用 VS Code Antigravity 汉化」即可。

## 使用方式

直接在 Antigravity 对话中输入：

- **查看状态**：「检查 VS Code Antigravity 汉化状态」
- **应用/更新汉化**：「应用 VS Code Antigravity 汉化」（完成后在 VS Code 执行 `Ctrl+Shift+P` → `Developer: Reload Window`）
- **新增自定义翻译**：「把 "Settings" 的界面翻译改成 "偏好设置"」
- **恢复官方英文**：「还原 VS Code Antigravity 为官方英文原版」

也可在插件目录通过 CLI 手动操作：

```bash
node scripts/cli.js status
node scripts/cli.js apply
node scripts/cli.js restore
```

## 开源致谢

本项目基于 MIT 协议开源。Webview 核心词库（`lib/dict/zh-CN.json`、`lib/dict/official-plugin-descriptions.json`）与 React 安全 DOM 翻译引擎（`lib/i18n-runtime.js`）衍生自 MIT 协议开源项目 [yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese)。
