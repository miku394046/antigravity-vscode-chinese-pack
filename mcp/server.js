#!/usr/bin/env node
'use strict';

/**
 * Zero-dependency MCP stdio server for Antigravity plugin: vscode-chinese-pack
 * Implements JSON-RPC 2.0 over newline-delimited JSON (MCP stdio transport).
 */

const readline = require('readline');
const patcher = require('../lib/patcher');

const SERVER_INFO = {
  name: 'vscode-chinese-pack',
  version: '1.0.0'
};

function parseDataDirArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--data-dir=')) {
      return arg.slice('--data-dir='.length);
    }
    if (arg === '--data-dir' && argv[i + 1]) {
      return argv[i + 1];
    }
  }
  return process.env.PLUGIN_DATA || undefined;
}

const DATA_DIR = parseDataDirArg(process.argv.slice(2));

const TOOLS = [
  {
    name: 'vscode_zh_status',
    description: '检查本机 VS Code 版 Google Antigravity 扩展的安装路径、版本、汉化状态、原版备份完整性以及词库统计。',
    inputSchema: {
      type: 'object',
      properties: {
        extDir: {
          type: 'string',
          description: '可选：自定义 VS Code Antigravity 扩展目录路径，留空则自动探测。'
        }
      }
    }
  },
  {
    name: 'vscode_zh_apply',
    description: '为 VS Code 版 Google Antigravity 扩展原子化应用（或更新）简体中文全量汉化，包括菜单/命令/设置、原生弹窗以及 Webview 本地反向代理翻译引擎。首次运行会自动保留纯净官方原版备份。',
    inputSchema: {
      type: 'object',
      properties: {
        extDir: {
          type: 'string',
          description: '可选：自定义 VS Code Antigravity 扩展目录路径，留空则自动探测。'
        }
      }
    }
  },
  {
    name: 'vscode_zh_restore',
    description: '将 VS Code 版 Google Antigravity 扩展从已校验的纯净备份无损还原为官方英文原版，并清理注入文件。',
    inputSchema: {
      type: 'object',
      properties: {
        extDir: {
          type: 'string',
          description: '可选：自定义 VS Code Antigravity 扩展目录路径，留空则自动探测。'
        }
      }
    }
  },
  {
    name: 'vscode_zh_custom_dict',
    description: '管理用户自定义界面翻译词条（查看、新增/修改、删除或清空），修改后自动热更新已汉化扩展的 Webview 翻译包。',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'set', 'delete', 'clear'],
          description: '操作类型：list 查看全部、set 新增/修改、delete 删除单条、clear 清空。'
        },
        source: {
          type: 'string',
          description: '待翻译或待删除的英文 UI 原文（action 为 set/delete 时使用）。'
        },
        target: {
          type: 'string',
          description: '对应的简体中文译文（action 为 set 时使用）。'
        },
        entries: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: '批量设置的英文->中文键值映射（action 为 set 时可选，优先级高于单个 source/target）。'
        },
        extDir: {
          type: 'string',
          description: '可选：自定义 VS Code Antigravity 扩展目录路径。'
        }
      },
      required: ['action']
    }
  }
];

function sendMessage(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function sendResult(id, result) {
  sendMessage({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  sendMessage({ jsonrpc: '2.0', id, error: { code, message } });
}

function handleToolCall(name, args) {
  const safeArgs = args && typeof args === 'object' ? args : {};
  let output;
  let isError = false;

  switch (name) {
    case 'vscode_zh_status':
      output = patcher.getStatus({ extDir: safeArgs.extDir, dataDir: DATA_DIR });
      break;
    case 'vscode_zh_apply':
      output = patcher.applyPatch({ extDir: safeArgs.extDir, dataDir: DATA_DIR });
      isError = !output.success;
      break;
    case 'vscode_zh_restore':
      output = patcher.restorePatch({ extDir: safeArgs.extDir });
      isError = !output.success;
      break;
    case 'vscode_zh_custom_dict':
      output = patcher.updateCustomDict({
        action: safeArgs.action,
        source: safeArgs.source,
        target: safeArgs.target,
        entries: safeArgs.entries,
        extDir: safeArgs.extDir,
        dataDir: DATA_DIR
      });
      isError = !output.success;
      break;
    default:
      return {
        isError: true,
        content: [{ type: 'text', text: `未知工具: ${name}` }]
      };
  }

  return {
    isError,
    content: [{ type: 'text', text: JSON.stringify(output, null, 2) }]
  };
}

function handleRequest(req) {
  if (!req || typeof req !== 'object') return;
  const hasId = Object.prototype.hasOwnProperty.call(req, 'id') && req.id !== undefined;
  const method = req.method;

  // Notifications have no id and must not receive a response
  if (!hasId) return;

  try {
    if (method === 'initialize') {
      const clientVersion = req.params && typeof req.params.protocolVersion === 'string'
        ? req.params.protocolVersion
        : '2024-11-05';
      sendResult(req.id, {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      });
      return;
    }

    if (method === 'ping') {
      sendResult(req.id, {});
      return;
    }

    if (method === 'tools/list') {
      sendResult(req.id, { tools: TOOLS });
      return;
    }

    if (method === 'tools/call') {
      const toolName = req.params && req.params.name;
      const toolArgs = req.params && req.params.arguments;
      if (!toolName) {
        sendError(req.id, -32602, 'Missing tool name');
        return;
      }
      sendResult(req.id, handleToolCall(toolName, toolArgs));
      return;
    }

    sendError(req.id, -32601, `Method not found: ${method}`);
  } catch (err) {
    sendError(req.id, -32603, err && err.message ? err.message : String(err));
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    sendError(null, -32700, 'Parse error');
    return;
  }
  handleRequest(parsed);
});
