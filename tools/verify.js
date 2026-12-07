#!/usr/bin/env node
/* 场景校验工具：在 Node 里用桩环境跑一遍 htu-pingyuanhu-campus-3d.html 的场景构建代码，
   输出可跨阶段对比的结构化基线（顶点数、碰撞体、拾取体、地面分层、标注坐标、步行可达性）。

   用法:
     node tools/verify.js                 # 打印报告
     node tools/verify.js --json out.json # 同时写 JSON，便于阶段间 diff
     node tools/verify.js --quiet         # 只输出校验断言结果

   依赖：仅 Node 内置模块（three.min.js 直接从 HTML 第 123 行抽出后 require）。
-------------------------------------------------------------------------- */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'htu-pingyuanhu-campus-3d.html');

const argv = process.argv.slice(2);
const QUIET = argv.includes('--quiet');
const JSON_OUT = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;

/* ---------------- 1. 抽出脚本，分离 three 与项目代码 ----------------
   页面有两个 <script> 块：第一个是内联的 three.min.js r128，第二个是项目场景代码。 */
const html = fs.readFileSync(PAGE, 'utf8');
const OPEN = '<script>', CLOSE = '</script>';
const blocks = [];
for (let i = html.indexOf(OPEN); i >= 0; i = html.indexOf(OPEN, i + 1)) {
  const s = i + OPEN.length;
  const e = html.indexOf(CLOSE, s);
  if (e < 0) break;
  blocks.push(html.slice(s, e));
}
if (blocks.length < 2) throw new Error('期望两个 <script> 块（three + 场景代码），实际 ' + blocks.length);

const threeMark = '!function(t,e){"object"==typeof exports';
const threeBlock = blocks.find(b => b.indexOf(threeMark) >= 0);
if (!threeBlock) throw new Error('找不到内联的 three.min.js');
const tStart = threeBlock.indexOf(threeMark);
const tEnd = threeBlock.indexOf('\n', tStart);
const threeSrc = threeBlock.slice(tStart, tEnd < 0 ? undefined : tEnd);

let appSrc = blocks[blocks.length - 1];

/* three 是 UMD，require 后拿到命名空间 */
const tmpThree = path.join(os.tmpdir(), 'htu_three_' + process.pid + '.js');
fs.writeFileSync(tmpThree, threeSrc);
const THREE = require(tmpThree);

/* ---------------- 2. DOM / WebGL 桩 ---------------- */
function ctxStub() {
  const t = {
    measureText: s => ({ width: String(s).length * 26 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => null,
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }),
    putImageData() {}, drawImage() {}, save() {}, restore() {}
  };
  return new Proxy(t, {
    get(o, k) { return (k in o) ? o[k] : () => {}; },
    set(o, k, v) { o[k] = v; return true; }
  });
}
class HTMLCanvasElement {}
globalThis.HTMLCanvasElement = HTMLCanvasElement;
function fakeCanvas() {
  const c = {
    width: 128, height: 128,
    style: {},
    getContext: () => ctxStub(),
    toDataURL: () => 'data:image/png;base64,',
    addEventListener() {}, removeEventListener() {}
  };
  Object.setPrototypeOf(c, HTMLCanvasElement.prototype);
  return c;
}
function fakeEl(tag) {
  return {
    tagName: tag || 'div', style: {}, dataset: {}, textContent: '', innerHTML: '', children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, appendChild() {}, remove() {},
    setAttribute() {}, getAttribute() { return null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1000, height: 625 }; },
    clientWidth: 1000, clientHeight: 625,
    get firstElementChild() { return fakeEl('i'); },
    get children() { return [fakeEl('i')]; },
    setPointerCapture() {}, releasePointerCapture() {}, requestPointerLock() {}
  };
}
const document = {
  createElement(tag) { return tag === 'canvas' ? fakeCanvas() : fakeEl(tag); },
  createElementNS() { return fakeEl(); },
  getElementById(id) { return fakeEl(id); },
  querySelector(sel) { return fakeEl(sel); },
  querySelectorAll() { return []; },
  addEventListener() {}, removeEventListener() {},
  exitPointerLock() {}, pointerLockElement: null,
  body: fakeEl('body')
};

