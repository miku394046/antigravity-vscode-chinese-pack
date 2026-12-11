'use strict';

/**
 * VS Code 版 Google Antigravity 扩展 (1.14.0 及兼容版本) 精准精修译文表
 * 覆盖 package.json 的描述、自定义编辑器、子菜单、全部命令、全部配置项以及原生通知弹窗。
 */
const VSCODE_STRINGS = {
  // 基本信息
  "Bring Google's agent-first development platform to Visual Studio Code.":
    '将 Google 以智能体为核心的开发平台引入 Visual Studio Code。',

  // 自定义编辑器 (Custom Editors)
  'Antigravity Artifact Viewer': 'Antigravity 产物文档查看器',
  'Antigravity Settings Viewer': 'Antigravity 设置查看器',

  // 子菜单 (Submenus)
  'More Actions...': '更多操作...',

  // 命令列表 (Commands - 完整覆盖 1.14.0 全部 40 条命令)
  'Show Third Party Notices': '显示第三方声明',
  'Open Changelog': '打开更新日志',
  'Reset Conversation State': '重置会话状态',
  'Add Selection to Chat': '将选中内容添加到对话',
  'Add to Antigravity Chat': '添加到 Antigravity 对话',
  'Add Terminal Selection or Output to Chat': '将终端选中内容或输出添加到对话',
  'New Conversation': '新建会话',
  'Toggle Chat Focus': '切换对话聚焦',
  'Focus Panel': '聚焦面板',
  'Focus Antigravity Panel': '聚焦 Antigravity 面板',
  'Accept Changes in All Files': '接受所有文件的更改',
  'Reject Changes in All Files': '拒绝所有文件的更改',
  'Accept All Changes': '接受所有更改',
  'Reject All Changes': '拒绝所有更改',
  'Accept Changes in Current File': '接受当前文件的更改',
  'Reject Changes in Current File': '拒绝当前文件的更改',
  'Accept Focused Change': '接受当前选中的更改',
  'Reject Focused Change': '拒绝当前选中的更改',
  'Toggle Inline Diff': '切换内联差异显示',
  'Open Settings': '打开设置',
  'Open Antigravity Settings': '打开 Antigravity 设置',
  'Sign In': '登录',
  'Sign Out': '退出登录',
  'Show Menu': '显示菜单',
  'Manage Data Sharing & Telemetry': '管理数据共享与遥测',
  'Provide Feedback': '提供反馈',
  'Download Logs for Support': '下载支持日志',
  'Add Comment to Chat': '将批注添加到对话',
  'Edit Comment': '编辑批注',
  'Delete Comment': '删除批注',
  'Save Comment': '保存批注',
  'Cancel Edit': '取消编辑',
  'Comment for Antigravity': '为 Antigravity 添加批注',
  'Find in Conversation': '在会话中查找',
  'Undo Inline Diff Change': '撤销内联差异更改',
  'Redo Inline Diff Change': '重做内联差异更改',
  'Cancel / Stop Generation': '取消 / 停止生成',
  'Search / Pick Conversation': '搜索 / 选择会话',
  'Toggle Model Selector': '切换模型选择器',
  'Select Previous Conversation': '选择上一个会话',
  'Select Next Conversation': '选择下一个会话',

  // 配置项描述 (Configuration Properties - 完整覆盖 1.14.0 及历史版本)
  'Keybinding scheme for Antigravity shortcuts in VS Code.':
    '在 VS Code 中使用的 Antigravity 快捷键方案。',
  'Use VS Code friendly shortcuts (Cmd+L / Ctrl+L for chat, Cmd+Shift+L for new conversation, Cmd+Shift+A for search) to avoid colliding with built-in IDE shortcuts.':
    '使用与 VS Code 内置快捷键兼容的组合键（Cmd+L / Ctrl+L 打开对话，Cmd+Shift+L 新建会话，Cmd+Shift+A 搜索），避免与内置快捷键冲突。',
  'Use standalone Antigravity chords (Ctrl+I / Cmd+I Focus Input or Add Selection, Ctrl+Shift+O / Cmd+Shift+O New Conversation, Ctrl+K / Cmd+K Conversation Picker in chat, Ctrl+, / Cmd+, Antigravity Settings, Ctrl+[/] / Cmd+[/] History Navigation). Replaces Go to Symbol in Editor (Ctrl+Shift+O / Cmd+Shift+O) and Trigger Suggest (Ctrl+I / Cmd+I), and rebinds VS Code Settings to Ctrl+Alt+, / Cmd+Option+,.':
    '使用 Antigravity 独立版快捷键（Ctrl+I / Cmd+I 聚焦输入框或添加选中内容，Ctrl+Shift+O / Cmd+Shift+O 新建会话，Ctrl+K / Cmd+K 在对话中选择会话，Ctrl+, / Cmd+, 打开 Antigravity 设置，Ctrl+[/] / Cmd+[/] 浏览历史）。将替换“转到编辑器中的符号”（Ctrl+Shift+O / Cmd+Shift+O）和“触发建议”（Ctrl+I / Cmd+I），并将 VS Code 设置改绑为 Ctrl+Alt+, / Cmd+Option+,。',
  'Port for the Antigravity background server (`agy --hub`). Leave at 0 to allocate an ephemeral port automatically.':
    'Antigravity 后台服务器（`agy --hub`）的端口号。保留为 0 将自动分配临时可用端口。',
  'Port for the Antigravity background server (`agy --hub`). Leave at 0 (recommended) to allocate an ephemeral port automatically. Each VS Code window spawns its own `agy` server, so prefer setting a fixed port in Workspace Settings rather than User Settings; if the configured port is already in use by another window or process, Antigravity automatically falls back to an available ephemeral port.':
    'Antigravity 后台服务器（`agy --hub`）的端口号。建议保持为 0 以自动分配临时端口。每个 VS Code 窗口都会启动独立的 `agy` 服务，如需固定端口请在“工作区设置”而非“用户设置”中配置；若配置的端口已被其他窗口或进程占用，Antigravity 会自动回退到可用的临时端口。',
  'Timeout in milliseconds to wait for the Antigravity backend language server to start up and pass health checks.':
    '等待 Antigravity 后台语言服务器启动并通过健康检查的超时时间（毫秒）。',
  'Interval in milliseconds between post-startup /healthz liveness probes (minimum 1000; 4x slower when the Antigravity view is hidden or unfocused). After 3 consecutive missed probes the backend is restarted automatically. Set to 0 to disable heartbeat probing.':
    '后台启动后执行 `/healthz` 存活探测的时间间隔（毫秒，最低 1000；当 Antigravity 视图隐藏或未聚焦时降低为 4 倍间隔）。连续 3 次探测失败将自动重启后台服务。设为 0 可禁用心跳探测。',
  'Interval in milliseconds between post-startup `/healthz` liveness probes of the Antigravity backend while the window is focused (4x longer when unfocused). Three consecutive missed probes mark the backend as hung; with `antigravity.autoRecover` on it is then restarted. Set to 0 to disable the heartbeat.':
    '窗口聚焦时对 Antigravity 后台执行 `/healthz` 存活探测的时间间隔（毫秒，失焦时延长为 4 倍）。连续 3 次探测失败将把后台标记为挂起；开启 `antigravity.autoRecover` 时会自动重启。设为 0 可禁用心跳探测。',
  'Automatically restart the Antigravity backend (`agy --hub`) when it stops unexpectedly mid-session, with bounded exponential backoff (at most 3 restarts per 10 minutes). When off, or once the restart budget is exhausted, the chat view shows an error with a manual retry button.':
    '当 Antigravity 后台（`agy --hub`）在会话中意外停止时自动重启，采用有界指数退避策略（每 10 分钟最多重启 3 次）。关闭此项或耗尽重启次数后，对话视图将显示带手动重试按钮的错误提示。',
  'Telemetry is now controlled by the **Enable Telemetry** switch in Antigravity Settings → Account ([open](command:antigravity.openTelemetrySettings)). This setting no longer has any effect beyond keeping extension usage metrics off if set to `false`.':
    '遥测现已由「Antigravity 设置 → 账户」中的 **启用遥测** 开关控制（[打开](command:antigravity.openTelemetrySettings)）。除设为 `false` 时会保持扩展使用指标关闭外，此设置不再具有其他效果。',
  'Enable sending client-side product telemetry and usage metrics to Google Cloudmill to help improve Antigravity.':
    '启用向 Google 发送客户端产品遥测与使用指标，以帮助改进 Antigravity。',
  'Enable inline diff decorations and CodeLenses. When disabled, falls back to opening changes in a side-by-side diff tab.':
    '启用内联代码差异装饰与 CodeLens。禁用后将回退为在并排对比标签页中打开更改。',
  'Auto-accept pending edits in background files when sending a new chat message.':
    '发送新对话消息时，自动接受后台文件中待处理的代码编辑。',
  'Auto-accept pending edits in background files when sending a new chat message. When off, nothing pending is accepted on your behalf: a review stays open across turns and later edits to the file add to it, and you are notified when reviews from earlier turns are still open.':
    '发送新对话消息时，自动接受后台文件中待处理的更改。关闭时不会代您自动接受：审查将在多轮对话间保持打开，后续对同一文件的编辑会合并进来，且当早期轮次的审查仍未处理时会通知您。',
  'Auto-accept pending edits in background files when starting a new or queued chat turn (non-cumulative review: only the latest turn\'s diff is kept on re-edited files). When off, reviews accumulate across turns: all modified files stay open until you accept or reject them, later edits to the same file merge into one cumulative diff, and you are notified when reviews from earlier turns remain open.':
    '开始新对话轮次或排队消息时，自动接受后台文件中待处理的编辑（非累积审查：重新编辑文件时仅保留最新一轮的差异）。关闭时审查会跨轮次累积：所有已修改文件保持打开直至您手动接受或拒绝，同一文件的后续修改将合并为一个累积差异，并在存在早期未处理审查时发出通知。',
  'Automatically open files in the editor when the agent proposes edits.':
    '当智能体提出代码修改建议时，自动在编辑器中打开对应文件。',
  'Enable leaving comments for the agent in editors and Git diff views (via the gutter \'+\' button, editor context menu, or keybinding).':
    '允许在编辑器与 Git 差异视图中为智能体添加批注（可通过行号旁“+”按钮、编辑器右键菜单或快捷键触发）。',
  'Path to a PEM-encoded CA certificate file (for example, a corporate TLS inspection root CA) trusted by the Antigravity extension and language server alongside system root certificates.':
    'PEM 编码的 CA 证书文件路径（例如企业 TLS 检查根证书），Antigravity 扩展与语言服务器将与系统根证书一并信任该证书。',
  'Base URL for CLI downloads (used for testing and internal overrides).':
    'CLI 工具下载的基础 URL（用于测试与内部覆盖）。',
  'Additional command line arguments passed to the language server.':
    '传递给语言服务器的额外命令行参数。',
  'Additional command line arguments passed to the language server. Only honored from User (or Remote machine) settings; values in Workspace or Folder settings are ignored.':
    '传递给语言服务器的额外命令行参数。仅在用户设置（或远程主机设置）中生效，工作区或文件夹设置中的值会被忽略。',
  'The release channel for this extension build':
    '此扩展构建版本的发布渠道',
  'Internal channel setting':
    '内部渠道设置',

  // 原生弹窗与操作按钮
  'Antigravity Backend v{version} is ready. Restart the agent server to apply the update.':
    'Antigravity 后台 v{version} 已就绪。重启智能体服务以应用更新。',
  'Restart Agent Server': '重启智能体服务',
  'Later': '稍后',
  'Reload Window': '重新加载窗口',
  'Turn Off Auto Save': '关闭自动保存',
  'Use Side-by-Side': '使用并排对比',
  "Don't Show Again": '不再提示',
  'Send anyway': '仍然发送',
  'VS Code keyboard shortcuts': 'VS Code 快捷键'
};

module.exports = { VSCODE_STRINGS };
