'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const { VSCODE_STRINGS } = require('./vscode-strings');
const { getProxySource } = require('./proxy-template');
const { installOfficialPluginDescriptionSourceCheck } = require('./official-plugin-check');

const PLUGIN_ROOT = path.resolve(__dirname, '..');
const PLUGIN_MANIFEST_PATH = path.join(PLUGIN_ROOT, 'plugin.json');
const DICT_PATH = path.join(__dirname, 'dict', 'zh-CN.json');
const OFFICIAL_PLUGINS_PATH = path.join(__dirname, 'dict', 'official-plugin-descriptions.json');
const RUNTIME_PATH = path.join(__dirname, 'i18n-runtime.js');

const INJECTION_MARKER = 'AGY_VSCODE_I18N_PROXY_INJECTION';

function getPluginVersion() {
  try {
    return JSON.parse(fs.readFileSync(PLUGIN_MANIFEST_PATH, 'utf8')).version || '1.0.0';
  } catch (_) {
    return '1.0.0';
  }
}

function getDataDir(customDataDir) {
  if (customDataDir) return customDataDir;
  if (process.env.PLUGIN_DATA) return process.env.PLUGIN_DATA;
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'vscode-chinese-pack');
}

function getCustomDictPath(customDataDir) {
  return path.join(getDataDir(customDataDir), 'custom-dict.json');
}

function loadCustomDict(customDataDir) {
  const file = getCustomDictPath(customDataDir);
  if (!fs.existsSync(file)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
        clean[k] = v;
      }
    }
    return clean;
  } catch (_) {
    return {};
  }
}

function saveCustomDict(entries, customDataDir) {
  const dir = getDataDir(customDataDir);
  fs.mkdirSync(dir, { recursive: true });
  const file = getCustomDictPath(customDataDir);
  const tmp = file + '.tmp-' + crypto.randomBytes(6).toString('hex');
  try {
    fs.writeFileSync(tmp, JSON.stringify(entries, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, file);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
  return file;
}

function findVsCodeExtensionDir(customDir) {
  function readExtension(dir) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      if (pkg.name !== 'google-antigravity' || (pkg.publisher && pkg.publisher !== 'google')) {
        return null;
      }
      return { dir, version: String(pkg.version || '0.0.0') };
    } catch (_) {
      return null;
    }
  }

  if (customDir !== undefined && customDir !== null && String(customDir).trim() !== '') {
    return readExtension(customDir) ? path.resolve(customDir) : null;
  }

  const home = os.homedir();
  const extensionRoots = [
    path.join(home, '.vscode', 'extensions'),
    path.join(home, '.vscode-insiders', 'extensions')
  ];
  if (os.platform() === 'linux') {
    extensionRoots.push(path.join(home, '.vscode-server', 'extensions'));
  }

  for (const extBase of extensionRoots) {
    let entries;
    try {
      entries = fs.readdirSync(extBase);
    } catch (_) {
      continue;
    }
    const matches = entries
      .filter((e) => e.startsWith('google.google-antigravity-'))
      .map((e) => readExtension(path.join(extBase, e)))
      .filter(Boolean);
    if (matches.length === 0) continue;

    matches.sort((a, b) => {
      const [aCore, aPre] = a.version.split(/-(.*)/);
      const [bCore, bPre] = b.version.split(/-(.*)/);
      return aCore.localeCompare(bCore, 'en', { numeric: true }) ||
        (aPre === bPre ? 0 : aPre === undefined ? 1 : bPre === undefined ? -1 : aPre.localeCompare(bPre, 'en', { numeric: true }));
    });
    return matches[matches.length - 1].dir;
  }
  return null;
}

function isInjectedJs(content) {
  return typeof content === 'string' && content.includes(INJECTION_MARKER);
}