function FakeRenderer() {
  this.domElement = fakeEl('canvas');
  this.shadowMap = { enabled: false, type: 0 };
  this.outputEncoding = 0;
  this.toneMapping = 0;
  this.toneMappingExposure = 1;
  this.capabilities = { getMaxAnisotropy: () => 16, isWebGL2: true };
  this.info = { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } };
  this.setPixelRatio = function () {};
  this.setSize = function () {};
  this.render = function () {};
  this.getContext = function () { return null; };
}
THREE.WebGLRenderer = FakeRenderer;

globalThis.window = globalThis;
globalThis.document = document;
globalThis.innerWidth = 1000;
globalThis.innerHeight = 625;
globalThis.devicePixelRatio = 1;
globalThis.location = { search: '', href: 'file:///' + PAGE };
try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true }); } catch (e) { /* Node 已内置 navigator，忽略 */ }
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.THREE = THREE;

/* ---------------- 3. 注入调试出口后执行 ---------------- */
const EXPORT = 'globalThis.__CAMPUS = {' +
  ' THREE, scene, world, camera, renderer, sun, hemi, amb, ctrl, walk, skyUniforms,' +
  ' CW, CD, GF, MAT, VIEWS, LABELS, labelGroup,' +
  ' clickTargets, NO_TREE, PAVED, SOLIDS, RAISED,' +
  ' facadeMats, LAMP_MATS, POOLS, NIGHT_LIGHTS,' +
  ' canStand, groundHeight, setView, applyMode, enterWalk, exitWalk, updateCamera, exportCampusGLB' +
  '};\n';
const tail = appSrc.lastIndexOf('})();');
if (tail < 0) throw new Error('找不到 IIFE 结尾 })();');
appSrc = appSrc.slice(0, tail) + EXPORT + appSrc.slice(tail);

vm.runInThisContext(appSrc, { filename: 'htu-campus-app.js' });

const C = globalThis.__CAMPUS;
if (!C) throw new Error('调试出口未注入成功');

/* ---------------- 4. 采集指标 ---------------- */
let tris = 0, verts = 0, meshes = 0, sprites = 0, instanced = 0;
const groundYs = [];
const matSet = new Set();
C.world.traverse(o => {
  if (o.isSprite) { sprites++; return; }
  if (!o.isMesh || !o.geometry) return;
  meshes++;
  if (o.isInstancedMesh) instanced++;
  const g = o.geometry;
  const pos = g.attributes && g.attributes.position;
  if (pos) {
    verts += pos.count;
    tris += (g.index ? g.index.count : pos.count) / 3;
  }
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  mats.forEach(m => m && matSet.add(m.uuid));
  // 地面分层审计：水平放置的平面
  if (g.type === 'PlaneGeometry' && Math.abs(o.rotation.x + Math.PI / 2) < 1e-3 && o.position.y < 1) {
    groundYs.push(+o.position.y.toFixed(4));
  }
});
groundYs.sort((a, b) => a - b);
let minGap = null;
for (let i = 1; i < groundYs.length; i++) {
  const g = +(groundYs[i] - groundYs[i - 1]).toFixed(4);
  if (g > 0 && (minGap === null || g < minGap)) minGap = g;
}

const buildings = C.clickTargets.map(t => {
  const d = t.data || {};
  return {
    name: d.name || '(未命名)',
    type: d.type || '',
    x: d.x, z: d.z, w: d.w, d: d.d,
    floors: d.floors || null,
    cx: (d.x !== undefined && d.w !== undefined) ? +(d.x + d.w / 2).toFixed(2) : null,
    cz: (d.z !== undefined && d.d !== undefined) ? +(d.z + d.d / 2).toFixed(2) : null
  };
});

