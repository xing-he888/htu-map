#!/usr/bin/env node
/* 第一人称行走全场景测试。
   在 Node 桩环境里按 60 FPS 逐帧推进 updateCamera(dt)，验证：
   加速/减速曲线、惯性、晃动幅度、穿模、抖动、台阶地形过渡、全场景可达性。

   用法: node tools/walktest.js
-------------------------------------------------------------------------- */
'use strict';
const { loadCampus } = require('./lib.js');

const DT = 1 / 60;
const C = loadCampus();
const W = C.walk;

const fails = [];
const warns = [];
const check = (name, ok, detail) => {
  if (ok) console.log('  PASS  ' + name + (detail ? '  — ' + detail : ''));
  else { console.log('  FAIL  ' + name + (detail ? '  — ' + detail : '')); fails.push(name); }
};

/* ---------- 工具 ---------- */
function reset(x, z, yaw) {
  C.enterWalk();
  W.x = x; W.z = z;
  W.yaw = W.tYaw = yaw || 0; W.pitch = W.tPitch = 0;
  W.vx = 0; W.vz = 0; W.bobPhase = 0; W.bobAmp = 0; W.stepKick = 0;
  W.groundY = C.groundHeight(x, z);
  W.keys = {};
}
const speed = () => Math.hypot(W.vx, W.vz);
const inSolid = (x, z) => C.SOLIDS.some(b =>
  x + C.WALK_R > b[0] && x - C.WALK_R < b[2] && z + C.WALK_R > b[1] && z - C.WALK_R < b[3]);
const finite = v => Number.isFinite(v);

/* 逐帧推进并采集指标 */
function run(frames, keys, each) {
  W.keys = keys;
  let prev = null;
  const st = { maxStep: 0, maxCamStep: 0, maxBobY: 0, maxRoll: 0, maxPitchOff: 0,
               nan: false, inSolid: false, maxGroundStep: 0 };
  for (let i = 0; i < frames; i++) {
    const bx = W.x, bz = W.z, bg = W.groundY;
    C.updateCamera(DT);
    const p = C.camera.position, r = C.camera.rotation;
    if (!finite(p.x) || !finite(p.y) || !finite(p.z) || !finite(r.x) || !finite(r.y) || !finite(r.z)) st.nan = true;
    if (inSolid(W.x, W.z)) st.inSolid = true;
    st.maxStep = Math.max(st.maxStep, Math.hypot(W.x - bx, W.z - bz));
    st.maxGroundStep = Math.max(st.maxGroundStep, Math.abs(W.groundY - bg));
    if (prev) st.maxCamStep = Math.max(st.maxCamStep, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z));
    st.maxBobY = Math.max(st.maxBobY, Math.abs(p.y - (C.WALK_EYE + W.groundY)));
    st.maxRoll = Math.max(st.maxRoll, Math.abs(r.z));
    st.maxPitchOff = Math.max(st.maxPitchOff, Math.abs(r.x - W.pitch));
    prev = { x: p.x, y: p.y, z: p.z };
    if (each) each(i);
  }
  return st;
}

/* ================= 1. 加速 / 减速曲线 ================= */
console.log('\n[1] 加速 / 减速曲线');
reset(300, 430, 0);
{
  W.keys = { KeyW: true };
  const sp = [];
  for (let i = 0; i < 30; i++) { C.updateCamera(DT); sp.push(speed()); }
  const tReach = sp.findIndex(v => v >= C.WALK_SPEED * 0.99) / 60;
  check('起步速度单调上升', sp.every((v, i) => i === 0 || v >= sp[i - 1] - 1e-9));
  check('0.25 s 内达到常速', tReach > 0 && tReach <= 0.25, '实测 ' + tReach.toFixed(3) + ' s');
  check('常速稳定在 WALK_SPEED', Math.abs(sp[29] - C.WALK_SPEED) < 0.02, '末速 ' + sp[29].toFixed(3));
  check('无超调', Math.max(...sp) <= C.WALK_SPEED + 1e-6);

  W.keys = {};
  const dec = [];
  for (let i = 0; i < 40; i++) { C.updateCamera(DT); dec.push(speed()); }
  const tStop = dec.findIndex(v => v <= 1e-6) / 60;
  check('收步速度单调下降', dec.every((v, i) => i === 0 || v <= dec[i - 1] + 1e-9));
  check('0.35 s 内完全停住', tStop >= 0 && tStop <= 0.35, '实测 ' + tStop.toFixed(3) + ' s');
}

