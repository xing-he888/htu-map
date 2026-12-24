/* global module */
/**
 * 河南师范大学本部西区 — 西南家属区及周边服务/公建核查增量改进
 *
 * 范围：
 *   1. 西南家属区 31 个住宅体块（东列 11 + 中列 14 + 西列 6）
 *   2. 基建处、教职工活动中心、群体楼、国际教育（4 栋）
 *   3. 河师大附小、河师大幼儿园、家属区门房（证据不足，仅确认贴地，不做编造）
 *
 * 依据航拍图：
 *   - 01_西区航拍01/h05_启智楼.jpg（西南家属区最清晰全景）
 *   - 01_西区航拍01/h15_基建处.jpg（基建处、教职工活动中心及东/中列住宅）
 *   - 01_西区航拍01/h16_教职工生活广场.jpg
 *   - 01_西区航拍01/h14_校医院.jpg（南侧边界及校医院西侧住宅衔接）
 *   - 01_西区航拍01/h12_物理南楼.jpg（物理南楼西侧住宅）
 *   - 01_西区航拍01/h03_田家炳教育书院.jpg（田家炳西侧公建群）
 *   - 02_西区航拍02/h41_师大附小.jpg、03_西区航拍03/h07_师大附小.jpg（附小远景，树冠遮挡明显）
 *
 * 规范：
 *   - Three.js r128 兼容，Y 向上，+X 东，-Z 北
 *   - 仅通过原地替换目标 Group 内部网格生效，不新增重复楼，不修改共享材质
 *   - 所有几何体底面严格 y = 0，水平投影严格限制在原占地 (W × D) 内
 */