function isVsCodeExtensionPatched(extDir) {
  if (!extDir) return false;
  const pkgPath = path.join(extDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (Boolean(pkg.__antigravity_chinese_patched)) return true;
    } catch (_) {}
  }
  const extJsPath = path.join(extDir, 'extension.js');
  if (fs.existsSync(extJsPath)) {
    try {
      if (isInjectedJs(fs.readFileSync(extJsPath, 'utf8'))) return true;
    } catch (_) {}
  }
  return false;
}

function loadBaseDict() {
  if (!fs.existsSync(DICT_PATH)) return { exact: {}, patterns: [] };
  return JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));
}

function loadOfficialPluginDescriptions() {
  if (!fs.existsSync(OFFICIAL_PLUGINS_PATH)) return {};
  return JSON.parse(fs.readFileSync(OFFICIAL_PLUGINS_PATH, 'utf8'));
}

function getMergedStringMap(customDataDir) {
  const map = { ...VSCODE_STRINGS };
  try {
    const baseDict = loadBaseDict();
    if (baseDict && baseDict.exact) {
      for (const [k, v] of Object.entries(baseDict.exact)) {
        if (k && !map[k] && typeof v === 'string') {
          map[k] = v;
        }
      }
    }
  } catch (_) {}
  const custom = loadCustomDict(customDataDir);
  Object.assign(map, custom);
  return map;
}

function buildI18nBundleScript(customDataDir) {
  const dict = loadBaseDict();
  const custom = loadCustomDict(customDataDir);
  if (!dict.exact || typeof dict.exact !== 'object') dict.exact = {};
  for (const [k, v] of Object.entries(VSCODE_STRINGS)) {
    if (k && !dict.exact[k] && typeof v === 'string') {
      dict.exact[k] = v;
    }
  }
  Object.assign(dict.exact, custom);

  const officialDescs = loadOfficialPluginDescriptions();
  const runtimeContent = fs.existsSync(RUNTIME_PATH) ? fs.readFileSync(RUNTIME_PATH, 'utf8') : '';
  const sourceCheckCall = `(${installOfficialPluginDescriptionSourceCheck.toString()})(${JSON.stringify(officialDescs)});`;

  const script = `// --- Antigravity VS Code Webview i18n Bundle (vscode-chinese-pack v${getPluginVersion()}) ---
(function() {
  try {
    var data = ${JSON.stringify(dict).replace(/<\/script/gi, '<\\/script')};
    data.officialPluginDescriptions = ${JSON.stringify(officialDescs).replace(/<\/script/gi, '<\\/script')};
    window.__AGY_I18N_DATA__ = data;
    try { ${sourceCheckCall} } catch (_) {}
    ${runtimeContent}
  } catch(e) {
    console.error('[AGY-i18n] Runtime Injection Error:', e);
  }
})();
`;
  // 内存语法门禁
  new Function(script);
  return script;
}

