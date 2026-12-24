#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const HTML_FILE = 'htu-main-campus-axis-3d.html';
const ANCHOR = 'function setLightMode(mode) {';
const START_MARKER = '// === BEGIN WEST AUDIT MODULES ===';
const END_MARKER = '// === END WEST AUDIT MODULES ===';
const ZONES = ['south', 'north', 'science', 'family'];

function countOccurrences(str, sub) {
  let count = 0;
  let pos = 0;
  while ((pos = str.indexOf(sub, pos)) !== -1) {
    count += 1;
    pos += sub.length;
  }
  return count;
}

function hasFunctionDefinition(code, fnName) {
  const patterns = [
    new RegExp(`\\bfunction\\s+${fnName}\\s*\\(`),
    new RegExp(`\\b(?:const|let|var)\\s+${fnName}\\s*=`),
    new RegExp(`\\b(?:window|globalThis)\\.${fnName}\\s*=`),
  ];
  return patterns.some((re) => re.test(code));
}

function loadAndValidateZone(zone) {
  const fileName = `west-${zone}-audit.js`;
  const filePath = path.join(ROOT, fileName);
  const fnName = `westAudit_${zone}`;

  if (!fs.existsSync(filePath)) {
    throw new Error(`缺失文件: ${fileName}（未修改主文件）`);
  }

  const code = fs.readFileSync(filePath, 'utf8');

  if (/<\s*\/\s*script/i.test(code)) {
    throw new Error(`${fileName} 包含禁止的 script 结束标签`);
  }

  if (code.includes(START_MARKER) || code.includes(END_MARKER)) {
    throw new Error(`${fileName} 包含保留的起止标记`);
  }

  try {
    new vm.Script(code, { filename: fileName });
  } catch (err) {
    throw new Error(`${fileName} JS 语法校验失败: ${err.message}`);
  }

  if (!hasFunctionDefinition(code, fnName)) {
    throw new Error(`${fileName} 未检测到函数 ${fnName}`);
  }

  return { zone, fileName, fnName, code };
}

function buildInlineBlock(modules, eol) {
  const parts = [START_MARKER];

  for (const mod of modules) {
    const wrapped = [
      '(function () {',
      `// --- ${mod.fileName} ---`,
      mod.code.replace(/\r?\n$/, ''),
      `if (typeof ${mod.fnName} !== 'function') {`,
      `  throw new Error('Missing function ${mod.fnName} in ${mod.fileName}');`,
      '}',
      `${mod.fnName}(THREE,envGroup,westBlock,addBox,makeCanvas);`,
      '})();',
    ].join(eol);

    parts.push(wrapped);
  }

  parts.push(END_MARKER);
  const block = parts.join(eol);

  // 合并后再次校验整体语法与作用域隔离
  new vm.Script(block, { filename: 'west-audits-merged.js' });
  return block;
}

function main() {
  const htmlPath = path.join(ROOT, HTML_FILE);
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`未找到主文件: ${HTML_FILE}`);
  }

  // 先检查全部 4 个文件存在性，缺任何一个直接报错退出
  const missing = ZONES
    .map((z) => `west-${z}-audit.js`)
    .filter((f) => !fs.existsSync(path.join(ROOT, f)));
  if (missing.length > 0) {
    throw new Error(`缺失以下审计文件，已中止且未修改主文件: ${missing.join(', ')}`);
  }

  const modules = ZONES.map(loadAndValidateZone);
  const html = fs.readFileSync(htmlPath, 'utf8');
  const eol = html.includes('\r\n') ? '\r\n' : '\n';

  const anchorCount = countOccurrences(html, ANCHOR);
  if (anchorCount !== 1) {
    throw new Error(
      `锚点 "${ANCHOR}" 在 ${HTML_FILE} 中出现 ${anchorCount} 次（要求恰好 1 次），已中止`
    );
  }
  const anchorIdx = html.indexOf(ANCHOR);

  const startCount = countOccurrences(html, START_MARKER);
  const endCount = countOccurrences(html, END_MARKER);
  const mergedBlock = buildInlineBlock(modules, eol);

  let updated;
  if (startCount === 0 && endCount === 0) {
    // 插入到锚点所在行的行首之前，保留锚点行及其缩进不变
    const lineStart = html.lastIndexOf('\n', anchorIdx) + 1;
    updated =
      html.slice(0, lineStart) +
      mergedBlock +
      eol +
      html.slice(lineStart);
  } else if (startCount === 1 && endCount === 1) {
    const startIdx = html.indexOf(START_MARKER);
    const endIdx = html.indexOf(END_MARKER);
    if (startIdx >= endIdx || endIdx >= anchorIdx) {
      throw new Error('起止标记顺序异常或不在锚点之前，已中止');
    }
    updated =
      html.slice(0, startIdx) +
      mergedBlock +
      html.slice(endIdx + END_MARKER.length);
  } else {
    throw new Error(
      `起止标记不成对（开始 ${startCount} 次，结束 ${endCount} 次），已中止`
    );
  }

  if (updated === html) {
    console.log(`${HTML_FILE} 中本部西区审计模块已是最新，无需改动。`);
    return;
  }

  fs.writeFileSync(htmlPath, updated, 'utf8');
  console.log(
    `已将 ${modules.map((m) => m.fileName).join(', ')} 合并至 ${HTML_FILE}。`
  );
}

try {
  main();
} catch (err) {
  console.error(`[merge-west-audits] 错误: ${err.message}`);
  process.exit(1);
}
