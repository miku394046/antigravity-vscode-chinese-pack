#!/usr/bin/env node
'use strict';

const patcher = require('../lib/patcher');

const args = process.argv.slice(2);
const cmd = args[0] || 'status';

let extDir;
let dataDir;
const positional = [];

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--path' && args[i + 1]) {
    extDir = args[++i];
  } else if (args[i].startsWith('--path=')) {
    extDir = args[i].slice('--path='.length);
  } else if (args[i] === '--data-dir' && args[i + 1]) {
    dataDir = args[++i];
  } else if (args[i].startsWith('--data-dir=')) {
    dataDir = args[i].slice('--data-dir='.length);
  } else {
    positional.push(args[i]);
  }
}

let result;
switch (cmd) {
  case 'status':
    result = patcher.getStatus({ extDir, dataDir });
    break;
  case 'apply':
  case 'install':
    result = patcher.applyPatch({ extDir, dataDir });
    break;
  case 'restore':
  case 'uninstall':
    result = patcher.restorePatch({ extDir });
    break;
  case 'custom-list':
    result = patcher.updateCustomDict({ action: 'list', extDir, dataDir });
    break;
  case 'custom-set':
    result = patcher.updateCustomDict({
      action: 'set',
      source: positional[0],
      target: positional[1],
      extDir,
      dataDir
    });
    break;
  case 'custom-del':
    result = patcher.updateCustomDict({
      action: 'delete',
      source: positional[0],
      extDir,
      dataDir
    });
    break;
  default:
    console.error('用法: node scripts/cli.js <status|apply|restore|custom-list|custom-set|custom-del> [--path <扩展目录>]');
    process.exit(1);
}

console.log(JSON.stringify(result, null, 2));
if (result && result.success === false) {
  process.exit(1);
}