function buildPatchedExtensionJs(content, customDataDir) {
  const map = getMergedStringMap(customDataDir);

  content = content.replace(
    /([,{]\s*)(label|title|subtitle|buttonLabel|tooltip|placeHolder)(\s*:\s*)("(?:\\.|[^"\\])*")/g,
    (whole, prefix, field, colon, literal) => {
      let text;
      try { text = JSON.parse(literal); } catch (_) { return whole; }
      const icon = text.match(/^(\$\([a-z0-9~-]+\)\s+)(.+)$/i);
      const translated = map[icon ? icon[2] : text];
      if (typeof translated !== 'string' || !translated) return whole;
      return prefix + field + colon + JSON.stringify((icon ? icon[1] : '') + translated);
    }
  );

  const nativeTexts = {};
  content = content.replace(
    /(\b[A-Za-z_$][\w$]*\.window)\.(showInformationMessage|showWarningMessage|showErrorMessage)\(\s*("(?:\\.|[^"\\])*")/g,
    (whole, host, method, literal) => {
      let text;
      try { text = JSON.parse(literal); } catch (_) { return whole; }
      if (typeof map[text] !== 'string' || !map[text]) return whole;
      nativeTexts[text] = map[text];
      return `__agyI18nMessage(${host}, ${JSON.stringify(method)}, ${literal}`;
    }
  );

  const updateText = map['Antigravity Backend v{version} is ready. Restart the agent server to apply the update.'];
  if (updateText) {
    content = content.replace(
      /(\b[A-Za-z_$][\w$]*\.window)\.showInformationMessage\(\s*([A-Za-z_$][\w$]*)\s*,(\s*(?:\/\/[^\r\n]*\r?\n\s*)?)"Restart Agent Server"/g,
      (whole, host, message, spacing) => {
        nativeTexts['Restart Agent Server'] = map['Restart Agent Server'];
        nativeTexts.Later = map.Later;
        const replacement = JSON.stringify(updateText.replace('{version}', '$1'));
        return `__agyI18nMessage(${host}, "showInformationMessage", ${message}.replace(/^Antigravity Backend v([0-9A-Za-z][0-9A-Za-z.+-]*) is ready\\. Restart the agent server to apply the update\\.$/, ${replacement}),${spacing}"Restart Agent Server"`;
      }
    );
  }

  content = content.replace(
    /(\.(?:setStatusBarMessage|notifyMessage)\(\s*)("(?:\\.|[^"\\])*")/g,
    (whole, prefix, literal) => {
      let text;
      try { text = JSON.parse(literal); } catch (_) { return whole; }
      const translated = map[text];
      return typeof translated === 'string' && translated ? prefix + JSON.stringify(translated) : whole;
    }
  );

  const sigRegex = /renderWebviewHtml\s*\(\s*([a-zA-Z0-9_$]+)\s*,\s*([a-zA-Z0-9_$]+)\s*,\s*([a-zA-Z0-9_$]+)\s*,\s*([a-zA-Z0-9_$]+)\s*\)\s*\{/;
  const sigMatch = content.match(sigRegex);
  if (!sigMatch) {
    throw new Error('未在 extension.js 中匹配到 renderWebviewHtml 签名，可能上游扩展架构已发生变化');
  }

  const [matchedSignature, , paramServerUrl, paramFullUrl] = sigMatch;

  const proxyRequireHeader = `// --- AGY_VSCODE_I18N_PROXY_INJECTION_START ---
let __agyI18nProxy = null;
let __agyI18nWebviewHost = 'local';
try {
  const vscode = require('vscode');
  if (vscode.env?.remoteName === 'ssh-remote') {
    __agyI18nWebviewHost = 'upstream';
    const kind = vscode.extensions.getExtension('google.google-antigravity')?.extensionKind;
    if (kind === vscode.ExtensionKind.Workspace) __agyI18nWebviewHost = 'ssh';
    else if (kind === vscode.ExtensionKind.UI) __agyI18nWebviewHost = 'local';
  }
} catch (_) {}
if (__agyI18nWebviewHost === 'local') {
  try { __agyI18nProxy = require('./agy-i18n-proxy.js'); } catch (_) {}
}
async function __agyI18nResolveServerUri(vscode, backendUrl) {
  if (__agyI18nWebviewHost === 'ssh') {
    try {
      __agyI18nProxy ||= require('./agy-i18n-proxy.js');
      const forwarded = await __agyI18nProxy.resolveRemoteUri(vscode, backendUrl);
      if (forwarded) return forwarded;
    } catch (_) {}
  }
  return vscode.env.asExternalUri(vscode.Uri.parse(backendUrl));
}
// --- AGY_VSCODE_I18N_PROXY_INJECTION_END ---
`;

  let nativeMessageHeader = '';
  if (Object.keys(nativeTexts).length) {
    for (const action of ['Reload Window', 'Turn Off Auto Save', 'Use Side-by-Side', "Don't Show Again", 'Send anyway']) {
      if (map[action]) nativeTexts[action] = map[action];
    }
    nativeMessageHeader = `const __agyNativeTexts = Object.assign(Object.create(null), ${JSON.stringify(nativeTexts)});
function __agyI18nMessage(host, method, message, ...items) {
  const shown = items.map(item => typeof item === 'string' && __agyNativeTexts[item]
    ? { title: __agyNativeTexts[item] } : item);
  return host[method](__agyNativeTexts[message] || message, ...shown).then(selected => {
    const index = shown.indexOf(selected);
    return index < 0 ? selected : items[index];
  });
}
`;
  }

  const interceptionCode = `${matchedSignature}\n` +
`        // --- AGY_VSCODE_I18N_INTERCEPT_START ---
        if (__agyI18nWebviewHost === 'local') try {
          if (!__agyI18nProxy) {
            __agyI18nProxy = require('./agy-i18n-proxy.js');
          }
          if (__agyI18nProxy && typeof __agyI18nProxy.getProxiedUrls === 'function') {
            const __proxied = __agyI18nProxy.getProxiedUrls(${paramServerUrl}, ${paramFullUrl});
            ${paramServerUrl} = __proxied.serverUrl;
            ${paramFullUrl} = __proxied.fullUrlString;
          }
        } catch (_) {}
        // --- AGY_VSCODE_I18N_INTERCEPT_END ---
`;

  let body = content.replace(matchedSignature, () => interceptionCode);
  const serverResolver = /(\beffectiveUrl\s*:\s*[$\w]+\(\s*await\s+[$\w]+\(\s*)([$\w]+)\.env\.asExternalUri\(\s*\2\.Uri\.parse\(\s*([$\w]+)\s*\)\s*\)(?=\s*\)\s*\)\.toString\(\))/g;
  if ([...body.matchAll(serverResolver)].length === 1) {
    body = body.replace(serverResolver, '$1__agyI18nResolveServerUri($2, $3)');
  }

  content = proxyRequireHeader + nativeMessageHeader + body;
  if (/^(?:\s|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*(['"])use strict\1\s*;/.test(body)) {
    content = '"use strict";\n' + content;
  }

  new Function(content);
  return content;
}

function commitFiles(files) {
  const originals = new Map([...files.keys()].map((file) => [
    file,
    fs.existsSync(file) ? fs.readFileSync(file) : null
  ]));
  const changed = [];

  function replace(file, content) {
    if (content === null) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
      return;
    }
    const temporary = file + '.tmp-' + crypto.randomBytes(8).toString('hex');
    try {
      fs.writeFileSync(temporary, content);
      fs.renameSync(temporary, file);
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    }
  }

  try {
    for (const [file, content] of files) {
      replace(file, content);
      changed.push(file);
    }
  } catch (err) {
    const failures = [];
    for (const file of changed.reverse()) {
      try {
        replace(file, originals.get(file));
      } catch (_) {
        failures.push(path.basename(file));
      }
    }
    if (failures.length) {
      err.message += '; 回滚失败，请保留备份并检查: ' + failures.join(', ');
    }
    throw err;
  }
}

function getPristineJs(extDir) {
  const current = fs.readFileSync(path.join(extDir, 'extension.js'), 'utf8');
  if (!isInjectedJs(current)) return current;
  const bakPath = path.join(extDir, 'extension.js.bak');
  if (!fs.existsSync(bakPath)) {
    throw new Error('extension.js 已打补丁但缺少纯净备份 extension.js.bak');
  }
  const backup = fs.readFileSync(bakPath, 'utf8');
  if (isInjectedJs(backup)) {
    throw new Error('extension.js.bak 已被补丁污染，拒绝继续操作');
  }
  const currentPkg = JSON.parse(fs.readFileSync(path.join(extDir, 'package.json'), 'utf8'));
  const backupPkg = JSON.parse(fs.readFileSync(path.join(extDir, 'package.json.bak'), 'utf8'));
  if (currentPkg.version !== backupPkg.version) {
    throw new Error(`扩展版本 (${currentPkg.version}) 与备份版本 (${backupPkg.version}) 不一致，拒绝覆盖`);
  }
  return backup;
}

function translatePackageJson(pkg, map) {
  const stats = { commands: 0, totalCommands: 0, settings: 0, totalSettings: 0, submenus: 0, editors: 0 };

  if (pkg.description && map[pkg.description]) {
    pkg.description = map[pkg.description];
  }

  if (pkg.contributes) {
    if (Array.isArray(pkg.contributes.customEditors)) {
      for (const ed of pkg.contributes.customEditors) {
        if (ed.displayName && map[ed.displayName]) {
          ed.displayName = map[ed.displayName];
          stats.editors++;
        }
      }
    }

    if (Array.isArray(pkg.contributes.submenus)) {
      for (const sub of pkg.contributes.submenus) {
        if (sub.label && map[sub.label]) {
          sub.label = map[sub.label];
          stats.submenus++;
        }
      }
    }

    if (Array.isArray(pkg.contributes.commands)) {
      stats.totalCommands = pkg.contributes.commands.length;
      for (const cmd of pkg.contributes.commands) {
        if (cmd.title && map[cmd.title]) {
          cmd.title = map[cmd.title];
          stats.commands++;
        }
      }
    }

    if (pkg.contributes.configuration && pkg.contributes.configuration.properties) {
      const props = Object.values(pkg.contributes.configuration.properties);
      stats.totalSettings = props.length;
      for (const prop of props) {
        let translatedAny = false;
        for (const field of ['description', 'deprecationMessage', 'markdownDeprecationMessage']) {
          if (prop[field] && map[prop[field]]) {
            prop[field] = map[prop[field]];
            translatedAny = true;
          }
        }
        for (const field of ['enumDescriptions', 'markdownEnumDescriptions']) {
          if (Array.isArray(prop[field])) {
            prop[field] = prop[field].map((text) => {
              if (typeof map[text] === 'string') {
                translatedAny = true;
                return map[text];
              }
              return text;
            });
          }
        }
        if (translatedAny) stats.settings++;
      }
    }
  }

  return stats;
}

function getStatus(options = {}) {
  const extDir = findVsCodeExtensionDir(options.extDir);
  const customDict = loadCustomDict(options.dataDir);
  const baseDict = loadBaseDict();
  const baseExactCount = baseDict && baseDict.exact ? Object.keys(baseDict.exact).length : 0;
  const basePatternCount = (baseDict.patterns ? baseDict.patterns.length : 0) + (baseDict.rules ? baseDict.rules.length : 0);

  if (!extDir) {
    return {
      found: false,
      extDir: null,
      version: null,
      patched: false,
      backupValid: false,
      pluginVersion: getPluginVersion(),
      dictStats: { exact: baseExactCount, patterns: basePatternCount, custom: Object.keys(customDict).length },
      customDictPath: getCustomDictPath(options.dataDir)
    };
  }

  const pkgPath = path.join(extDir, 'package.json');
  const pkgBakPath = path.join(extDir, 'package.json.bak');
  const jsBakPath = path.join(extDir, 'extension.js.bak');
  const proxyPath = path.join(extDir, 'agy-i18n-proxy.js');
  const bundlePath = path.join(extDir, 'i18n-bundle.js');

  let version = null;
  let patchedByVersion = null;
  let patched = false;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    version = pkg.version || null;
    patchedByVersion = pkg.__antigravity_chinese_version || null;
    patched = isVsCodeExtensionPatched(extDir);
  } catch (_) {}

  let backupValid = false;
  if (fs.existsSync(pkgBakPath) && fs.existsSync(jsBakPath)) {
    try {
      const bakPkg = JSON.parse(fs.readFileSync(pkgBakPath, 'utf8'));
      const bakJs = fs.readFileSync(jsBakPath, 'utf8');
      backupValid = !bakPkg.__antigravity_chinese_patched && bakPkg.version === version && !isInjectedJs(bakJs);
    } catch (_) {}
  }

  return {
    found: true,
    extDir,
    version,
    patched,
    patchedByVersion,
    backupValid,
    proxyPresent: fs.existsSync(proxyPath),
    bundlePresent: fs.existsSync(bundlePath),
    pluginVersion: getPluginVersion(),
    dictStats: { exact: baseExactCount, patterns: basePatternCount, custom: Object.keys(customDict).length },
    customDictPath: getCustomDictPath(options.dataDir)
  };
}

function applyPatch(options = {}) {
  const extDir = findVsCodeExtensionDir(options.extDir);
  if (!extDir) {
    return {
      success: false,
      message: '未检测到 VS Code 版 Google Antigravity 扩展（google.google-antigravity-*）。请确认已安装扩展，或传入 extDir 指定路径。'
    };
  }

  const pkgPath = path.join(extDir, 'package.json');
  const bakPath = path.join(extDir, 'package.json.bak');
  const metaPath = path.join(extDir, '.antigravity_vscode_meta.json');

  try {
    const currentRaw = fs.readFileSync(pkgPath, 'utf8');
    const currentPkg = JSON.parse(currentRaw);
    const sourceRaw = currentPkg.__antigravity_chinese_patched
      ? fs.readFileSync(bakPath, 'utf8')
      : currentRaw;
    const pkg = JSON.parse(sourceRaw);

    if (pkg.__antigravity_chinese_patched || pkg.version !== currentPkg.version) {
      throw new Error('package.json 纯净备份污染或版本不一致，拒绝覆盖当前扩展');
    }

    const sourceJs = getPristineJs(extDir);
    const patchedJs = buildPatchedExtensionJs(sourceJs, options.dataDir);
    const proxyJs = getProxySource();
    new Function(proxyJs);
    const bundleJs = buildI18nBundleScript(options.dataDir);

    const map = getMergedStringMap(options.dataDir);
    const stats = translatePackageJson(pkg, map);

    pkg.__antigravity_chinese_patched = true;
    pkg.__antigravity_chinese_version = `vscode-chinese-pack@${getPluginVersion()}`;

    commitFiles(new Map([
      [bakPath, sourceRaw],
      [path.join(extDir, 'extension.js.bak'), sourceJs],
      [path.join(extDir, 'i18n-bundle.js'), bundleJs],
      [path.join(extDir, 'agy-i18n-proxy.js'), proxyJs],
      [path.join(extDir, 'extension.js'), patchedJs],
      [pkgPath, JSON.stringify(pkg, null, '\t') + '\n'],
      [metaPath, JSON.stringify({
        patched: true,
        plugin: 'vscode-chinese-pack',
        pluginVersion: getPluginVersion(),
        extVersion: pkg.version,
        timestamp: Date.now(),
        extDir
      }, null, 2) + '\n']
    ]));

    return {
      success: true,
      extDir,
      version: pkg.version,
      stats,
      message: `已为 VS Code Google Antigravity v${pkg.version} 成功应用简体中文汉化（命令 ${stats.commands}/${stats.totalCommands}、设置 ${stats.settings}/${stats.totalSettings} + Webview 反向代理）。请在 VS Code 中执行 "Developer: Reload Window" 重新加载窗口生效。`
    };
  } catch (err) {
    return {
      success: false,
      extDir,
      message: `无法安全应用汉化补丁: ${err.message}`
    };
  }
}

function restorePatch(options = {}) {
  const extDir = findVsCodeExtensionDir(options.extDir);
  if (!extDir) {
    return {
      success: false,
      message: '未检测到 VS Code 版 Google Antigravity 扩展目录。'
    };
  }

  const pkgPath = path.join(extDir, 'package.json');
  const bakPath = path.join(extDir, 'package.json.bak');
  const extJsPath = path.join(extDir, 'extension.js');
  const metaPath = path.join(extDir, '.antigravity_vscode_meta.json');
  const bundlePath = path.join(extDir, 'i18n-bundle.js');
  const proxyPath = path.join(extDir, 'agy-i18n-proxy.js');

  try {
    const files = new Map();
    const currentPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    if (currentPkg.__antigravity_chinese_patched) {
      if (!fs.existsSync(bakPath)) {
        throw new Error('缺少原始备份 package.json.bak，无法还原');
      }
      const backup = fs.readFileSync(bakPath, 'utf8');
      const backupPkg = JSON.parse(backup);
      if (backupPkg.name !== currentPkg.name || backupPkg.__antigravity_chinese_patched || backupPkg.version !== currentPkg.version) {
        throw new Error('package.json.bak 备份污染或版本与当前扩展不一致');
      }
      files.set(pkgPath, backup);
    }

    if (fs.existsSync(extJsPath) && isInjectedJs(fs.readFileSync(extJsPath, 'utf8'))) {
      files.set(extJsPath, getPristineJs(extDir));
    }

    for (const file of [bundlePath, proxyPath, metaPath]) {
      files.set(file, null);
    }

    commitFiles(files);
    return {
      success: true,
      extDir,
      version: currentPkg.version,
      message: `已安全还原 VS Code Google Antigravity v${currentPkg.version} 官方英文原版。请在 VS Code 中执行 "Developer: Reload Window" 重新加载窗口生效。`
    };
  } catch (err) {
    return {
      success: false,
      extDir,
      message: `无法安全还原扩展: ${err.message}`
    };
  }
}

function refreshBundleOnly(options = {}) {
  const extDir = findVsCodeExtensionDir(options.extDir);
  if (!extDir || !isVsCodeExtensionPatched(extDir)) {
    return { refreshed: false, extDir: extDir || null };
  }
  const bundleJs = buildI18nBundleScript(options.dataDir);
  commitFiles(new Map([[path.join(extDir, 'i18n-bundle.js'), bundleJs]]));
  return { refreshed: true, extDir };
}

function updateCustomDict({ action, source, target, entries, dataDir, extDir }) {
  const current = loadCustomDict(dataDir);

  if (action === 'list') {
    return {
      success: true,
      count: Object.keys(current).length,
      entries: current,
      customDictPath: getCustomDictPath(dataDir)
    };
  }

  if (action === 'set') {
    if (entries && typeof entries === 'object' && !Array.isArray(entries)) {
      for (const [k, v] of Object.entries(entries)) {
        if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
          current[k.trim()] = v.trim();
        }
      }
    } else if (typeof source === 'string' && source.trim() && typeof target === 'string' && target.trim()) {
      current[source.trim()] = target.trim();
    } else {
      return { success: false, message: '请提供有效的 source/target 或 entries 键值映射。' };
    }
  } else if (action === 'delete') {
    if (!source || !Object.prototype.hasOwnProperty.call(current, source)) {
      return { success: false, message: `未找到自定义词条: ${source}` };
    }
    delete current[source];
  } else if (action === 'clear') {
    for (const key of Object.keys(current)) delete current[key];
  } else {
    return { success: false, message: `不支持的操作类型: ${action}` };
  }

  const savedPath = saveCustomDict(current, dataDir);
  const hot = refreshBundleOnly({ dataDir, extDir });

  return {
    success: true,
    action,
    count: Object.keys(current).length,
    customDictPath: savedPath,
    hotReloadedBundle: hot.refreshed,
    message: hot.refreshed
      ? `自定义词典已保存（共 ${Object.keys(current).length} 条）并已热更新至 Webview 翻译包，重新打开或刷新 Antigravity 面板即可生效。`
      : `自定义词典已保存（共 ${Object.keys(current).length} 条）。扩展当前尚未应用汉化，请调用应用汉化工具启用。`
  };
}

module.exports = {
  findVsCodeExtensionDir,
  isVsCodeExtensionPatched,
  isInjectedJs,
  getStatus,
  applyPatch,
  restorePatch,
  refreshBundleOnly,
  loadCustomDict,
  saveCustomDict,
  updateCustomDict,
  buildI18nBundleScript,
  buildPatchedExtensionJs,
  getMergedStringMap
};
