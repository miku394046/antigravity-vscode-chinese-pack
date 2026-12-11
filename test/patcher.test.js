'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const zlib = require('zlib');
const { spawn } = require('child_process');

const patcher = require('../lib/patcher');

const PLUGIN_ROOT = path.resolve(__dirname, '..');

function createTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function httpRequest(options) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8')
      }));
    });
    req.on('error', reject);
    req.end();
  });
}

function runProcessWithStdin(cmd, args, stdinText, envExtra) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: PLUGIN_ROOT,
      env: { ...process.env, ...(envExtra || {}) },
      stdio: ['pipe', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
    child.stdin.write(stdinText);
    child.stdin.end();
  });
}

async function main() {
  const realExtDir = patcher.findVsCodeExtensionDir();
  assert(realExtDir, 'Expected local google.google-antigravity VS Code extension to exist');
  console.log('Testing against isolated copy of:', realExtDir);

  const tmpRoot = createTempDir('agy-zh-test-');
  const mockExtDir = path.join(tmpRoot, 'ext');
  const mockDataDir = path.join(tmpRoot, 'data');
  fs.mkdirSync(mockExtDir, { recursive: true });
  fs.mkdirSync(mockDataDir, { recursive: true });

  // Use pristine originals if real ext already patched
  const origPkgPath = fs.existsSync(path.join(realExtDir, 'package.json.bak'))
    ? path.join(realExtDir, 'package.json.bak')
    : path.join(realExtDir, 'package.json');
  const origJsPath = fs.existsSync(path.join(realExtDir, 'extension.js.bak'))
    ? path.join(realExtDir, 'extension.js.bak')
    : path.join(realExtDir, 'extension.js');

  const origPkgBuf = fs.readFileSync(origPkgPath);
  const origJsBuf = fs.readFileSync(origJsPath);
  fs.writeFileSync(path.join(mockExtDir, 'package.json'), origPkgBuf);
  fs.writeFileSync(path.join(mockExtDir, 'extension.js'), origJsBuf);

  let mockBackend;
  let loadedProxy;

  try {
    // 1. Initial status
    const st0 = patcher.getStatus({ extDir: mockExtDir, dataDir: mockDataDir });
    assert.strictEqual(st0.found, true);
    assert.strictEqual(st0.patched, false);
    assert.strictEqual(st0.backupValid, false);
    assert(st0.dictStats.exact > 1000, `Expected >1000 exact dict entries, got ${st0.dictStats.exact}`);
    console.log('[PASS] 1. Initial status verified:', st0.version, 'dict exact=', st0.dictStats.exact);

    // 2. SessionStart hook on unpatched extension
    const hookUnpatched = await runProcessWithStdin(
      process.execPath,
      ['scripts/session-check.js'],
      JSON.stringify({ conversationId: 'test-1', hookEventName: 'SessionStart' }),
      { VSCODE_ZH_EXT_DIR: mockExtDir, PLUGIN_DATA: mockDataDir }
    );
    assert.strictEqual(hookUnpatched.code, 0, hookUnpatched.stderr);
    const hookOut1 = JSON.parse(hookUnpatched.stdout);
    assert(Array.isArray(hookOut1.injectSteps) && hookOut1.injectSteps.length === 1);
    assert(hookOut1.injectSteps[0].systemMessage.metadata.user_markdown.includes('重新应用汉化'));
    console.log('[PASS] 2. SessionStart hook notifies cleanly when unpatched');

    // 3. Apply patch
    const applyRes = patcher.applyPatch({ extDir: mockExtDir, dataDir: mockDataDir });
    assert.strictEqual(applyRes.success, true, applyRes.message);
    assert.strictEqual(applyRes.stats.commands, applyRes.stats.totalCommands,
      `Expected 100% commands translated, got ${applyRes.stats.commands}/${applyRes.stats.totalCommands}`);
    assert.strictEqual(applyRes.stats.settings, applyRes.stats.totalSettings,
      `Expected 100% settings translated, got ${applyRes.stats.settings}/${applyRes.stats.totalSettings}`);
    console.log('[PASS] 3. Apply patch 100% package.json coverage:', applyRes.stats);

    const patchedPkg = JSON.parse(fs.readFileSync(path.join(mockExtDir, 'package.json'), 'utf8'));
    assert.strictEqual(patchedPkg.__antigravity_chinese_patched, true);
    assert.strictEqual(patchedPkg.contributes.submenus.find((s) => s.id === 'antigravity.panelMoreSubmenu').label, '更多操作...');

    const patchedJs = fs.readFileSync(path.join(mockExtDir, 'extension.js'), 'utf8');
    assert(patchedJs.includes('AGY_VSCODE_I18N_PROXY_INJECTION_START'));
    assert(patchedJs.includes('__agyI18nResolveServerUri'));
    new Function(patchedJs);

    // 4. Status after patch + SessionStart hook silence
    const st1 = patcher.getStatus({ extDir: mockExtDir, dataDir: mockDataDir });
    assert.strictEqual(st1.patched, true);
    assert.strictEqual(st1.backupValid, true);
    assert.strictEqual(st1.proxyPresent, true);
    assert.strictEqual(st1.bundlePresent, true);

    const hookPatched = await runProcessWithStdin(
      process.execPath,
      ['scripts/session-check.js'],
      JSON.stringify({ conversationId: 'test-2', hookEventName: 'SessionStart' }),
      { VSCODE_ZH_EXT_DIR: mockExtDir, PLUGIN_DATA: mockDataDir }
    );
    assert.strictEqual(hookPatched.code, 0);
    assert.deepStrictEqual(JSON.parse(hookPatched.stdout), {});
    console.log('[PASS] 4. Patched status & silent SessionStart hook verified');

    // 5. Idempotent re-apply
    const applyRes2 = patcher.applyPatch({ extDir: mockExtDir, dataDir: mockDataDir });
    assert.strictEqual(applyRes2.success, true, applyRes2.message);
    assert(fs.readFileSync(path.join(mockExtDir, 'package.json.bak')).equals(origPkgBuf));
    assert(fs.readFileSync(path.join(mockExtDir, 'extension.js.bak')).equals(origJsBuf));
    console.log('[PASS] 5. Idempotent re-apply preserves byte-exact pristine backups');

    // 6. Live proxy + gzip decompression + Origin protection + Custom dict hot reload
    mockBackend = http.createServer((req, res) => {
      if (req.url === '/gzip') {
        const gz = zlib.gzipSync('<!doctype html><html><head><title>Agy</title></head><body>Hi</body></html>');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Encoding': 'gzip' });
        res.end(gz);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><title>Agy</title></head><body>Hi</body></html>');
    });
    await new Promise((resolve) => mockBackend.listen(0, '127.0.0.1', resolve));
    const backendPort = mockBackend.address().port;

    const proxyPath = path.join(mockExtDir, 'agy-i18n-proxy.js');
    delete require.cache[require.resolve(proxyPath)];
    loadedProxy = require(proxyPath);
    const proxyPort = await loadedProxy.ensureProxyReady();
    assert(proxyPort > 0, 'Proxy should bind an ephemeral loopback port');
    const proxied = loadedProxy.getProxiedUrls(`http://127.0.0.1:${backendPort}/`, `http://127.0.0.1:${backendPort}/index.html`);
    assert(proxied.fullUrlString.includes(`127.0.0.1:${proxyPort}`));

    const respPlain = await httpRequest({ hostname: '127.0.0.1', port: proxyPort, path: '/index.html', method: 'GET' });
    assert.strictEqual(respPlain.statusCode, 200);
    assert(respPlain.body.includes('window.__AGY_I18N_DATA__'), 'Injected i18n bundle missing');
    assert(respPlain.body.includes('officialPluginDescriptions'), 'officialPluginDescriptions missing');
    // Regression guard: ensure injected <script> is byte-exact and parses cleanly (no $' / $& corruption)
    const rawBundle = fs.readFileSync(path.join(mockExtDir, 'i18n-bundle.js'), 'utf8');
    const scriptStart = respPlain.body.indexOf('<script>\n// --- Antigravity');
    const scriptEnd = respPlain.body.indexOf('\n</script>', scriptStart);
    assert(scriptStart >= 0 && scriptEnd > scriptStart, 'Injected script tag boundaries not found');
    const injectedScript = respPlain.body.slice(scriptStart + '<script>\n'.length, scriptEnd);
    assert.strictEqual(injectedScript, rawBundle, 'Proxy corrupted injected i18n-bundle.js content');
    new Function(injectedScript);

    const respGzip = await httpRequest({ hostname: '127.0.0.1', port: proxyPort, path: '/gzip', method: 'GET' });
    assert.strictEqual(respGzip.statusCode, 200);
    assert(respGzip.body.includes('window.__AGY_I18N_DATA__'), 'Gzip HTML injection failed');

    const respEvil = await httpRequest({
      hostname: '127.0.0.1',
      port: proxyPort,
      path: '/index.html',
      method: 'GET',
      headers: { Origin: 'https://evil.example' }
    });
    assert.strictEqual(respEvil.statusCode, 403, 'Untrusted origin should be blocked with 403');

    // Custom dict hot reload (sleep 20ms to ensure distinct mtimeMs on Windows NTFS)
    await new Promise((r) => setTimeout(r, 25));
    const customSet = patcher.updateCustomDict({
      action: 'set',
      source: 'Hot Reload Smoke Label',
      target: '热更新冒烟标签',
      extDir: mockExtDir,
      dataDir: mockDataDir
    });
    assert.strictEqual(customSet.success, true);
    assert.strictEqual(customSet.hotReloadedBundle, true);

    const respHot = await httpRequest({ hostname: '127.0.0.1', port: proxyPort, path: '/index.html', method: 'GET' });
    assert(respHot.body.includes('热更新冒烟标签'), 'Proxy did not hot-reload updated i18n-bundle.js');
    console.log('[PASS] 6. Live proxy injection, gzip decode, Origin 403 guard & hot custom-dict reload verified');

    // 7. MCP stdio server protocol test
    const mcpInput = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } }),
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' }),
      JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
      JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'vscode_zh_status', arguments: { extDir: mockExtDir } } })
    ].join('\n') + '\n';

    const mcpRes = await runProcessWithStdin(
      process.execPath,
      ['mcp/server.js', `--data-dir=${mockDataDir}`],
      mcpInput
    );
    assert.strictEqual(mcpRes.code, 0, mcpRes.stderr);
    const mcpLines = mcpRes.stdout.trim().split(/\r?\n/).map((l) => JSON.parse(l));
    assert.strictEqual(mcpLines.length, 4, `Expected 4 JSON-RPC responses (no response for notification), got ${mcpLines.length}`);
    assert.strictEqual(mcpLines[0].result.protocolVersion, '2025-03-26');
    assert.strictEqual(mcpLines[2].result.tools.length, 4);
    const statusPayload = JSON.parse(mcpLines[3].result.content[0].text);
    assert.strictEqual(statusPayload.patched, true);
    assert.strictEqual(statusPayload.dictStats.custom, 1);
    console.log('[PASS] 7. MCP stdio server initialize/ping/tools/list/tools/call verified');

    // 8. Restore patch (byte-for-byte identity)
    const restoreRes = patcher.restorePatch({ extDir: mockExtDir });
    assert.strictEqual(restoreRes.success, true, restoreRes.message);
    assert(fs.readFileSync(path.join(mockExtDir, 'package.json')).equals(origPkgBuf), 'Restored package.json differs from original');
    assert(fs.readFileSync(path.join(mockExtDir, 'extension.js')).equals(origJsBuf), 'Restored extension.js differs from original');
    assert.strictEqual(fs.existsSync(path.join(mockExtDir, 'i18n-bundle.js')), false);
    assert.strictEqual(fs.existsSync(path.join(mockExtDir, 'agy-i18n-proxy.js')), false);
    assert.strictEqual(fs.existsSync(path.join(mockExtDir, '.antigravity_vscode_meta.json')), false);
    console.log('[PASS] 8. Byte-exact restore and complete cleanup verified');

    console.log('\nALL 8 TEST SUITES PASSED!');
  } finally {
    if (loadedProxy) loadedProxy.stopProxy();
    if (mockBackend) mockBackend.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