function westAudit_family(THREE, envGroup, westBlock, addBox, makeCanvas) {
  if (!THREE || !envGroup || !Array.isArray(envGroup.children)) {
    return { updated: 0, skipped: 0 };
  }

  // ---------- 通用工具 ----------
  var boxGeo = new THREE.BoxGeometry(1, 1, 1);
  var dummy = new THREE.Object3D();
  var tmpColor = new THREE.Color();

  function hashStr(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function makeInstanced(items, roughness, metalness, castShadow, receiveShadow) {
    if (!items.length) return null;
    var mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: roughness,
      metalness: metalness
    });
    var mesh = new THREE.InstancedMesh(boxGeo, mat, items.length);
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(it.color);
      mesh.setColorAt(i, tmpColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = !!castShadow;
    mesh.receiveShadow = !!receiveShadow;
    return mesh;
  }

  function clearGroupKeepSigns(group) {
    var kept = [];
    for (var i = group.children.length - 1; i >= 0; i--) {
      var ch = group.children[i];
      var isSign = ch && ch.isMesh && !ch.isInstancedMesh &&
        ch.geometry && ch.geometry.type === 'PlaneGeometry' &&
        ch.material && ch.material.map;
      if (isSign) {
        kept.push(ch);
      } else {
        group.remove(ch);
      }
    }
    return kept;
  }

  // 安全查找：按精确名称索引（不创建任何新楼）
  var groupByName = {};
  for (var gi = 0; gi < envGroup.children.length; gi++) {
    var g = envGroup.children[gi];
    if (g && g.name) groupByName[g.name] = g;
  }

  // ---------- 1. 西南家属区 31 个住宅体块配置 ----------
  // 分区色板依据 01/h05_启智楼.jpg 与 01/h15_基建处.jpg：
  //   - 东列 (x=-188 / -235)：暖赭黄/淡米黄粉刷，平屋顶+太阳能热水器
  //   - 中列 (x=-308 / -332 / -285)：淡米黄与浅砂岩米灰交替，平屋顶+楼梯间
  //   - 西列 (x=-391)：浅暖灰白/淡米白，平屋顶，区别于东列赭黄
  var HOME_PALETTES = {
    east: [
      { wall: 0xd6ba82, wallAlt: 0xc8ab72, band: 0xbf9f68, trim: 0xe8e0cf, trimDark: 0xc9bfa8, roof: 0x7d807e, plinth: 0x6f6c66, rail: 0xdfd4bf, frame: 0x453e38, glass: 0x455966, door: 0x47382e },
      { wall: 0xceb077, wallAlt: 0xbda06a, band: 0xb59560, trim: 0xe4dccb, trimDark: 0xc4b9a4, roof: 0x858682, plinth: 0x6a6761, rail: 0xdacfb9, frame: 0x433d38, glass: 0x405462, door: 0x44352c },
      { wall: 0xdac28d, wallAlt: 0xcab17c, band: 0xc1a570, trim: 0xebe4d4, trimDark: 0xcbc2ae, roof: 0x787c7d, plinth: 0x726e68, rail: 0xe3dac6, frame: 0x463f39, glass: 0x495d6a, door: 0x4a3b30 }
    ],
    mid: [
      { wall: 0xd3bc91, wallAlt: 0xc3ab80, band: 0xb89f74, trim: 0xe6e0d2, trimDark: 0xc7bfb0, roof: 0x808280, plinth: 0x6c6a65, rail: 0xded6c4, frame: 0x44403b, glass: 0x435765, door: 0x453931 },
      { wall: 0xcabaa0, wallAlt: 0xb9a88e, band: 0xaf9d82, trim: 0xe3ded3, trimDark: 0xc3bcb0, roof: 0x777b7e, plinth: 0x686764, rail: 0xd8d1c2, frame: 0x403e3b, glass: 0x465967, door: 0x403731 },
      { wall: 0xd7c6a4, wallAlt: 0xc6b492, band: 0xbca886, trim: 0xe9e4d8, trimDark: 0xc9c2b5, roof: 0x878885, plinth: 0x706d68, rail: 0xe0d9c9, frame: 0x46413c, glass: 0x415462, door: 0x483b32 }
    ],
    west: [
      { wall: 0xd2cec4, wallAlt: 0xc2beb4, band: 0xb7b2a8, trim: 0xe8e5de, trimDark: 0xc5c1b8, roof: 0x7c8083, plinth: 0x67686a, rail: 0xdcd8cf, frame: 0x3e4144, glass: 0x455866, door: 0x3f3c39 },
      { wall: 0xc9c4b9, wallAlt: 0xb9b3a8, band: 0xaea89d, trim: 0xe2dfd8, trimDark: 0xbfbbb2, roof: 0x848789, plinth: 0x646668, rail: 0xd5d1c8, frame: 0x3b3e42, glass: 0x415462, door: 0x3b3835 },
      { wall: 0xd7d2c7, wallAlt: 0xc7c2b7, band: 0xbbb6ab, trim: 0xebe8e1, trimDark: 0xc8c4bc, roof: 0x75797c, plinth: 0x6a6b6d, rail: 0xe0dcd2, frame: 0x414448, glass: 0x485b69, door: 0x423f3b }
    ]
  };

  function buildHomeBlock(group, spec) {
    var W = spec.w;
    var D = spec.d;
    var F = spec.f;
    var zone = spec.zone;
    var hw = W * 0.5;
    var hd = D * 0.5;

    var seed = hashStr(spec.name);
    var pList = HOME_PALETTES[zone];
    var P = pList[seed % pList.length];

    var floorH = 3.0;
    var plinthH = 0.55;
    var bodyH = F * floorH;
    var roofY = plinthH + bodyH;
    var parapetH = 0.65;

    var mSide = Math.min(0.45, W * 0.04);
    var mBack = Math.min(0.45, D * 0.045);
    var mFront = Math.min(0.95, D * 0.085);
    var bW = W - mSide * 2;
    var bD = D - mBack - mFront;
    var bCZ = (mBack - mFront) * 0.5;
    var fZ = bCZ + bD * 0.5;
    var bZ = bCZ - bD * 0.5;
    var lX = -bW * 0.5;
    var rX = bW * 0.5;

    var solid = [];
    var glass = [];

    function push(list, cx, cy, cz, sx, sy, sz, color, rx) {
      if (sx <= 0.005 || sy <= 0.005 || sz <= 0.005) return;
      var x0 = Math.max(-hw, cx - sx * 0.5);
      var x1 = Math.min(hw, cx + sx * 0.5);
      var z0 = Math.max(-hd, cz - sz * 0.5);
      var z1 = Math.min(hd, cz + sz * 0.5);
      if (x1 - x0 <= 0.005 || z1 - z0 <= 0.005) return;
      list.push({
        x: (x0 + x1) * 0.5,
        y: cy,
        z: (z0 + z1) * 0.5,
        sx: x1 - x0,
        sy: sy,
        sz: z1 - z0,
        color: color,
        rx: rx || 0
      });
    }

    function addS(cx, cy, cz, sx, sy, sz, color, rx) { push(solid, cx, cy, cz, sx, sy, sz, color, rx); }
    function addG(cx, cy, cz, sx, sy, sz, color) { push(glass, cx, cy, cz, sx, sy, sz, color, 0); }

    // 勒脚基座（严格贴地 y=0）
    addS(0, plinthH * 0.5, bCZ, bW + 0.14, plinthH, bD + 0.14, P.plinth);
    // 主墙体
    addS(0, plinthH + bodyH * 0.5, bCZ, bW, bodyH, bD, P.wall);
    // 首层淡色基带（取代原版过重的红棕带）
    addS(0, plinthH + floorH * 0.5, bCZ, bW + 0.04, floorH, bD + 0.04, P.band);

    // 水平楼层腰线
    for (var lf = 1; lf < F; lf++) {
      addS(0, plinthH + lf * floorH, bCZ, bW + 0.14, 0.11, bD + 0.14, lf === 1 ? P.trim : P.trimDark);
    }

    // 檐口
    addS(0, roofY + 0.09, bCZ, bW + 0.24, 0.18, bD + 0.24, P.trim);
    addS(0, roofY + 0.22, bCZ, bW + 0.34, 0.1, bD + 0.34, P.trimDark);

    // 平屋面混凝土板（航拍实证：无深棕色坡屋顶）
    var deckY = roofY + 0.26;
    addS(0, deckY, bCZ, bW + 0.04, 0.1, bD + 0.04, P.roof);

    // 女儿墙及压顶
    var parT = 0.28;
    var parY = deckY + 0.05 + parapetH * 0.5;
    addS(0, parY, fZ - parT * 0.5, bW, parapetH, parT, P.wallAlt);
    addS(0, parY, bZ + parT * 0.5, bW, parapetH, parT, P.wallAlt);
    addS(lX + parT * 0.5, parY, bCZ, parT, parapetH, bD - parT * 2, P.wallAlt);
    addS(rX - parT * 0.5, parY, bCZ, parT, parapetH, bD - parT * 2, P.wallAlt);
    var capY = deckY + 0.05 + parapetH + 0.045;
    addS(0, capY, fZ - parT * 0.5, bW + 0.08, 0.09, parT + 0.08, P.trim);
    addS(0, capY, bZ + parT * 0.5, bW + 0.08, 0.09, parT + 0.08, P.trim);
    addS(lX + parT * 0.5, capY, bCZ, parT + 0.08, 0.09, bD - parT * 2, P.trim);
    addS(rX - parT * 0.5, capY, bCZ, parT + 0.08, 0.09, bD - parT * 2, P.trim);

    // 单元数量（按真实板楼开间约 18~22m/单元估算）
    var unitCount = bW >= 72 ? 4 : bW >= 50 ? 3 : bW >= 34 ? 2 : 1;
    var unitW = bW / unitCount;

    // 屋顶楼梯间 + 太阳能热水器阵列（01/h05、01/h15、01/h14 清晰可见）
    var roofBase = deckY + 0.06;
    for (var u = 0; u < unitCount; u++) {
      var ux = -bW * 0.5 + unitW * (u + 0.5);
      // 楼梯间小出屋面房
      addS(ux, roofBase + 0.95, bCZ - bD * 0.16, 3.2, 1.9, 2.8, P.wallAlt);
      addS(ux, roofBase + 1.96, bCZ - bD * 0.16, 3.45, 0.14, 3.05, P.trimDark);
      // 屋顶太阳能热水器（仅放置低矮简化水箱+集热板，不夸张）
      var solarOffsets = [-unitW * 0.28, unitW * 0.28];
      for (var si = 0; si < solarOffsets.length; si++) {
        var sx = ux + solarOffsets[si];
        var sz = bCZ + bD * 0.14 + ((seed + u + si) % 2 === 0 ? 0 : -0.6);
        if (Math.abs(sx) < bW * 0.5 - 1.6) {
          // 支架/集热板
          addS(sx, roofBase + 0.42, sz, 1.35, 0.08, 1.1, 0x354352, 0.45);
          // 银白色水箱
          addS(sx, roofBase + 0.72, sz - 0.36, 1.32, 0.36, 0.36, 0xd8dcde);
        }
      }
      // 南立面单元门雨棚（+Z 朝向）
      addS(ux, plinthH + 2.48, fZ + 0.42, 2.75, 0.18, 0.84, P.trim);
      addS(ux, plinthH + 1.2, fZ + 0.05, 1.5, 2.32, 0.1, P.frame);
      addS(ux, plinthH + 1.15, fZ + 0.09, 1.3, 2.15, 0.08, P.door);
      addG(ux, plinthH + 2.02, fZ + 0.12, 1.18, 0.36, 0.02, P.glass);
    }

    // 南北立面窗列与阳台（每单元内对称布置）
    var baysPerUnit = Math.max(3, Math.round(unitW / 3.4));
    var bayStep = unitW / baysPerUnit;
    for (var ui = 0; ui < unitCount; ui++) {
      var uLeft = -bW * 0.5 + ui * unitW;
      var uCenter = uLeft + unitW * 0.5;
      for (var bi = 0; bi < baysPerUnit; bi++) {
        var bx = uLeft + bayStep * (bi + 0.5);
        var isStairBay = Math.abs(bx - uCenter) < bayStep * 0.48;
        var isBalcony = !isStairBay && ((bi === 0 || bi === baysPerUnit - 1) || (baysPerUnit >= 5 && bi === 1));

        for (var fl = 0; fl < F; fl++) {
          var cy = plinthH + fl * floorH + floorH * 0.54;
          // --- 南立面 (+Z) ---
          if (!(isStairBay && fl === 0)) {
            if (isBalcony && fl >= 1) {
              var balW = Math.min(bayStep * 0.78, 2.5);
              var balD = 0.55;
              // 阳台底板
              addS(bx, plinthH + fl * floorH + 0.08, fZ + balD * 0.5, balW, 0.14, balD, P.trim);
              // 阳台实墙栏板
              addS(bx, plinthH + fl * floorH + 0.56, fZ + balD - 0.05, balW, 0.84, 0.09, P.rail);
              // 压顶
              addS(bx, plinthH + fl * floorH + 1.0, fZ + balD - 0.04, balW + 0.06, 0.07, 0.12, P.trim);
              // 推拉门窗
              var bw = Math.min(balW * 0.72, 1.55);
              addS(bx, cy - 0.04, fZ + 0.025, bw, 1.65, 0.05, P.frame);
              addG(bx, cy - 0.04, fZ + 0.055, bw - 0.12, 1.5, 0.02, P.glass);
            } else {
              var nw = isStairBay ? 1.15 : 1.42;
              var nh = isStairBay ? 1.25 : 1.45;
              var ny = isStairBay ? cy + 0.25 : cy;
              addS(bx, ny, fZ + 0.025, nw, nh, 0.05, P.frame);
              addG(bx, ny, fZ + 0.055, nw - 0.12, nh - 0.12, 0.02, P.glass);
              addS(bx, ny - nh * 0.5 - 0.05, fZ + 0.06, nw + 0.14, 0.09, 0.1, P.trim);
            }
          }

          // --- 北立面 (-Z) ---
          var backW = isStairBay ? 1.1 : 1.35;
          var backH = isStairBay ? 1.2 : 1.38;
          addS(bx, cy, bZ - 0.025, backW, backH, 0.05, P.frame);
          addG(bx, cy, bZ - 0.055, backW - 0.12, backH - 0.12, 0.02, P.glass);
          addS(bx, cy - backH * 0.5 - 0.05, bZ - 0.06, backW + 0.12, 0.08, 0.09, P.trim);
        }
      }
    }

    // 东西山墙简洁侧窗（避免大面积空白墙）
    if (bD >= 8) {
      var sideZOffsets = [-bD * 0.22, bD * 0.22];
      for (var sfl = 0; sfl < F; sfl++) {
        var scy = plinthH + sfl * floorH + floorH * 0.54;
        for (var szi = 0; szi < sideZOffsets.length; szi++) {
          var szp = bCZ + sideZOffsets[szi];
          addS(lX - 0.025, scy, szp, 0.05, 1.15, 0.9, P.frame);
          addG(lX - 0.055, scy, szp, 0.02, 1.03, 0.78, P.glass);
          addS(rX + 0.025, scy, szp, 0.05, 1.15, 0.9, P.frame);
          addG(rX + 0.055, scy, szp, 0.02, 1.03, 0.78, P.glass);
        }
      }
    }

    clearGroupKeepSigns(group);
    var solidMesh = makeInstanced(solid, 0.88, 0.03, true, true);
    var glassMesh = makeInstanced(glass, 0.22, 0.5, false, true);
    if (solidMesh) group.add(solidMesh);
    if (glassMesh) group.add(glassMesh);
    group.userData.westAudit = 'family-home-flat-roof';
  }

  // ---------- 2. 办公/服务公建群（基建处 / 教职工活动中心 / 群体楼 / 国际教育） ----------
  // 依据 01/h15_基建处.jpg、01/h05_启智楼.jpg、01/h03_田家炳教育书院.jpg：
  // 均非原版红棕色(0xb48361)仓库，而是浅米黄、浅粉白、浅灰白、冷灰白平屋顶低层楼宇。
  var SERVICE_SPECS = [
    {
      name: '基建处',
      w: 33, d: 25, f: 3,
      wall: 0xddd0b8, wallAlt: 0xcfc1a6, band: 0xc4b599,
      trim: 0xeee9de, trimDark: 0xcfc8ba, roof: 0x828482,
      plinth: 0x676561, frame: 0x3f3c38, glass: 0x425766, door: 0x3c434a,
      roofStyle: 'penthouse'
    },
    {
      name: '教职工活动中心',
      w: 33, d: 29, f: 3,
      wall: 0xdfd7d8, wallAlt: 0xd1c8c9, band: 0xcac0c2,
      trim: 0xf1eceb, trimDark: 0xd4cccd, roof: 0x7f8284,
      plinth: 0x686768, frame: 0x433f41, glass: 0x455a69, door: 0x3c434a,
      roofStyle: 'hvac'
    },
    {
      name: '群体楼',
      w: 32, d: 24, f: 3,
      wall: 0xd8d6ce, wallAlt: 0xc9c6bc, band: 0xbfbcb1,
      trim: 0xeceae2, trimDark: 0xcbc8bf, roof: 0x7a7e80,
      plinth: 0x636566, frame: 0x3b3f43, glass: 0x415666, door: 0x384148,
      roofStyle: 'penthouse'
    },
    {
      name: '国际教育',
      w: 37, d: 23, f: 3,
      wall: 0xdde0e2, wallAlt: 0xcfd3d6, band: 0xc4c9ce,
      trim: 0xf1f3f5, trimDark: 0xccd1d6, roof: 0x7c8185,
      plinth: 0x60656a, frame: 0x353c43, glass: 0x3f5b70, door: 0x333e47,
      roofStyle: 'skylight'
    }
  ];

  function buildServiceBlock(group, spec) {
    var W = spec.w;
    var D = spec.d;
    var F = spec.f;
    var hw = W * 0.5;
    var hd = D * 0.5;

    var floorH = 3.45;
    var plinthH = 0.72;
    var bodyH = F * floorH;
    var roofY = plinthH + bodyH;
    var parapetH = 0.68;

    var mSide = Math.min(0.55, W * 0.05);
    var mBack = Math.min(0.55, D * 0.05);
    var mFront = Math.min(1.65, Math.max(0.75, D * 0.1));
    var bW = W - mSide * 2;
    var bD = D - mBack - mFront;
    var bCZ = (mBack - mFront) * 0.5;
    var fZ = bCZ + bD * 0.5;
    var bZ = bCZ - bD * 0.5;
    var lX = -bW * 0.5;
    var rX = bW * 0.5;

    var solid = [];
    var glass = [];

    function push(list, cx, cy, cz, sx, sy, sz, color) {
      if (sx <= 0.005 || sy <= 0.005 || sz <= 0.005) return;
      var x0 = Math.max(-hw, cx - sx * 0.5);
      var x1 = Math.min(hw, cx + sx * 0.5);
      var z0 = Math.max(-hd, cz - sz * 0.5);
      var z1 = Math.min(hd, cz + sz * 0.5);
      if (x1 - x0 <= 0.005 || z1 - z0 <= 0.005) return;
      list.push({
        x: (x0 + x1) * 0.5,
        y: cy,
        z: (z0 + z1) * 0.5,
        sx: x1 - x0,
        sy: sy,
        sz: z1 - z0,
        color: color,
        rx: 0
      });
    }

    function addS(cx, cy, cz, sx, sy, sz, color) { push(solid, cx, cy, cz, sx, sy, sz, color); }
    function addG(cx, cy, cz, sx, sy, sz, color) { push(glass, cx, cy, cz, sx, sy, sz, color); }

    // 勒脚 + 主体 + 首层基带
    addS(0, plinthH * 0.5, bCZ, bW + 0.16, plinthH, bD + 0.16, spec.plinth);
    addS(0, plinthH + bodyH * 0.5, bCZ, bW, bodyH, bD, spec.wall);
    addS(0, plinthH + floorH * 0.5, bCZ, bW + 0.04, floorH, bD + 0.04, spec.band);

    // 水平腰线 + 檐口
    for (var lf = 1; lf < F; lf++) {
      addS(0, plinthH + lf * floorH, bCZ, bW + 0.18, 0.14, bD + 0.18, lf === 1 ? spec.trim : spec.trimDark);
    }
    addS(0, roofY + 0.1, bCZ, bW + 0.28, 0.2, bD + 0.28, spec.trim);
    addS(0, roofY + 0.25, bCZ, bW + 0.42, 0.12, bD + 0.42, spec.trimDark);

    // 平屋面 + 女儿墙
    var deckY = roofY + 0.3;
    addS(0, deckY, bCZ, bW + 0.06, 0.1, bD + 0.06, spec.roof);
    var parT = 0.3;
    var parY = deckY + 0.05 + parapetH * 0.5;
    addS(0, parY, fZ - parT * 0.5, bW, parapetH, parT, spec.wallAlt);
    addS(0, parY, bZ + parT * 0.5, bW, parapetH, parT, spec.wallAlt);
    addS(lX + parT * 0.5, parY, bCZ, parT, parapetH, bD - parT * 2, spec.wallAlt);
    addS(rX - parT * 0.5, parY, bCZ, parT, parapetH, bD - parT * 2, spec.wallAlt);
    var capY = deckY + 0.05 + parapetH + 0.05;
    addS(0, capY, fZ - parT * 0.5, bW + 0.1, 0.1, parT + 0.1, spec.trim);
    addS(0, capY, bZ + parT * 0.5, bW + 0.1, 0.1, parT + 0.1, spec.trim);
    addS(lX + parT * 0.5, capY, bCZ, parT + 0.1, 0.1, bD - parT * 2, spec.trim);
    addS(rX - parT * 0.5, capY, bCZ, parT + 0.1, 0.1, bD - parT * 2, spec.trim);

    // 屋顶设备（克制体量，符合航拍平屋顶观察）
    var rBase = deckY + 0.06;
    if (spec.roofStyle === 'penthouse') {
      addS(-bW * 0.18, rBase + 0.9, bCZ - bD * 0.12, 4.4, 1.8, 3.6, spec.wallAlt);
      addS(-bW * 0.18, rBase + 1.86, bCZ - bD * 0.12, 4.65, 0.14, 3.85, spec.trimDark);
      addS(bW * 0.22, rBase + 0.45, bCZ + 0.6, 2.2, 0.9, 1.5, 0x9aa0a4);
    } else if (spec.roofStyle === 'hvac') {
      addS(bW * 0.2, rBase + 0.85, bCZ - bD * 0.16, 4.0, 1.7, 3.4, spec.wallAlt);
      addS(bW * 0.2, rBase + 1.76, bCZ - bD * 0.16, 4.2, 0.12, 3.6, spec.trimDark);
      addS(-bW * 0.2, rBase + 0.42, bCZ, 3.2, 0.84, 1.8, 0x8f9498);
      addS(-bW * 0.2, rBase + 0.42, bCZ + 2.8, 2.0, 0.84, 1.4, 0x9aa0a4);
    } else {
      // skylight / 国际教育屋顶采光带
      addS(0, rBase + 0.35, bCZ, Math.min(12, bW * 0.38), 0.7, 3.4, spec.trimDark);
      addG(0, rBase + 0.72, bCZ, Math.min(11.4, bW * 0.35), 0.08, 3.0, spec.glass);
      addS(-bW * 0.3, rBase + 0.75, bCZ - bD * 0.14, 3.6, 1.5, 3.0, spec.wallAlt);
    }

    // 四立面窗排 + 壁柱
    function fillFacade(axis, dir, len, face, skipHalf) {
      var pad = 1.4;
      var usable = len - pad * 2;
      var count = Math.max(2, Math.round(usable / 3.4));
      var step = usable / count;
      var winW = Math.min(step * 0.6, 1.75);
      var winH = 1.85;
      for (var i = 0; i < count; i++) {
        var u = -usable * 0.5 + step * (i + 0.5);
        var inSkip = skipHalf > 0 && Math.abs(u) < skipHalf;
        for (var fl = 0; fl < F; fl++) {
          if (inSkip && fl === 0) continue;
          var cy = plinthH + fl * floorH + floorH * 0.54;
          if (axis === 'z') {
            addS(u, cy, face + dir * 0.025, winW, winH, 0.05, spec.frame);
            addG(u, cy, face + dir * 0.056, winW - 0.14, winH - 0.14, 0.022, spec.glass);
            addS(u, cy, face + dir * 0.07, 0.055, winH - 0.1, 0.026, spec.frame);
            addS(u, cy - winH * 0.5 - 0.05, face + dir * 0.055, winW + 0.16, 0.1, 0.11, spec.trim);
          } else {
            addS(face + dir * 0.025, cy, u, 0.05, winH, winW, spec.frame);
            addG(face + dir * 0.056, cy, u, 0.022, winH - 0.14, winW - 0.14, spec.glass);
            addS(face + dir * 0.07, cy, u, 0.026, winH - 0.1, 0.055, spec.frame);
            addS(face + dir * 0.055, cy - winH * 0.5 - 0.05, u, 0.11, 0.1, winW + 0.16, spec.trim);
          }
        }
        // 壁柱
        if (i < count - 1) {
          var pu = -usable * 0.5 + step * (i + 1);
          if (!(skipHalf > 0 && Math.abs(pu) < skipHalf * 0.9)) {
            if (axis === 'z') {
              addS(pu, plinthH + bodyH * 0.5, face + dir * 0.055, 0.28, bodyH, 0.11, spec.trim);
            } else {
              addS(face + dir * 0.055, plinthH + bodyH * 0.5, pu, 0.11, bodyH, 0.28, spec.trim);
            }
          }
        }
      }
    }

    fillFacade('z', 1, bW, fZ, 2.8);
    fillFacade('z', -1, bW, bZ, 0);
    fillFacade('x', -1, bD, lX, 0);
    fillFacade('x', 1, bD, rX, 0);

    // 正门雨棚（与原 westBlock 铭牌位置 signY=3.98, canopyD=1.38 完全对齐）
    var entW = 4.4;
    var doorH = Math.min(floorH * 0.8, 3.05);
    var doorW = 2.55;
    var canopyY = plinthH + doorH + 0.42;
    var canopyD = 1.38;
    // 台阶
    addS(0, plinthH * 0.3, fZ + 0.65, entW + 0.5, plinthH * 0.6, 1.3, spec.plinth);
    addS(0, plinthH * 0.6, fZ + 0.35, entW + 0.2, plinthH * 0.6, 0.7, spec.plinth);
    // 门柱
    addS(-entW * 0.5 + 0.24, plinthH + (doorH + 0.6) * 0.5, fZ + 0.3, 0.48, doorH + 0.6, 0.6, spec.trim);
    addS(entW * 0.5 - 0.24, plinthH + (doorH + 0.6) * 0.5, fZ + 0.3, 0.48, doorH + 0.6, 0.6, spec.trim);
    // 门框+双开门+玻璃
    addS(0, plinthH + doorH * 0.5, fZ + 0.04, doorW + 0.24, doorH + 0.12, 0.12, spec.frame);
    addS(0, plinthH + doorH * 0.36, fZ + 0.08, doorW, doorH * 0.72, 0.09, spec.door);
    addG(-doorW * 0.24, plinthH + doorH * 0.38, fZ + 0.13, doorW * 0.34, doorH * 0.44, 0.024, spec.glass);
    addG(doorW * 0.24, plinthH + doorH * 0.38, fZ + 0.13, doorW * 0.34, doorH * 0.44, 0.024, spec.glass);
    addG(0, plinthH + doorH * 0.85, fZ + 0.12, doorW - 0.16, doorH * 0.2, 0.024, spec.glass);
    // 雨棚横梁（铭牌贴附位置）
    addS(0, canopyY, fZ + canopyD * 0.5, entW + 0.6, 0.34, canopyD, spec.trim);
    addS(0, canopyY + 0.22, fZ + canopyD * 0.5, entW + 0.82, 0.12, canopyD + 0.14, spec.trimDark);

    var keptSigns = clearGroupKeepSigns(group);
    var solidMesh = makeInstanced(solid, 0.86, 0.04, true, true);
    var glassMesh = makeInstanced(glass, 0.18, 0.54, false, true);
    if (solidMesh) group.add(solidMesh);
    if (glassMesh) group.add(glassMesh);
    for (var si = 0; si < keptSigns.length; si++) {
      group.add(keptSigns[si]);
    }
    group.userData.westAudit = 'family-service-palette-and-roof';
  }

  // ---------- 3. 执行 31 栋住宅体块更新 ----------
  var homeSpecs = [];
  // 中列 (14 栋)
  for (var i = 0; i < 10; i++) {
    var z = 5 - i * 23;
    if (i === 0 || i === 1 || i === 5 || i === 7) {
      homeSpecs.push({ name: '家属住宅 -332/' + z, w: 41, d: 13, f: 6, zone: 'mid' });
      homeSpecs.push({ name: '家属住宅 -285/' + z, w: 41, d: 13, f: 6, zone: 'mid' });
    } else {
      homeSpecs.push({ name: '家属住宅 -308/' + z, w: 86, d: 13, f: 6, zone: 'mid' });
    }
  }
  // 西列 (6 栋)
  for (var j = 0; j < 6; j++) {
    var wz = -124 - 17 * j;
    homeSpecs.push({ name: '家属住宅 -391/' + wz, w: 41, d: 10, f: 5, zone: 'west' });
  }
  // 东列东侧 (6 栋)
  for (var k = 0; k < 6; k++) {
    var ez = 5 - 17 * k;
    homeSpecs.push({ name: '家属住宅 -188/' + ez, w: 59, d: 10, f: 6, zone: 'east' });
  }
  // 东列西侧 (5 栋)
  for (var m = 0; m < 5; m++) {
    var ewz = 5 - 17 * m;
    homeSpecs.push({ name: '家属住宅 -235/' + ewz, w: 23, d: 10, f: 6, zone: 'east' });
  }

  var updated = 0;
  var skipped = 0;

  for (var hi = 0; hi < homeSpecs.length; hi++) {
    var hSpec = homeSpecs[hi];
    var hGroup = groupByName[hSpec.name];
    if (hGroup) {
      buildHomeBlock(hGroup, hSpec);
      updated++;
    } else {
      skipped++;
    }
  }

  // ---------- 4. 执行 4 栋办公/服务公建更新 ----------
  for (var si = 0; si < SERVICE_SPECS.length; si++) {
    var sSpec = SERVICE_SPECS[si];
    var sGroup = groupByName[sSpec.name];
    if (sGroup) {
      buildServiceBlock(sGroup, sSpec);
      updated++;
    } else {
      skipped++;
    }
  }

  // ---------- 5. 附小 / 幼儿园 / 门房（证据不足，仅确认贴地，不编造体量） ----------
  var deferredNames = ['河师大附小', '河师大幼儿园', '家属区门房'];
  for (var di = 0; di < deferredNames.length; di++) {
    var dGroup = groupByName[deferredNames[di]];
    if (dGroup) {
      dGroup.position.y = 0;
      dGroup.userData.westAudit = 'pending-verification-no-change';
    }
  }

  return { updated: updated, skipped: skipped };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = westAudit_family;
}