const labels = (C.LABELS || []).map(l => ({ text: l[0], x: l[1], y: l[2], z: l[3], scale: l[4] }));

// 步行可达性：固定网格采样，输出计数 + 校验和，便于跨阶段回归
let standable = 0, checksum = 0, sampled = 0;
for (let ix = 0; ix < 40; ix++) {
  for (let iz = 0; iz < 25; iz++) {
    const x = 5 + ix * (C.CW - 10) / 39;
    const z = 5 + iz * (C.CD - 10) / 24;
    sampled++;
    if (C.canStand(x, z)) { standable++; checksum = (checksum * 31 + ix * 40 + iz) % 1000003; }
  }
}

const report = {
  campus: { CW: C.CW, CD: C.CD, GF: C.GF },
  counts: {
    triangles: Math.round(tris), vertices: verts, meshes, sprites, instanced,
    materials: matSet.size,
    clickTargets: C.clickTargets.length,
    SOLIDS: C.SOLIDS.length,
    RAISED: C.RAISED.length,
    NO_TREE: C.NO_TREE.length,
    PAVED: C.PAVED.length,
    facadeMats: C.facadeMats.length,
    LAMP_MATS: C.LAMP_MATS.length,
    POOLS: C.POOLS.length,
    NIGHT_LIGHTS: C.NIGHT_LIGHTS.length,
    labels: labels.length
  },
  camera: { near: C.camera.near, far: C.camera.far, fov: C.camera.fov },
  shadow: {
    mapSize: C.sun.shadow.mapSize.x,
    bias: C.sun.shadow.bias,
    normalBias: C.sun.shadow.normalBias,
    extent: C.sun.shadow.camera.right
  },
  groundLayers: {
    count: groundYs.length,
    distinct: [...new Set(groundYs)],
    minGap: minGap,
    nonMultipleOf005: groundYs.filter(y => Math.abs(y / 0.05 - Math.round(y / 0.05)) > 1e-6)
  },
  walk: { sampled, standable, checksum },
  buildings,
  labels
};

/* ---------------- 5. 断言 ---------------- */
const fails = [];
const near = (a, b, e) => Math.abs(a - b) <= (e || 0);
if (C.CW !== 615 || C.CD !== 458) fails.push(`校园范围异常 CW=${C.CW} CD=${C.CD}`);
if (C.clickTargets.length === 0) fails.push('clickTargets 为空');
if (C.SOLIDS.length === 0) fails.push('SOLIDS 为空');
if (C.facadeMats.length === 0) fails.push('facadeMats 为空（夜晚模式会失效）');
if (report.groundLayers.nonMultipleOf005.length) {
  fails.push(`存在非 0.05 倍数的地面层 y: ${[...new Set(report.groundLayers.nonMultipleOf005)].join(', ')}`);
}
if (report.groundLayers.minGap !== null && report.groundLayers.minGap < 0.02) {
  fails.push(`地面层最小间距 ${report.groundLayers.minGap} m < 0.02 m，存在 z-fighting 风险`);
}
if (C.camera.near < 1) fails.push(`鸟瞰 near=${C.camera.near} 过小，深度精度不足`);