/* ================= 2. 惯性 ================= */
console.log('\n[2] 惯性反馈');
reset(300, 430, 0);
{
  W.keys = { KeyW: true };
  for (let i = 0; i < 40; i++) C.updateCamera(DT);
  const z0 = W.z;
  W.keys = {};
  for (let i = 0; i < 60; i++) C.updateCamera(DT);
  const slide = Math.abs(W.z - z0);
  check('松开按键后有滑步惯性', slide > 0.05, '滑行 ' + slide.toFixed(3) + ' m');
  check('滑步距离合理（< 1.5 m）', slide < 1.5, '滑行 ' + slide.toFixed(3) + ' m');
}

/* ================= 3. 冲刺 ================= */
console.log('\n[3] 冲刺');
reset(300, 430, 0);
{
  W.keys = { KeyW: true, ShiftLeft: true };
  for (let i = 0; i < 60; i++) C.updateCamera(DT);
  check('冲刺收敛到 WALK_RUN', Math.abs(speed() - C.WALK_RUN) < 0.05, '实测 ' + speed().toFixed(3));
  check('冲刺时视野放宽', C.camera.fov > 63, 'fov=' + C.camera.fov.toFixed(2));
}

/* ================= 4. 身体晃动 ================= */
console.log('\n[4] 身体晃动');
reset(300, 430, 0);
{
  const st = run(240, { KeyW: true });
  check('垂直起伏幅度合理（< 8 cm）', st.maxBobY < 0.08, '最大 ' + (st.maxBobY * 100).toFixed(1) + ' cm');
  check('侧倾幅度合理（< 1.2°）', st.maxRoll < 0.021, '最大 ' + (st.maxRoll * 57.3).toFixed(2) + '°');
  check('点头幅度合理（< 0.5°）', st.maxPitchOff < 0.009, '最大 ' + (st.maxPitchOff * 57.3).toFixed(2) + '°');
  check('行走时无 NaN', !st.nan);
  check('行走时未进入碰撞体', !st.inSolid);
  check('逐帧位移有界（无瞬移）', st.maxStep < C.WALK_SPEED * DT * 1.6, '最大 ' + st.maxStep.toFixed(3) + ' m/帧');
  check('相机逐帧位移有界（无抖动）', st.maxCamStep < C.WALK_SPEED * DT * 2.2, '最大 ' + st.maxCamStep.toFixed(3) + ' m/帧');
}
reset(300, 430, 0);
{
  const st = run(240, {});
  check('站立时只有呼吸起伏（< 2 cm）', st.maxBobY < 0.02, '最大 ' + (st.maxBobY * 100).toFixed(1) + ' cm');
  check('站立时不移动', st.maxStep < 1e-9);
  check('站立时无侧倾', st.maxRoll < 1e-9);
}

/* ================= 5. 穿模 ================= */
console.log('\n[5] 穿模与贴墙滑动');
{
  // 正门已开放。从门西侧对准实体墙，避开门廊立柱。
  reset(312, 330, 0);
  const st = run(240, { KeyW: true, ShiftLeft: true });
  check('冲向建筑不穿模', !st.inSolid, '停在 z=' + W.z.toFixed(2));
  check('被墙挡住后紧贴墙面', W.z > 305 && W.z < 306.2, 'z=' + W.z.toFixed(3) + '（墙面 z=305）');
  check('撞墙后速度归零', speed() < 1e-6);

  const x0 = W.x, z0 = W.z;
  W.keys = { KeyD: true };
  for (let i = 0; i < 90; i++) C.updateCamera(DT);
  check('贴墙时可横向滑动', Math.abs(W.x - x0) > 1.0 && Math.abs(W.z - z0) < 0.05,
    '横移 ' + Math.abs(W.x - x0).toFixed(2) + ' m，z 变化 ' + Math.abs(W.z - z0).toFixed(4));

  // 从正门穿过大厅，连续登上二层，再原路退出。
  reset(324, 330, 0);
  const climb = run(600, { KeyW: true });
  check('向真楼正门可通行并到达二层', !climb.inSolid && W.z < 282 && Math.abs(W.groundY - 5.9) < 0.1);
  W.yaw = W.tYaw = Math.PI;
  const descend = run(690, { KeyW: true });
  check('向真楼楼梯可下行并走回广场', !descend.inSolid && W.z > 326 && W.groundY < 0.1);

  reset(300, 430, 0);
  const st2 = run(600, { KeyS: true, ShiftLeft: true });
  check('不会走出校园边界', !st2.inSolid && W.z <= 488, 'z=' + W.z.toFixed(2));
}

