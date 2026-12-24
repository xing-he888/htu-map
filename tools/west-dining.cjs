'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright-core');

// ============================================================
// 可调参数：四机位镜头配置（改这里后重跑本脚本即可同步更新 HTML 与截图）
// ============================================================
const VIEWS = {
  canteen: {
    pos: [96, 3.0, -333],
    target: [90, 6.5, -357],
    label: '学苑餐厅',
  },
  xuefu: {
    pos: [173, 4, -488.6],
    target: [159, 4.2, -495],
    label: '学府餐厅',
  },
  xueyuanTop: {
    pos: [53, 57, -321],
    target: [88, 4, -370],
    label: '学苑俯瞰',
  },
  xuefuTop: {
    pos: [125, 47, -473],
    target: [153, 4, -507],
    label: '学府俯瞰',
  },
};

const VIEW_ORDER = ['canteen', 'xuefu', 'xueyuanTop', 'xuefuTop'];
const ROOT = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT, 'htu-main-campus-axis-3d.html');
const MERGE_SCRIPT = 'tools/merge-west-audits.cjs';

const VIEWPORT = { width: 1200, height: 800 };
const OVERLAP_EPS = 0.01; // 过滤贴面误差

function formatVec(v) {
  return `[${v.join(', ')}]`;
}

function buildButtonsBlock() {
  return [
    '<div class="btn" data-view="canteen">学苑餐厅</div>',
    '        <div class="btn" data-view="xuefu">学府餐厅</div>',
    '        <div class="btn" data-view="xueyuanTop">学苑俯瞰</div>',
    '        <div class="btn" data-view="xuefuTop">学府俯瞰</div>',
  ].join('\n');
}

function buildViewsBlock(indent) {
  return VIEW_ORDER.map((key) => {
    const v = VIEWS[key];
    return `${indent}${key}: { pos: ${formatVec(v.pos)}, target: ${formatVec(v.target)}, label: "${v.label}" },`;
  }).join('\n');
}

function patchHtmlFile() {
  let html = fs.readFileSync(HTML_PATH, 'utf8');
  const original = html;

  // 1) 可重复更新餐厅按钮：先清除已插入的 xuefu/xueyuanTop/xuefuTop 按钮，再在 canteen 后一次性插入
  const btnCanteenRe = /<div class="btn" data-view="canteen">学苑餐厅<\/div>/;
  if (!btnCanteenRe.test(html)) {
    throw new Error('未找到原按钮: <div class="btn" data-view="canteen">学苑餐厅</div>');
  }
  html = html.replace(/\s*<div class="btn" data-view="(?:xuefu|xueyuanTop|xuefuTop)">[^<]*<\/div>/g, '');
  html = html.replace(btnCanteenRe, buildButtonsBlock());

  // 2) 可重复正则替换独立一行 canteen 机位，并移除旧的 xuefu/xueyuanTop/xuefuTop 独立行
  const extraViewLineRe = /^[ \t]*(?:xuefu|xueyuanTop|xuefuTop):[^\r\n]*\r?\n/gm;
  html = html.replace(extraViewLineRe, '');

  const origCanteenLineRe = /^([ \t]*)canteen:\s*\{\s*pos:\s*\[[^\]]*\],\s*target:\s*\[[^\]]*\],\s*label:\s*"学苑餐厅"\s*\},[ \t]*$/m;
  if (!origCanteenLineRe.test(html)) {
    throw new Error('未找到原独立一行 canteen 机位定义');
  }
  html = html.replace(origCanteenLineRe, (_, indent) => buildViewsBlock(indent));

  if (html !== original) {
    fs.writeFileSync(HTML_PATH, html, 'utf8');
    console.log('[patch] 已更新 htu-main-campus-axis-3d.html');
  } else {
    console.log('[patch] htu-main-campus-axis-3d.html 已是最新，无需重复写入');
  }

  return html;
}

