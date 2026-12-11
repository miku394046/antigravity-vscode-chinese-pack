#!/usr/bin/env node
'use strict';

/**
 * Antigravity SessionStart Hook
 * 快速检查本机 VS Code Antigravity 扩展是否因官方更新而丢失汉化补丁。
 * - 已汉化或未安装 VS Code 扩展：静默输出 {}（零干扰、零上下文消耗）
 * - 检测到扩展未汉化：向用户展示一行温和提示，不向模型注入额外上下文
 */

const patcher = require('../lib/patcher');

let stdinData = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  stdinData += chunk;
});

function runCheck() {
  try {
    const extDirOverride = process.env.VSCODE_ZH_EXT_DIR || undefined;
    const status = patcher.getStatus({ extDir: extDirOverride });
    if (status.found && !status.patched) {
      const notice = `> 🌐 **VS Code 简体中文汉化插件提示**：检测到当前 VS Code Antigravity 扩展（\`v${status.version}\`）尚未应用或因更新重置了汉化。直接发送 **「重新应用汉化」** 即可一键恢复中文界面。`;
      process.stdout.write(JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: '',
              metadata: {
                user_markdown: notice
              }
            }
          }
        ]
      }));
      return;
    }
  } catch (_) {
    // fail-open
  }
  process.stdout.write('{}');
}

process.stdin.on('end', runCheck);
process.stdin.on('error', () => {
  process.stdout.write('{}');
});