/* ================= 6. 台阶 / 台基 ================= */
console.log('\n[6] 台阶 / 台基地形');
{
  const stairs = C.RAISED.find(q => q[4] > 0 && q[5] === 0);
  const plat = C.RAISED.find(q => q[4] > 0 && q[5] === q[4]);
  if (!stairs) {
    warns.push('未找到台阶 RAISED 区域，跳过台阶测试');
  } else {
    const cx = (stairs[0] + stairs[2]) / 2;
    reset(cx, stairs[3] + 2, 0);
    const st = run(200, { KeyW: true });
    check('上下台阶地面高度平滑（无跳变）', st.maxGroundStep < 0.12,
      '最大逐帧高差 ' + (st.maxGroundStep * 100).toFixed(1) + ' cm');
    check('登上台基后高度正确', Math.abs(W.groundY - stairs[4]) < 0.08,
      'groundY=' + W.groundY.toFixed(3) + '，台基高 ' + stairs[4]);
    check('台阶段无 NaN / 无穿模', !st.nan && !st.inSolid);
    // 下台阶
    W.yaw = W.tYaw = Math.PI;
    const st2 = run(230, { KeyW: true });
    check('下台阶同样平滑', st2.maxGroundStep < 0.12,
      '最大逐帧高差 ' + (st2.maxGroundStep * 100).toFixed(1) + ' cm');
    check('下到地面后高度归零', W.groundY < 0.08, 'groundY=' + W.groundY.toFixed(3));
  }
}

/* ================= 7. 全场景可达性（网格 A* + 实际行走） ================= */
console.log('\n[7] 全场景可达性');
const CELL = 2;
const GX = Math.floor(C.CW / CELL), GZ = Math.floor(490 / CELL);   // 网格覆盖到校门外 z≤488
const walkable = new Uint8Array(GX * GZ);
for (let iz = 0; iz < GZ; iz++) {
  for (let ix = 0; ix < GX; ix++) {
    const x = ix * CELL + CELL / 2, z = iz * CELL + CELL / 2;
    walkable[iz * GX + ix] = C.canStand(x, z) ? 1 : 0;
  }
}
function astar(sx, sz, tx, tz) {
  const si = Math.floor(sz / CELL) * GX + Math.floor(sx / CELL);
  const ti = Math.floor(tz / CELL) * GX + Math.floor(tx / CELL);
  if (!walkable[si] || !walkable[ti]) return null;
  const g = new Float32Array(GX * GZ).fill(Infinity);
  const from = new Int32Array(GX * GZ).fill(-1);
  const open = [si];
  g[si] = 0;
  const tx0 = ti % GX, tz0 = Math.floor(ti / GX);
  const h = i => Math.hypot((i % GX) - tx0, Math.floor(i / GX) - tz0);
  const closed = new Uint8Array(GX * GZ);
  while (open.length) {
    let bi = 0, bf = Infinity;
    for (let k = 0; k < open.length; k++) {
      const f = g[open[k]] + h(open[k]);
      if (f < bf) { bf = f; bi = k; }
    }
    const cur = open.splice(bi, 1)[0];
    if (cur === ti) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % GX, cz = Math.floor(cur / GX);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= GX || nz >= GZ) continue;
        const ni = nz * GX + nx;
        if (!walkable[ni] || closed[ni]) continue;
        // 斜向移动要求两侧都可走，避免擦角
        if (dx && dz && (!walkable[cz * GX + nx] || !walkable[nz * GX + cx])) continue;
        const ng = g[cur] + (dx && dz ? 1.4142 : 1);
        if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; open.push(ni); }
      }
    }
  }
  if (g[ti] === Infinity) return null;
  const path = [];
  for (let i = ti; i !== -1; i = from[i]) path.push([(i % GX) * CELL + CELL / 2, Math.floor(i / GX) * CELL + CELL / 2]);
  return path.reverse();
}
function follow(path) {
  let maxCam = 0, maxGround = 0, prev = null, bad = false;
  for (let k = 1; k < path.length; k++) {
    const [tx, tz] = path[k];
    for (let i = 0; i < 90; i++) {
      const dx = tx - W.x, dz = tz - W.z;
      if (Math.hypot(dx, dz) < 1.2) break;
      W.yaw = W.tYaw = Math.atan2(-dx, -dz);
      W.keys = { KeyW: true };
      const bg = W.groundY;
      C.updateCamera(DT);
      const p = C.camera.position;
      if (!finite(p.x) || !finite(p.y) || !finite(p.z)) bad = true;
      if (inSolid(W.x, W.z)) bad = true;
      maxGround = Math.max(maxGround, Math.abs(W.groundY - bg));
      if (prev) maxCam = Math.max(maxCam, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z));
      prev = { x: p.x, y: p.y, z: p.z };
    }
  }
  return { bad, maxCam, maxGround };
}