function injectHooks(html) {
  let out = html;

  const envAnchor = 'scene.add(envGroup);';
  if (!out.includes(envAnchor)) {
    throw new Error(`内存注入失败：未找到 "${envAnchor}"`);
  }
  out = out.replace(envAnchor, `${envAnchor}\nwindow.eg=envGroup;window.T=THREE;`);

  const viewAnchor = 'setView(initView, true);';
  if (!out.includes(viewAnchor)) {
    throw new Error(`内存注入失败：未找到 "${viewAnchor}"`);
  }
  out = out.replace(viewAnchor, `${viewAnchor}\nwindow.gotoDining=k=>setView(k,true);`);

  return out;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.cjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.hdr': 'application/octet-stream',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };
  return map[ext] || 'application/octet-stream';
}

function fmtNum(n) {
  return Number(n).toFixed(2);
}

function fmtBox(b) {
  return `min[${fmtNum(b.min[0])}, ${fmtNum(b.min[1])}, ${fmtNum(b.min[2])}] max[${fmtNum(b.max[0])}, ${fmtNum(b.max[1])}, ${fmtNum(b.max[2])}] size[${fmtNum(b.max[0] - b.min[0])}, ${fmtNum(b.max[1] - b.min[1])}, ${fmtNum(b.max[2] - b.min[2])}]`;
}

