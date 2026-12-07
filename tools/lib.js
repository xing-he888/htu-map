#!/usr/bin/env node
/* 场景加载器：在 Node 里用桩环境执行 htu-pingyuanhu-campus-3d.html 的场景构建代码，
   并把内部状态通过 globalThis.__CAMPUS 暴露出来。verify.js / walktest.js 共用。 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PAGE = process.env.HTU_PAGE || path.join(ROOT, 'htu-pingyuanhu-campus-3d.html');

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
    setPointerCapture() {}, releasePointerCapture() {}, requestPointerLock() {}
  };
}

function loadCampus() {
  /* ---- 抽出两个 <script> 块：第一个是内联 three.min.js，第二个是场景代码 ---- */
  const html = fs.readFileSync(PAGE, 'utf8');
  const OPEN = '<script>', CLOSE = '</script>';
  const blocks = [];
  for (let i = html.indexOf(OPEN); i >= 0; i = html.indexOf(OPEN, i + 1)) {
    const s = i + OPEN.length;
    const e = html.indexOf(CLOSE, s);
    if (e < 0) break;
    blocks.push(html.slice(s, e));
  }
  if (blocks.length < 2) throw new Error('期望两个 <script> 块，实际 ' + blocks.length);

  const mark = '!function(t,e){"object"==typeof exports';
  const threeBlock = blocks.find(b => b.indexOf(mark) >= 0);
  if (!threeBlock) throw new Error('找不到内联的 three.min.js');
  const tStart = threeBlock.indexOf(mark);
  const tEnd = threeBlock.indexOf('\n', tStart);
  const threeSrc = threeBlock.slice(tStart, tEnd < 0 ? undefined : tEnd);

  const tmpThree = path.join(os.tmpdir(), 'htu_three_' + process.pid + '.js');
  fs.writeFileSync(tmpThree, threeSrc);
  const THREE = require(tmpThree);
  try { fs.unlinkSync(tmpThree); } catch (e) { /* ignore */ }

  /* ---- DOM / WebGL 桩 ---- */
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
  globalThis.HTMLCanvasElement = HTMLCanvasElement;
  globalThis.document = document;
  globalThis.innerWidth = 1000;
  globalThis.innerHeight = 625;
  globalThis.devicePixelRatio = 1;
  globalThis.location = { search: '', href: 'file:///' + PAGE };
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
  } catch (e) { /* Node 已内置 navigator */ }
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.THREE = THREE;

  /* ---- 注入调试出口后执行 ---- */
  let appSrc = blocks[blocks.length - 1];
  const EXPORT = 'globalThis.__CAMPUS = {' +
    ' THREE, scene, world, camera, renderer, sun, hemi, amb, ctrl, walk, skyUniforms,' +
    ' CW, CD, GF, MAT, VIEWS, LABELS, labelGroup,' +
    ' clickTargets, NO_TREE, PAVED, SOLIDS, RAISED,' +
    ' facadeMats, LAMP_MATS, POOLS, NIGHT_LIGHTS,' +
    ' WALK_EYE, WALK_R, WALK_SPEED, WALK_RUN, WALK_ACCEL, WALK_DECEL,' +
    ' canStand, groundHeight, setView, applyMode, enterWalk, exitWalk, updateCamera, exportCampusGLB' +
    '};\n';
  const tail = appSrc.lastIndexOf('})();');
  if (tail < 0) throw new Error('找不到 IIFE 结尾 })();');
  appSrc = appSrc.slice(0, tail) + EXPORT + appSrc.slice(tail);

  vm.runInThisContext(appSrc, { filename: 'htu-campus-app.js' });

  const C = globalThis.__CAMPUS;
  if (!C) throw new Error('调试出口未注入成功');
  return C;
}

module.exports = { loadCampus, ROOT, PAGE };