const DESTS = [
  ['南门内主轴', 300, 430],
  ['向真楼前广场', 324, 330],
  ['图书馆前广场', 300, 220],
  ['向知楼西侧', 390, 170],
  ['向心楼东侧崇文路', 460, 265],
  ['田径场内场', 532, 223],
  ['南侧球场区', 520, 340],
  ['宿舍区 5 号楼前', 236, 62],
  ['味轩餐厅前', 90, 240],
  ['西门景观带', 29, 190],
  ['怡馨苑', 100, 355],
  ['北侧球场区', 534, 70]
];
let allReach = true, allClean = true, worstCam = 0, worstGround = 0;
DESTS.forEach(d => {
  const [name, tx, tz] = d;
  const path = astar(317, 472, tx, tz);
  if (!path) { check('可达「' + name + '」', false, 'A* 无解（起点或终点不可站立）'); allReach = false; return; }
  reset(317, 472, 0);
  const r = follow(path);
  const dist = Math.hypot(W.x - tx, W.z - tz);
  const ok = dist < 4 && !r.bad;
  if (!ok) allReach = false;
  if (r.bad) allClean = false;
  worstCam = Math.max(worstCam, r.maxCam);
  worstGround = Math.max(worstGround, r.maxGround);
  check('可达「' + name + '」', ok,
    '路径 ' + path.length + ' 格，终点偏差 ' + dist.toFixed(1) + ' m' + (r.bad ? '，出现异常' : ''));
});
check('全场景行走无穿模 / 无 NaN', allClean);
check('全场景相机逐帧位移有界', worstCam < C.WALK_RUN * DT * 2.2, '最大 ' + worstCam.toFixed(3) + ' m/帧');
check('全场景地面高度无跳变', worstGround < 0.15, '最大 ' + (worstGround * 100).toFixed(1) + ' cm/帧');

/* ================= 8. 视角平滑 ================= */
console.log('\n[8] 视角平滑');
reset(300, 430, 0);
{
  // 真实鼠标输入：每帧 0.02 rad
  let maxLag = 0;
  for (let i = 0; i < 60; i++) {
    W.tYaw += 0.02;
    C.updateCamera(DT);
    maxLag = Math.max(maxLag, Math.abs(W.tYaw - W.yaw));
  }
  check('连续转向时视角跟手（滞后 < 0.06 rad）', maxLag < 0.06, '最大滞后 ' + maxLag.toFixed(4) + ' rad');
  // 瞬间甩头
  const b = W.yaw;
  W.tYaw += 1.0;
  C.updateCamera(DT);
  const jump = Math.abs(W.yaw - b);
  check('瞬间甩头被分摊到多帧（非瞬跳）', jump < 0.6, '首帧转角 ' + (jump * 57.3).toFixed(1) + '°（目标 57.3°）');
  for (let i = 0; i < 40; i++) C.updateCamera(DT);
  check('视角最终收敛到目标', Math.abs(W.yaw - W.tYaw) < 0.01, '偏差 ' + Math.abs(W.yaw - W.tYaw).toFixed(5));
}

/* ================= 汇总 ================= */
console.log('\n=== 汇总 ===');
warns.forEach(w => console.log('  WARN  ' + w));
if (fails.length) {
  console.log('  失败 ' + fails.length + ' 项：' + fails.join('；'));
  process.exitCode = 1;
} else {
  console.log('  全部通过');
}