async function run() {
  // 1) 合并最新版西区审计/场景
  console.log(`[merge] 执行 ${MERGE_SCRIPT} ...`);
  execFileSync(process.execPath, [MERGE_SCRIPT], { cwd: ROOT, stdio: 'inherit' });

  // 2) 局部幂等修改 HTML
  const patchedHtml = patchHtmlFile();
  const routedHtml = injectHooks(patchedHtml);

  // 3) 启动 Playwright-core Chrome 并截图、检测重叠
  const pageErrors = [];
  const consoleErrors = [];
  let browser;

  try {
    browser = await chromium.launch({
      channel: 'chrome',
      args: ['--enable-unsafe-swiftshader'],
    });

    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const virtualOrigin = 'http://west-dining.local';
    const virtualUrl = `${virtualOrigin}/htu-main-campus-axis-3d.html`;

    await page.route(`${virtualOrigin}/**`, async (route) => {
      const reqUrl = new URL(route.request().url());
      if (reqUrl.pathname === '/htu-main-campus-axis-3d.html') {
        await route.fulfill({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: routedHtml,
        });
        return;
      }

      const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      const localPath = path.resolve(ROOT, relPath);
      if (localPath.startsWith(ROOT + path.sep) && fs.existsSync(localPath) && fs.statSync(localPath).isFile()) {
        await route.fulfill({
          status: 200,
          contentType: getMimeType(localPath),
          body: fs.readFileSync(localPath),
        });
        return;
      }

      await route.abort();
    });

    await page.goto(virtualUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => Boolean(window.eg && window.T && typeof window.gotoDining === 'function' && document.querySelector('canvas')),
      { timeout: 60000 }
    );

    // 等首帧渲染稳定
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );

    // 隐藏所有 UI，只保留 canvas 及其祖先容器
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return;
      const keep = new Set();
      let cur = canvas;
      while (cur && cur.nodeType === 1) {
        keep.add(cur);
        cur = cur.parentElement;
      }
      document.querySelectorAll('*').forEach((el) => {
        if (!keep.has(el) && el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE' && el.tagName !== 'HEAD' && el.tagName !== 'META' && el.tagName !== 'TITLE' && el.tagName !== 'LINK') {
          el.style.setProperty('display', 'none', 'important');
          el.style.setProperty('visibility', 'hidden', 'important');
        }
      });
    });

    const canvasLocator = page.locator('canvas').first();

    // 4) 依次切换四个镜头并只截取 canvas
    for (const key of VIEW_ORDER) {
      await page.evaluate((viewKey) => {
        window.gotoDining(viewKey);
        return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }, key);

      const outName = `dining-${key}.png`;
      const outPath = path.join(ROOT, outName);
      await canvasLocator.screenshot({ path: outPath });
      console.log(`[shot] 已保存 ${outName}`);
    }

    // 5) 检测 window.eg 具名直属对象的世界 Box3 及重叠（traverseVisible + InstancedMesh 矩阵遍历）
    const report = await page.evaluate((eps) => {
      const T = window.T;
      const eg = window.eg;
      eg.updateMatrixWorld(true);

      const items = [];
      const instMat = new T.Matrix4();
      const worldMat = new T.Matrix4();
      const tempBox = new T.Box3();

      for (const child of eg.children) {
        if (!child.name) continue;
        if (!child.visible) continue;

        const box = new T.Box3();
        let meshCount = 0;
        let instCount = 0;

        child.traverseVisible((obj) => {
          if (!obj.isMesh || !obj.geometry) return;
          if (!obj.geometry.boundingBox) {
            obj.geometry.computeBoundingBox();
          }
          const gBox = obj.geometry.boundingBox;
          if (!gBox || gBox.isEmpty()) return;

          if (obj.isInstancedMesh) {
            const count = typeof obj.count === 'number' ? obj.count : 0;
            for (let i = 0; i < count; i++) {
              obj.getMatrixAt(i, instMat);
              worldMat.multiplyMatrices(obj.matrixWorld, instMat);
              tempBox.copy(gBox).applyMatrix4(worldMat);
              box.union(tempBox);
              instCount++;
            }
          } else {
            tempBox.copy(gBox).applyMatrix4(obj.matrixWorld);
            box.union(tempBox);
            meshCount++;
          }
        });

        if (!box.isEmpty()) {
          items.push({
            name: child.name,
            meshCount,
            instCount,
            min: [box.min.x, box.min.y, box.min.z],
            max: [box.max.x, box.max.y, box.max.z],
          });
        }
      }

      const conflicts = [];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const ox = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]);
          const oy = Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]);
          const oz = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]);
          if (ox > eps && oy > eps && oz > eps) {
            conflicts.push({
              a: a.name,
              b: b.name,
              overlap: [ox, oy, oz],
            });
          }
        }
      }

      return { items, conflicts };
    }, OVERLAP_EPS);

    const isDiningName = (name) => /学苑|学府|餐厅|食堂|canteen|xueyuan|xuefu|dining/i.test(name);
    const diningItems = report.items.filter((it) => isDiningName(it.name));
    const diningConflicts = report.conflicts.filter((c) => isDiningName(c.a) || isDiningName(c.b));

    console.log('\n=== 两楼（餐厅相关具名对象）世界范围 ===');
    if (diningItems.length === 0) {
      console.log('未匹配到餐厅相关具名直属对象，以下列出 eg 全部具名直属对象（共 ' + report.items.length + ' 个）：');
      for (const it of report.items) {
        console.log(`  - ${it.name} (mesh:${it.meshCount}, inst:${it.instCount}) ${fmtBox(it)}`);
      }
    } else {
      for (const it of diningItems) {
        console.log(`  - ${it.name} (mesh:${it.meshCount}, inst:${it.instCount}) ${fmtBox(it)}`);
      }
    }

    console.log(`\n=== 餐厅相关 Box3 重叠冲突 (${diningConflicts.length}) ===`);
    if (diningConflicts.length === 0) {
      console.log('  无冲突');
    } else {
      for (const c of diningConflicts) {
        console.log(`  - ${c.a} <-> ${c.b} 重叠尺寸 [${c.overlap.map(fmtNum).join(', ')}]`);
      }
    }

    console.log(`\n=== eg 全部具名直属对象 Box3 重叠总计 (${report.conflicts.length}) ===`);
    for (const c of report.conflicts) {
      console.log(`  - ${c.a} <-> ${c.b} 重叠尺寸 [${c.overlap.map(fmtNum).join(', ')}]`);
    }

    if (consoleErrors.length > 0) {
      console.warn(`\n[console.error] 共 ${consoleErrors.length} 条:`);
      for (const msg of consoleErrors) console.warn(`  - ${msg}`);
    }

    if (pageErrors.length > 0) {
      throw new Error(`检测到页面异常 (${pageErrors.length}):\n  - ${pageErrors.join('\n  - ')}`);
    }

    console.log('\n[done] 截图与 Box3 检测完成，无页面异常。');
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

run().catch((err) => {
  console.error('[west-dining] 执行失败:', err && err.stack ? err.stack : err);
  process.exit(1);
});