/* ---------------- 6. 输出 ---------------- */
if (!QUIET) {
  const pad = (s, n) => String(s === undefined || s === null ? '-' : s).padEnd(n);
  console.log('=== 校园 ===  CW=%d  CD=%d  GF=%s', report.campus.CW, report.campus.CD, report.campus.GF);
  console.log('=== 规模 ===  三角面 %d  顶点 %d  Mesh %d  Sprite %d  Instanced %d  材质 %d',
    report.counts.triangles, report.counts.vertices, report.counts.meshes, report.counts.sprites,
    report.counts.instanced, report.counts.materials);
  console.log('=== 注册表 ===  clickTargets %d  SOLIDS %d  RAISED %d  NO_TREE %d  PAVED %d  facadeMats %d  LAMP %d  POOLS %d  NIGHT_LIGHTS %d',
    report.counts.clickTargets, report.counts.SOLIDS, report.counts.RAISED, report.counts.NO_TREE,
    report.counts.PAVED, report.counts.facadeMats, report.counts.LAMP_MATS, report.counts.POOLS,
    report.counts.NIGHT_LIGHTS);
  console.log('=== 相机 ===  near=%s far=%s fov=%s', report.camera.near, report.camera.far, report.camera.fov);
  console.log('=== 阴影 ===  mapSize=%d bias=%s normalBias=%s extent=±%s',
    report.shadow.mapSize, report.shadow.bias, report.shadow.normalBias, report.shadow.extent);
  console.log('=== 地面分层 ===  共 %d 片，去重 y: %s', report.groundLayers.count,
    report.groundLayers.distinct.join(' / '));
  console.log('    最小层间距 %s m；非 0.05 倍数: %s', report.groundLayers.minGap,
    report.groundLayers.nonMultipleOf005.length ? [...new Set(report.groundLayers.nonMultipleOf005)].join(', ') : '无');
  console.log('=== 步行 ===  采样 %d 点，可站立 %d，校验和 %d',
    report.walk.sampled, report.walk.standable, report.walk.checksum);
  console.log('=== 建筑（%d） ===', buildings.length);
  buildings.forEach(b => console.log('  ' + pad(b.name, 16) + pad(b.type, 9) +
    ' x=' + pad(b.x, 7) + ' z=' + pad(b.z, 7) + ' w=' + pad(b.w, 6) + ' d=' + pad(b.d, 6) +
    ' floors=' + pad(b.floors, 3) + ' 中心(' + b.cx + ', ' + b.cz + ')'));
  console.log('=== 标注（%d） ===', labels.length);
  labels.forEach(l => console.log('  ' + pad(l.text, 14) + ' x=' + pad(l.x, 7) + ' y=' + pad(l.y, 5) +
    ' z=' + pad(l.z, 7) + ' scale=' + l.scale));
}

if (JSON_OUT) {
  fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
  console.log('\nJSON 已写入 %s', JSON_OUT);
}

/* ---------------- 7. GLB 导出校验（--glb [out.glb]） ---------------- */
if (argv.includes('--glb')) {
  (async () => {
    const outPath = argv[argv.indexOf('--glb') + 1];
    const r = C.exportCampusGLB();
    const buf = Buffer.from(await r.blob.arrayBuffer());
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
    let prims = 0, withUv = 0;
    gltf.meshes.forEach(m => m.primitives.forEach(p => {
      prims++;
      if (p.attributes && p.attributes.TEXCOORD_0 !== undefined) withUv++;
    }));
    console.log('\n=== GLB 导出 ===');
    console.log('  节点 %d  网格 %d  材质 %d  贴图 %d  体积 ' + (r.stats.bytes / 1048576).toFixed(1) + ' MB',
      r.stats.nodes, r.stats.meshes, r.stats.materials, r.stats.textures);
    console.log('  图元 %d，其中带 TEXCOORD_0 的 %d（' + (withUv * 100 / prims).toFixed(1) + '%）', prims, withUv);
    if (outPath && outPath !== '--glb' && !outPath.startsWith('--')) {
      fs.writeFileSync(outPath, buf);
      console.log('  已写入 %s', outPath);
    }
    if (withUv < prims) {
      console.log('  提示：有 %d 个图元缺 TEXCOORD_0（多为无 UV 的手写几何）', prims - withUv);
    }
  })().catch(e => { console.error('GLB 导出失败：', e); process.exitCode = 1; });
}

console.log('\n=== 断言 ===');
if (fails.length) {
  fails.forEach(f => console.log('  FAIL  ' + f));
  process.exitCode = 1;
} else {
  console.log('  全部通过');
}

try { fs.unlinkSync(tmpThree); } catch (e) { /* ignore */ }
