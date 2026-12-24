/**
 * 河南师范大学本部西区 — 理科、体育与中部服务区核校增量脚本（地面实景 + 航拍复核版）
 *
 * 依据资料（仅限新乡市建设东路 46 号本部西区）：
 * - 地面实景 HTU-West-Refs/地面实景/：
 *   17_生物资源博物馆.jpg、18_旅游学院.jpg、19_生命科学学院.jpg、
 *   20_数学与信息科学学院.jpg、21_球类馆.jpg、22_物理北楼.jpg、
 *   23_化学北楼.jpg、25_综合体育馆.jpg、29_西区田径场.jpg
 * - 航拍参考 HTU-West-Refs/02_西区航拍02、03_西区航拍03 及 00_HTU_2023.jpg
 *
 * 约定：Three.js r128，Y 向上，+X 东，-Z 北，地坪 y = 0。
 * 调用时机：所有建筑创建完毕后调用 westAudit_science(THREE, envGroup, westBlock, addBox, makeCanvas)。
 * 约束：不修改主页面共享材质，不创建重复楼体，不通过整体拉伸冒充增层。
 */
/* exported westAudit_science */
function westAudit_science(THREE, envGroup, westBlock, addBox, makeCanvas) {
  'use strict';
  if (!THREE || !envGroup) return;

  var T = THREE;
  var cubeGeo = new T.BoxGeometry(1, 1, 1);
  var cylGeo = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  var dummy = new T.Object3D();

  // ---- 安全 Canvas 工厂（兼容 [canvas, ctx] 返回值） ----
  function getCanvas(w, h) {
    if (typeof makeCanvas === 'function') {
      var res = makeCanvas(w, h);
      if (Array.isArray(res) && res[0] && res[1]) return res;
    }
    if (typeof document !== 'undefined') {
      var c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')];
    }
    return null;
  }

  function makeSignTexture(text, bg, border, fg, opts) {
    var o = opts || {};
    var cw = o.cw || 512;
    var ch = o.ch || 128;
    var pair = getCanvas(cw, ch);
    if (!pair) return null;
    var c = pair[0], ctx = pair[1];
    if (bg === 'transparent') {
      ctx.clearRect(0, 0, cw, ch);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
    }
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = o.borderW || 7;
      ctx.strokeRect(8, 8, cw - 16, ch - 16);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var fontStack = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
    if (o.vertical) {
      var chars = text.split('');
      var maxFs = Math.floor((ch - 48) / Math.max(1, chars.length) * 0.86);
      var fsV = o.fontSize || Math.min(cw * 0.62, maxFs);
      ctx.font = 'bold ' + fsV + 'px ' + fontStack;
      var step = (ch - 44) / Math.max(1, chars.length);
      for (var i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], cw * 0.5, 22 + step * (i + 0.5));
      }
    } else {
      var fs = o.fontSize || (text.length <= 2 ? 78 : text.length <= 4 ? 62 : text.length <= 7 ? 48 : text.length <= 10 ? 36 : 28);
      ctx.font = 'bold ' + fs + 'px ' + fontStack;
      ctx.fillText(text, cw * 0.5, ch * 0.52, cw - 36);
    }
    var tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeSeamRoofTexture(baseHex, seamLight, seamDark, repeatX, repeatY) {
    var pair = getCanvas(256, 256);
    if (!pair) return null;
    var c = pair[0], ctx = pair[1];
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (var x = 0; x < 256; x += 16) {
      ctx.fillStyle = seamLight;
      ctx.fillRect(x, 0, 2, 256);
      ctx.fillStyle = seamDark;
      ctx.fillRect(x + 13, 0, 3, 256);
    }
    for (var y = 0; y < 256; y += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX || 4, repeatY || 3);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  // ---- 本模块独立材质（绝不修改主页面共享材质） ----
  function stdMat(color, opts) {
    return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.84, metalness: 0.04 }, opts || {}));
  }

  var M = {
    // 物理北楼 & 化学北楼（地面实景 22/23 + 航拍 02/h26, 02/h27）
    beigeWall: stdMat(0xdccdb0),         // 暖米黄瓷砖翼墙
    beigeBand: stdMat(0xc5b28e),
    beigeTrim: stdMat(0xece1c7),
    physHood: stdMat(0xa99288),          // 物理北楼入口方盒：暖粉灰褐花岗岩砖（22_物理北楼.jpg）
    physLowerTan: stdMat(0xc8a57d),      // 物理北楼底层暖赭石墙面
    chemSandstone: stdMat(0xcfb08f),     // 化学北楼入口门廊：暖桃米砂岩色（23_化学北楼.jpg）
    colGraniteLight: stdMat(0xc8ced0, { roughness: 0.58, metalness: 0.08 }), // 浅青灰花岗岩圆柱（22/23）
    plaqueBlack: stdMat(0x232528, { roughness: 0.42, metalness: 0.25 }),
    brassFrame: stdMat(0xc5a254, { roughness: 0.35, metalness: 0.6 }),

    // 数学楼（地面实景 20_数学与信息科学学院.jpg）
    mathBrick: stdMat(0xc48c6b),         // 暖陶粉棕竖向马赛克砖塔
    mathTrim: stdMat(0xe3d6c8),
    mathBoardBlue: stdMat(0x1e60b5, { roughness: 0.55 }),

    // 生命科学学院 / 生物楼群（地面实景 19_生命科学学院.jpg + 航拍 02/h02）
    bioCreamWall: stdMat(0xe3d8bc),      // 浅奶黄/象牙米色砖墙
    bioSagePanel: stdMat(0x6f8b67),      // 窗下豆沙绿/苔绿装饰贴面
    bioPierTan: stdMat(0xc6a57a),        // 柱廊内侧暖赭石墙墩
    bioColGray: stdMat(0xbcc2c0, { roughness: 0.66, metalness: 0.06 }), // 古典灰白圆柱
    bioStepBlue: stdMat(0x1f62c7, { roughness: 0.72 }),
    bioStepGreen: stdMat(0x68b57c, { roughness: 0.72 }),
    terracottaRoof: stdMat(0xb65446, { roughness: 0.72 }),
    terracottaRidge: stdMat(0x8e3d32, { roughness: 0.7 }),

    // 生物资源博物馆（地面实景 17_生物资源博物馆.jpg + 航拍 02/h02）
    museumTan: stdMat(0xc4b082),         // 底层暖卡其/土黄石材基座与方柱
    museumRedFascia: stdMat(0xb4322e, { roughness: 0.55 }), // 白色雨棚红色封边
    greenRoof: stdMat(0x4f7d47, { roughness: 0.92 }),

    // 旅游学院（地面实景 18_旅游学院.jpg）
    tourismBrown: stdMat(0x8e6f4a),      // 土棕/赭褐粗糙拉毛外墙
    tourismConcrete: stdMat(0xcfc3aa),   // 浅米灰混凝土框柱与楼板腰线
    tourismDoorWood: stdMat(0x5b281d, { roughness: 0.58 }),
    tourismTotemRed: stdMat(0x7d2626, { roughness: 0.5 }),

    // 球类馆（地面实景 21_球类馆.jpg + 航拍 02/h07）
    ballWallStone: stdMat(0xb7aea2),     // 暖灰米预制石材墙与竖向壁柱
    ballFasciaWeath: stdMat(0x9e8c68),   // 顶部风化赭黄挑檐女儿墙
    ballCanopyTrim: stdMat(0x9e6e50),    // 入口雨棚暗陶红棕封边
    ballDoorWood: stdMat(0x824d34, { roughness: 0.62 }), // 三组红棕色木质双开门
    ballFinSilver: stdMat(0xaeb6bc, { roughness: 0.42, metalness: 0.42 }),

    // 综合体育馆（地面实景 25_综合体育馆.jpg + 航拍 03/h05）
    gymCreamWall: stdMat(0xe3d6b2),      // 暖米黄竖纹外墙
    gymFasciaSilver: stdMat(0xc3cbd0, { roughness: 0.34, metalness: 0.52 }), // 醒目亮银弧形挑檐封边
    gymTrussDark: stdMat(0x5a6269, { roughness: 0.5, metalness: 0.45 }),
    blueRoofSouth: stdMat(0xffffff, { map: makeSeamRoofTexture('#2f8ab8', 'rgba(255,255,255,0.16)', 'rgba(8,36,56,0.22)', 6, 4), roughness: 0.42, metalness: 0.25 }),
    blueRoofNorth: stdMat(0xffffff, { map: makeSeamRoofTexture('#2676a6', 'rgba(255,255,255,0.15)', 'rgba(8,30,48,0.24)', 6, 4), roughness: 0.42, metalness: 0.26 }),

    // 西区田径场看台（地面实景 29_西区田径场.jpg + 航拍 03/h01）
    seatOrange: stdMat(0xdf6b26, { roughness: 0.72 }),
    seatBlue: stdMat(0x1e59c7, { roughness: 0.72 }),
    seatGreen: stdMat(0x266945, { roughness: 0.72 }),
    seatYellow: stdMat(0xe5a524, { roughness: 0.72 }),
    bannerBurgundy: stdMat(0x8e2729, { roughness: 0.65 }),
    trackBlue: stdMat(0x4aa2d9, { roughness: 0.82 }),
    trackRed: stdMat(0xb84c3e, { roughness: 0.85 }),
    rostrumBase: stdMat(0xd5dbe0),

    // 通用墙面、屋面、玻璃与五金
    whiteWall: stdMat(0xe3e4e0),
    creamWall: stdMat(0xddd4be),
    grayWall: stdMat(0xc2c7c9),
    plinth: stdMat(0x6d7072),
    stepStone: stdMat(0xc3c1ba),
    darkRoof: stdMat(0x45494d, { roughness: 0.92 }),
    weatheredRoof: stdMat(0x6e6a60, { roughness: 0.94 }),
    blueAwning: stdMat(0x1f62c7, { roughness: 0.45, metalness: 0.1 }),
    glassBlue: stdMat(0x3a6e8c, { roughness: 0.22, metalness: 0.35 }),
    glassBlueGreen: stdMat(0x2e6f78, { roughness: 0.2, metalness: 0.36 }),
    glassCurtain: stdMat(0x2472a3, { roughness: 0.16, metalness: 0.46 }),
    glassDark: stdMat(0x334756, { roughness: 0.24, metalness: 0.32 }),
    frameDark: stdMat(0x2f363c, { roughness: 0.6, metalness: 0.2 }),
    frameSilver: stdMat(0xc4ccd1, { roughness: 0.36, metalness: 0.48 }),
    hvac: stdMat(0x9ca2a5, { roughness: 0.65, metalness: 0.2 })
  };

  // ---- 查找与清理既有 Group（先直系子级，后递归回退） ----
  function findGroup(name) {
    for (var i = 0; i < envGroup.children.length; i++) {
      var child = envGroup.children[i];
      if (child && child.name === name) return child;
    }
    return typeof envGroup.getObjectByName === 'function' ? (envGroup.getObjectByName(name) || null) : null;
  }

  function clearGroup(group) {
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  // ---- InstancedMesh 批次构建器（支持立方体 + 圆柱，关闭视锥剔除以防偏移实例消失） ----
  function createBatcher(group) {
    var boxMap = new Map();
    var cylMap = new Map();

    function addTo(targetMap, mat, x, y, z, sx, sy, sz, ry, rz) {
      if (sx <= 0.004 || sy <= 0.004 || sz <= 0.004) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry || 0, rz || 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      if (!targetMap.has(mat)) targetMap.set(mat, []);
      targetMap.get(mat).push(dummy.matrix.clone());
    }

    function add(mat, x, y, z, w, h, d, ry) {
      addTo(boxMap, mat, x, y, z, w, h, d, ry, 0);
    }

    function addCyl(mat, x, y, z, diameter, h) {
      addTo(cylMap, mat, x, y, z, diameter, h, diameter, 0, 0);
    }

    function flushMap(targetMap, geo) {
      targetMap.forEach(function (list, mat) {
        var mesh = new T.InstancedMesh(geo, mat, list.length);
        for (var i = 0; i < list.length; i++) mesh.setMatrixAt(i, list[i]);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
      });
    }

    function flush() {
      flushMap(boxMap, cubeGeo);
      flushMap(cylMap, cylGeo);
    }

    return { add: add, addCyl: addCyl, flush: flush };
  }

  // ---- 四坡屋顶几何（本地原点在屋檐中心 y=0） ----
  function addHipRoof(group, w, d, y, h, cx, cz, roofMat, ridgeMat) {
    var a = w * 0.5, b = d * 0.5;
    var geo = new T.BufferGeometry();
    var verts;
    if (a >= b) {
      var r = Math.max(0.05, a - b);
      var A = [-a, 0, b], B = [a, 0, b], C = [a, 0, -b], D = [-a, 0, -b];
      var L = [-r, h, 0], R = [r, h, 0];
      verts = [A, B, R, A, R, L, B, C, R, C, D, L, C, L, R, D, A, L];
      if (ridgeMat) {
        var rg = new T.Mesh(cubeGeo, ridgeMat);
        rg.position.set(cx, y + h, cz);
        rg.scale.set(r * 2 + 0.35, 0.24, 0.3);
        rg.castShadow = true;
        group.add(rg);
      }
    } else {
      var rz = Math.max(0.05, b - a);
      var A2 = [-a, 0, b], B2 = [a, 0, b], C2 = [a, 0, -b], D2 = [-a, 0, -b];
      var F = [0, h, rz], K = [0, h, -rz];
      verts = [A2, B2, F, B2, C2, K, B2, K, F, C2, D2, K, D2, A2, F, D2, F, K];
      if (ridgeMat) {
        var rg2 = new T.Mesh(cubeGeo, ridgeMat);
        rg2.position.set(cx, y + h, cz);
        rg2.scale.set(0.3, 0.24, rz * 2 + 0.35);
        rg2.castShadow = true;
        group.add(rg2);
      }
    }
    var flat = [];
    for (var i = 0; i < verts.length; i++) flat.push(verts[i][0], verts[i][1], verts[i][2]);
    geo.setAttribute('position', new T.Float32BufferAttribute(flat, 3));
    geo.computeVertexNormals();
    var m = new T.Mesh(geo, roofMat);
    m.position.set(cx, y, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  function addSign(group, text, x, y, z, w, h, ry, bg, border, fg, opts) {
    var tex = makeSignTexture(text, bg || '#1f364d', border, fg || '#f8edd0', opts);
    if (!tex) return;
    var mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: bg === 'transparent'
    });
    var mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry || 0;
    group.add(mesh);
  }

  // ---- 在指定矩形立面排布规则窗列 ----
  function addWindowRow(B, axis, dir, cx, cz, span, face, floors, floorH, startY, winW, winH, glassMat, trimMat, opts) {
    var o = opts || {};
    var pad = o.pad !== undefined ? o.pad : Math.min(1.4, Math.max(0.7, span * 0.06));
    var usable = span - pad * 2;
    if (usable < 1.2) return;
    var spacing = o.spacing || 3.3;
    var count = o.count || Math.max(1, Math.round(usable / spacing));
    var step = usable / count;
    var actualW = Math.min(winW, step * (o.fillRatio || 0.72));
    var frameMat = o.frameMat || M.frameDark;
    for (var i = 0; i < count; i++) {
      var u = (i - (count - 1) * 0.5) * step;
      for (var fl = 0; fl < floors; fl++) {
        var y = startY + fl * floorH + floorH * (o.yRatio || 0.52);
        if (axis === 'z') {
          B.add(frameMat, cx + u, y, face + dir * 0.04, actualW, winH, 0.06);
          B.add(glassMat, cx + u, y, face + dir * 0.075, Math.max(0.2, actualW - 0.14), Math.max(0.25, winH - 0.14), 0.03);
          if (trimMat) B.add(trimMat, cx + u, y - winH * 0.5 - 0.06, face + dir * 0.09, actualW + 0.14, 0.1, 0.16);
          if (o.spandrelMat) B.add(o.spandrelMat, cx + u, y - winH * 0.5 - 0.45, face + dir * 0.035, actualW * 0.96, 0.65, 0.05);
        } else {
          B.add(frameMat, face + dir * 0.04, y, cz + u, 0.06, winH, actualW);
          B.add(glassMat, face + dir * 0.075, y, cz + u, 0.03, Math.max(0.25, winH - 0.14), Math.max(0.2, actualW - 0.14));
          if (trimMat) B.add(trimMat, face + dir * 0.09, y - winH * 0.5 - 0.06, cz + u, 0.16, 0.1, actualW + 0.14);
          if (o.spandrelMat) B.add(o.spandrelMat, face + dir * 0.035, y - winH * 0.5 - 0.45, cz + u, 0.05, 0.65, actualW * 0.96);
        }
      }
    }
  }

  // ---- 通用砖石平屋顶楼体 ----
  function rebuildFlatBoxBuilding(name, w, d, floors, floorH, wallMat, roofMat, trimMat, glassMat, extraFn) {
    var g = findGroup(name);
    if (!g) return null;
    clearGroup(g);
    var B = createBatcher(g);
    var plinthH = 0.65;
    var h = floors * floorH;
    var roofY = plinthH + h;

    B.add(M.plinth, 0, plinthH * 0.5, 0, w + 0.14, plinthH, d + 0.14);
    B.add(wallMat, 0, plinthH + h * 0.5, 0, w, h, d);
    for (var fl = 1; fl <= floors; fl++) {
      var bandH = fl === floors ? 0.28 : 0.14;
      B.add(trimMat, 0, plinthH + fl * floorH, 0, w + 0.24, bandH, d + 0.24);
    }
    B.add(roofMat, 0, roofY + 0.08, 0, w - 0.3, 0.16, d - 0.3);
    var pH = 0.62;
    B.add(wallMat, 0, roofY + pH * 0.5, d * 0.5 - 0.14, w, pH, 0.28);
    B.add(wallMat, 0, roofY + pH * 0.5, -d * 0.5 + 0.14, w, pH, 0.28);
    B.add(wallMat, w * 0.5 - 0.14, roofY + pH * 0.5, 0, 0.28, pH, d - 0.56);
    B.add(wallMat, -w * 0.5 + 0.14, roofY + pH * 0.5, 0, 0.28, pH, d - 0.56);

    addWindowRow(B, 'z', 1, 0, 0, w, d * 0.5, floors, floorH, plinthH, 1.85, floorH * 0.55, glassMat, trimMat);
    addWindowRow(B, 'z', -1, 0, 0, w, -d * 0.5, floors, floorH, plinthH, 1.85, floorH * 0.55, glassMat, trimMat);
    addWindowRow(B, 'x', 1, 0, 0, d, w * 0.5, floors, floorH, plinthH, 1.65, floorH * 0.55, glassMat, trimMat);
    addWindowRow(B, 'x', -1, 0, 0, d, -w * 0.5, floors, floorH, plinthH, 1.65, floorH * 0.55, glassMat, trimMat);

    if (typeof extraFn === 'function') extraFn(g, B, roofY, plinthH);
    B.flush();
    return g;
  }

  // ---- 多翼暖米黄理科实验楼（物理北楼 / 化学北楼） ----
  // 航拍 02/h26, 02/h27, 03/h27, 03/h28 + 地面实景 22_物理北楼.jpg, 23_化学北楼.jpg
  function rebuildScienceComb(name, totalW, wingD, wingGap, floors, floorH, spineX, variant) {
    var g = findGroup(name);
    if (!g) return;
    clearGroup(g);
    var B = createBatcher(g);
    var plinthH = 0.7;
    var h = floors * floorH;
    var roofY = plinthH + h;
    var zOffsets = [-(wingD + wingGap) * 0.5, (wingD + wingGap) * 0.5];

    // 两道东西向暖米黄瓷砖主翼（航拍估算约 6 层，地面近景仅拍到首二/三层门廊）
    for (var wi = 0; wi < zOffsets.length; wi++) {
      var wz = zOffsets[wi];
      B.add(M.plinth, 0, plinthH * 0.5, wz, totalW + 0.2, plinthH, wingD + 0.2);
      B.add(M.beigeWall, 0, plinthH + h * 0.5, wz, totalW, h, wingD);
      for (var fl = 1; fl <= floors; fl++) {
        B.add(M.beigeTrim, 0, plinthH + fl * floorH, wz, totalW + 0.28, fl === floors ? 0.34 : 0.16, wingD + 0.28);
      }
      B.add(M.weatheredRoof, 0, roofY + 0.08, wz, totalW - 0.3, 0.16, wingD - 0.3);
      B.add(M.beigeWall, 0, roofY + 0.38, wz + wingD * 0.5 - 0.14, totalW, 0.76, 0.28);
      B.add(M.beigeWall, 0, roofY + 0.38, wz - wingD * 0.5 + 0.14, totalW, 0.76, 0.28);
      B.add(M.beigeWall, totalW * 0.5 - 0.14, roofY + 0.38, wz, 0.28, 0.76, wingD - 0.56);
      B.add(M.beigeWall, -totalW * 0.5 + 0.14, roofY + 0.38, wz, 0.28, 0.76, wingD - 0.56);

      addWindowRow(B, 'z', 1, 0, wz, totalW - 4, wz + wingD * 0.5, floors, floorH, plinthH, 2.0, floorH * 0.56, M.glassBlue, M.beigeTrim);
      addWindowRow(B, 'z', -1, 0, wz, totalW - 4, wz - wingD * 0.5, floors, floorH, plinthH, 2.0, floorH * 0.56, M.glassBlue, M.beigeTrim);
      addWindowRow(B, 'x', -1, 0, wz, wingD - 2, -totalW * 0.5, floors, floorH, plinthH, 1.6, floorH * 0.54, M.glassBlue, M.beigeTrim);

      // 东端（+X）竖向蓝玻楼梯间塔楼（航拍显著特征，化学北楼 23 号右上角亦可见）
      var tx = totalW * 0.5 + 1.1;
      B.add(M.beigeBand, tx, (roofY + 2.2) * 0.5, wz, 3.2, roofY + 2.2, wingD * 0.62);
      B.add(M.glassCurtain, tx + 1.64, plinthH + h * 0.52, wz, 0.08, h * 0.9, wingD * 0.38);
      B.add(M.frameSilver, tx + 1.69, plinthH + h * 0.52, wz, 0.09, h * 0.92, 0.12);
      B.add(M.beigeTrim, tx, roofY + 2.25, wz, 3.5, 0.28, wingD * 0.68);

      for (var hx = -totalW * 0.32; hx <= totalW * 0.32; hx += totalW * 0.32) {
        B.add(M.hvac, hx, roofY + 0.72, wz, 2.6, 1.1, 2.0);
      }
    }

    // 中部连接连廊
    var connD = wingGap + 1.0;
    var connW = 14.0;
    var connX = spineX;
    B.add(M.beigeWall, connX, plinthH + (h - floorH * 0.35) * 0.5, 0, connW, h - floorH * 0.35, connD);
    B.add(M.weatheredRoof, connX, plinthH + (h - floorH * 0.35) + 0.08, 0, connW - 0.3, 0.16, connD - 0.3);
    addWindowRow(B, 'x', -1, connX, 0, connD - 1.5, connX - connW * 0.5, floors - 1, floorH, plinthH, 2.0, floorH * 0.58, M.glassCurtain, M.beigeTrim);

    // 东侧（+X）地面实景核校主入口门廊
    var pFace = connX + connW * 0.5;
    if (variant === 'physics') {
      // 22_物理北楼.jpg：粉灰褐方盒挑檐 + 宽条蓝玻窗 + 2 根浅青灰花岗岩圆柱 + 暖赭石底层墙 + 黑金院牌
      B.add(M.stepStone, pFace + 2.6, 0.28, 0, 5.2, 0.56, 15.6);
      B.add(M.stepStone, pFace + 3.8, 0.14, 0, 2.4, 0.28, 16.4);
      B.add(M.physLowerTan, pFace + 0.2, 2.8, 0, 0.4, 4.6, 14.4);
      B.add(M.glassDark, pFace + 0.45, 2.75, 0, 0.12, 4.2, 7.6);
      B.add(M.brassFrame, pFace + 0.54, 1.85, 0, 0.08, 2.5, 2.8);
      // 两根大圆柱
      B.addCyl(M.colGraniteLight, pFace + 4.0, 2.85, -6.2, 0.92, 4.8);
      B.addCyl(M.colGraniteLight, pFace + 4.0, 2.85, 6.2, 0.92, 4.8);
      // 挑出方盒门头（粉灰褐瓷砖 + 宽条蓝玻横窗）
      B.add(M.physHood, pFace + 2.5, 7.2, 0, 5.0, 3.8, 15.6);
      B.add(M.glassCurtain, pFace + 5.06, 7.25, 0, 0.1, 1.75, 11.4);
      B.add(M.frameSilver, pFace + 5.12, 7.25, 0, 0.06, 1.78, 0.08);
      // 两侧黑底金字铭牌墙（左：物理学院，右：电子与电气工程学院）
      B.add(M.plaqueBlack, pFace + 0.46, 2.7, -5.2, 0.08, 2.2, 2.4);
      B.add(M.plaqueBlack, pFace + 0.46, 2.7, 5.2, 0.08, 2.2, 2.4);
      addSign(g, '物理学院', pFace + 0.52, 3.35, -5.2, 2.1, 0.46, Math.PI * 0.5, '#202226', '#bfa059', '#f2d98e', { fontSize: 56 });
      addSign(g, '电子与电气工程学院', pFace + 0.52, 3.35, 5.2, 2.3, 0.46, Math.PI * 0.5, '#202226', '#bfa059', '#f2d98e', { fontSize: 34 });
    } else {
      // 23_化学北楼.jpg：暖桃米砂岩宽门廊 + 4 根浅灰花岗岩圆柱 + 通高蓝玻幕墙三门 + 金字“化学化工学院”
      B.add(M.stepStone, pFace + 2.8, 0.3, 0, 5.6, 0.6, 16.4);
      B.add(M.stepStone, pFace + 4.1, 0.15, 0, 2.6, 0.3, 17.2);
      // 通高蓝玻幕墙与三组银框玻璃门
      B.add(M.glassCurtain, pFace + 0.4, 4.1, 0, 0.14, 7.2, 13.6);
      for (var gm = -4.2; gm <= 4.2; gm += 4.2) {
        B.add(M.frameSilver, pFace + 0.52, 2.0, gm, 0.08, 2.6, 2.2);
      }
      // 4 根圆柱（3 开间）
      [-6.8, -2.3, 2.3, 6.8].forEach(function (cz) {
        B.addCyl(M.colGraniteLight, pFace + 4.2, 4.15, cz, 0.9, 7.2);
      });
      // 上部砂岩额枋 + 通长水平蓝玻带窗
      B.add(M.chemSandstone, pFace + 2.7, 9.6, 0, 5.4, 3.8, 16.4);
      B.add(M.glassCurtain, pFace + 5.46, 10.35, 0, 0.1, 1.9, 13.6);
      B.add(M.frameSilver, pFace + 5.52, 10.35, 0, 0.06, 0.08, 13.6);
      addSign(g, '化学化工学院', pFace + 5.48, 8.55, 0, 7.8, 1.15, Math.PI * 0.5, 'transparent', null, '#e5c166', { fontSize: 64 });
    }

    B.flush();
  }

  // =========================================================================
  // 1. 物理北楼（-190, -469）
  //    依据：22_物理北楼.jpg + 02/h26, 03/h28
  // =========================================================================
  rebuildScienceComb('物理北楼', 52, 12.5, 13.0, 6, 3.8, -6, 'physics');

  // =========================================================================
  // 2. 化学北楼（-190, -517）
  //    依据：23_化学北楼.jpg + 02/h27, 03/h27
  // =========================================================================
  rebuildScienceComb('化学北楼', 54, 12.5, 13.0, 6, 3.8, 2, 'chemistry');

  // =========================================================================
  // 3. 数学楼（-190, -366）：U 形向东开口 + 暖陶粉棕砖塔竖排金字“数学楼” + 通高蓝玻幕墙与顶部格栅
  //    依据：20_数学与信息科学学院.jpg + 02/h01, 03/h30
  // =========================================================================
  (function () {
    var g = findGroup('数学楼');
    if (!g) return;
    clearGroup(g);
    var B = createBatcher(g);
    var floors = 5, floorH = 3.7, plinthH = 0.65;
    var h = floors * floorH, roofY = plinthH + h;
    var wingW = 54, wingD = 10.5, gap = 12;
    var zN = -(wingD + gap) * 0.5, zS = (wingD + gap) * 0.5;

    [zN, zS].forEach(function (wz) {
      B.add(M.plinth, 0, plinthH * 0.5, wz, wingW + 0.16, plinthH, wingD + 0.16);
      B.add(M.mathBrick, 0, plinthH + h * 0.5, wz, wingW, h, wingD);
      for (var fl = 1; fl <= floors; fl++) {
        B.add(M.mathTrim, 0, plinthH + fl * floorH, wz, wingW + 0.24, fl === floors ? 0.3 : 0.14, wingD + 0.24);
      }
      B.add(M.weatheredRoof, 0, roofY + 0.08, wz, wingW - 0.3, 0.16, wingD - 0.3);
      addWindowRow(B, 'z', 1, 0, wz, wingW - 2, wz + wingD * 0.5, floors, floorH, plinthH, 1.9, floorH * 0.56, M.glassBlue, M.mathTrim);
      addWindowRow(B, 'z', -1, 0, wz, wingW - 2, wz - wingD * 0.5, floors, floorH, plinthH, 1.9, floorH * 0.56, M.glassBlue, M.mathTrim);
      addWindowRow(B, 'x', 1, 0, wz, wingD - 1.5, wingW * 0.5, floors, floorH, plinthH, 1.5, floorH * 0.54, M.glassBlue, M.mathTrim);
    });

    // 西侧闭合翼
    B.add(M.mathBrick, -wingW * 0.5 + 6, plinthH + h * 0.5, 0, 12, h, gap + 0.6);
    B.add(M.weatheredRoof, -wingW * 0.5 + 6, roofY + 0.08, 0, 11.7, 0.16, gap + 0.3);
    addWindowRow(B, 'x', -1, -wingW * 0.5 + 6, 0, gap, -wingW * 0.5, floors, floorH, plinthH, 2.0, floorH * 0.56, M.glassBlue, M.mathTrim);

    // 东向（+X）主入口：20_数学与信息科学学院.jpg
    // 左右通高蓝玻幕墙 + 银竖梃 + 顶部镂空格栅 + 中央高耸陶粉棕砖塔竖排金字“数学楼”
    var towerX = 12.0;
    B.add(M.mathBrick, towerX, plinthH + (h + 1.6) * 0.5, 0, 4.6, h + 1.6, 5.2);
    // 两侧通高蓝玻幕墙翼
    B.add(M.glassCurtain, towerX - 0.8, plinthH + (h - 0.6) * 0.5, -6.4, 0.6, h - 0.6, 7.6);
    B.add(M.glassCurtain, towerX - 0.8, plinthH + (h - 0.6) * 0.5, 6.4, 0.6, h - 0.6, 7.6);
    [-9.2, -6.4, -3.6, 3.6, 6.4, 9.2].forEach(function (mz) {
      B.add(M.frameSilver, towerX - 0.45, plinthH + (h - 0.6) * 0.5, mz, 0.14, h - 0.6, 0.24);
    });
    // 顶部横向镂空格栅连梁（透天槽）
    B.add(M.mathBrick, towerX - 0.5, roofY + 0.55, 0, 1.4, 1.1, 20.6);
    for (var lz = -9.0; lz <= 9.0; lz += 1.8) {
      if (Math.abs(lz) > 2.8) {
        B.add(M.mathBrick, towerX - 0.5, roofY - 0.4, lz, 1.1, 1.4, 0.36);
      }
    }
    // 齐平金框双开玻璃门（无外挑大白雨棚）
    B.add(M.brassFrame, towerX - 0.42, 1.75, -6.4, 0.12, 2.7, 2.6);
    B.add(M.brassFrame, towerX - 0.42, 1.75, 6.4, 0.12, 2.7, 2.6);
    // 砖塔下部黑金铭牌阵与蓝色师资展板
    B.add(M.plaqueBlack, towerX + 2.34, 5.2, 0, 0.08, 3.1, 3.8);
    B.add(M.mathBoardBlue, towerX + 2.36, 2.1, 0, 0.1, 2.4, 4.4);
    addSign(g, '数学楼', towerX + 2.38, 12.2, 0, 2.9, 8.6, Math.PI * 0.5, 'transparent', null, '#e8c468', { vertical: true, cw: 128, ch: 384, fontSize: 82 });

    B.flush();
  })();

  // =========================================================================
  // 4. 球类馆（-190, -417）：暖灰米石材 + 3 排窗列 + 顶部 7 根银竖翅 + 暗陶棕封边雨棚 + 3 组红棕木门
  //    依据：21_球类馆.jpg + 02/h07, 03/h29
  // =========================================================================
  (function () {
    var g = findGroup('球类馆');
    if (!g) return;
    clearGroup(g);
    var B = createBatcher(g);
    var w = 54, d = 34, h = 11.4, plinthH = 0.7;
    B.add(M.stepStone, 0, plinthH * 0.5, 0, w + 0.4, plinthH, d + 0.4);
    B.add(M.ballWallStone, 0, plinthH + h * 0.5, 0, w, h, d);
    // 顶部风化赭黄挑檐女儿墙
    B.add(M.ballFasciaWeath, 0, plinthH + h + 0.55, 0, w + 1.8, 1.45, d + 1.8);
    // 3 排规则采光窗（修正原仅 1 排高窗错误）
    var winFloors = 3, winFH = (h - 1.2) / winFloors;
    addWindowRow(B, 'z', 1, 0, 0, w - 4, d * 0.5, winFloors, winFH, plinthH + 0.4, 2.6, winFH * 0.48, M.glassDark, M.frameSilver);
    addWindowRow(B, 'z', -1, 0, 0, w - 4, -d * 0.5, winFloors, winFH, plinthH + 0.4, 2.6, winFH * 0.48, M.glassDark, M.frameSilver);
    addWindowRow(B, 'x', -1, 0, 0, d - 4, -w * 0.5, winFloors, winFH, plinthH + 0.4, 2.4, winFH * 0.48, M.glassDark, M.frameSilver);
    // 东向（+X）主立面：两侧 3 排窗列 + 竖向壁柱 + 中央实墙
    [-11.8, 11.8].forEach(function (sz) {
      addWindowRow(B, 'x', 1, 0, sz, 9.6, w * 0.5, winFloors, winFH, plinthH + 0.4, 3.0, winFH * 0.46, M.glassDark, M.frameSilver, { count: 2 });
    });
    [-15.2, -11.8, -8.2, 8.2, 11.8, 15.2].forEach(function (pz) {
      B.add(M.ballWallStone, w * 0.5 + 0.35, plinthH + h * 0.5, pz, 0.7, h, 0.58);
    });
    // 入口前石材踏步
    B.add(M.stepStone, w * 0.5 + 2.2, 0.32, 0, 4.4, 0.64, 18.0);
    B.add(M.stepStone, w * 0.5 + 3.4, 0.16, 0, 2.0, 0.32, 19.0);
    // 3 组红棕木质双开门
    [-4.2, 0, 4.2].forEach(function (dz) {
      B.add(M.ballDoorWood, w * 0.5 + 0.08, plinthH + 1.8, dz, 0.16, 3.1, 2.45);
    });
    // 暗陶棕封边平雨棚
    B.add(M.ballCanopyTrim, w * 0.5 + 1.65, plinthH + 3.85, 0, 3.3, 0.46, 13.8);
    // 中央墙面 3 块深底金字方牌：“球” | “类” | “馆”
    var plaques = [
      { ch: '球', z: -3.2 },
      { ch: '类', z: 0 },
      { ch: '馆', z: 3.2 }
    ];
    plaques.forEach(function (p) {
      addSign(g, p.ch, w * 0.5 + 0.12, plinthH + 6.95, p.z, 1.45, 1.45, Math.PI * 0.5, '#26343c', '#c8aa66', '#e7c66c', { cw: 128, ch: 128, fontSize: 80 });
    });
    // 顶部正中 7 根竖向亮银金属挑翅
    for (var fi = -3; fi <= 3; fi++) {
      B.add(M.ballFinSilver, w * 0.5 + 1.15, plinthH + h + 0.45, fi * 1.9, 0.9, 2.35, 0.38);
    }
    // 低坡深灰屋面（航拍 02/h07, 03/h29）
    addHipRoof(g, w + 0.8, d + 0.8, plinthH + h + 1.25, 2.1, 0, 0, M.darkRoof, M.frameDark);
    B.flush();
  })();

  // =========================================================================
  // 5. 综合体育馆（0, -651）：双段高低错落 + 亮银弧形挑檐封边 + 中部钢网架露天大台阶 + 蓝色压型金属顶面
  //    依据：25_综合体育馆.jpg + 03/h05, 02/h43
  // =========================================================================
  (function () {
    var g = findGroup('综合体育馆');
    if (!g) return;
    clearGroup(g);
    var B = createBatcher(g);

    // 南段（+Z）：较矮翼（地面照片 25 左侧）
    var sW = 42, sD = 26, sH = 10.2, sZ = 15.0;
    B.add(M.plinth, 0, 0.35, sZ, sW + 0.4, 0.7, sD + 0.4);
    B.add(M.gymCreamWall, 0, 0.7 + sH * 0.5, sZ, sW, sH, sD);
    addWindowRow(B, 'z', 1, 0, sZ, sW - 6, sZ + sD * 0.5, 2, 4.4, 0.9, 3.0, 2.8, M.glassBlueGreen, M.frameSilver);
    addWindowRow(B, 'x', 1, 0, sZ, sD - 5, sW * 0.5, 2, 4.4, 0.9, 2.8, 2.8, M.glassBlueGreen, M.frameSilver);
    addWindowRow(B, 'x', -1, 0, sZ, sD - 5, -sW * 0.5, 2, 4.4, 0.9, 2.8, 2.8, M.glassBlueGreen, M.frameSilver);
    // 醒目亮银厚弧形挑檐封边（25_综合体育馆.jpg 主视觉特征）
    B.add(M.gymFasciaSilver, 0, 0.7 + sH + 0.65, sZ, sW + 5.2, 1.5, sD + 5.2);
    addHipRoof(g, sW + 2.8, sD + 2.8, 0.7 + sH + 1.4, 3.8, 0, sZ, M.blueRoofSouth, M.frameSilver);

    // 北段（-Z）：较高翼（地面照片 25 右侧）
    var nW = 42, nD = 26, nH = 13.6, nZ = -15.0;
    B.add(M.plinth, 0, 0.35, nZ, nW + 0.4, 0.7, nD + 0.4);
    B.add(M.gymCreamWall, 0, 0.7 + nH * 0.5, nZ, nW, nH, nD);
    // 底层深凹柱廊 + 通高蓝绿玻窗 + 二层横窗 + 顶部高窗带
    addWindowRow(B, 'x', 1, 0, nZ, nD - 5, nW * 0.5, 2, 5.4, 1.0, 3.0, 3.4, M.glassBlueGreen, M.frameSilver);
    addWindowRow(B, 'x', -1, 0, nZ, nD - 5, -nW * 0.5, 2, 5.4, 1.0, 3.0, 3.4, M.glassBlueGreen, M.frameSilver);
    addWindowRow(B, 'z', -1, 0, nZ, nW - 6, nZ - nD * 0.5, 2, 5.4, 1.0, 3.0, 3.4, M.glassBlueGreen, M.frameSilver);
    for (var px = -14; px <= 14; px += 7) {
      B.add(M.gymCreamWall, px, 3.2, nZ + nD * 0.5 + 1.4, 0.9, 5.2, 0.9);
    }
    B.add(M.glassBlueGreen, -2, 8.8, nZ + nD * 0.5 + 0.08, 28, 3.0, 0.12);
    B.add(M.glassBlueGreen, -2, 11.6, nZ + nD * 0.5 + 0.08, 28, 1.05, 0.12);
    // 醒目亮银厚弧形挑檐封边
    B.add(M.gymFasciaSilver, 0, 0.7 + nH + 0.85, nZ, nW + 5.6, 1.9, nD + 5.6);
    addHipRoof(g, nW + 2.8, nD + 2.8, 0.7 + nH + 1.8, 4.8, 0, nZ, M.blueRoofNorth, M.frameSilver);

    // 紧邻大台阶的两条竖向蓝绿玻璃楼梯间带
    B.add(M.glassBlueGreen, -14.5, 6.6, sZ - sD * 0.5 - 0.1, 3.4, 10.6, 0.18);
    B.add(M.glassBlueGreen, -14.5, 7.6, nZ + nD * 0.5 + 0.1, 3.4, 12.6, 0.18);

    // 中部露天钢网架棚 + 两段平行宽大室外楼梯（25_综合体育馆.jpg 正中核心特征）
    B.add(M.gymTrussDark, -11.5, 11.2, 0, 12.0, 0.65, 12.5);
    for (var ts = 0; ts < 10; ts++) {
      var sy = 0.4 + ts * 0.55;
      var sx = -2.2 - ts * 0.88;
      B.add(M.stepStone, sx, sy * 0.5, -1.8, 0.92, sy, 3.8);
      B.add(M.stepStone, sx, sy * 0.5, 3.2, 0.92, sy, 3.2);
    }
    B.add(M.frameSilver, -6.2, 3.8, -3.7, 9.6, 0.1, 0.1);
    B.add(M.frameSilver, -6.2, 3.8, 0.1, 9.6, 0.1, 0.1);

    B.flush();
  })();

  // =========================================================================
  // 6. 西区田径场看台与主席台（-233, -620，局部 +Z 东场蓝跑道，-Z 西场红跑道）
  //    依据：29_西区田径场.jpg + 03/h01, 03/h27
  // =========================================================================
  (function () {
    var g = findGroup('西区田径场看台与主席台');
    if (!g) return;
    if (g.userData && g.userData.westAuditDone) return;
    g.userData = g.userData || {};
    g.userData.westAuditDone = true;

    var B = createBatcher(g);

    // 东侧（+Z）：29_西区田径场.jpg 核校对称色块看台（外橙 → 中蓝 → 内深绿）+ 主席台蓝边钢网架罩棚
    var segments = [
      { cx: -32, w: 12, mat: M.seatOrange },
      { cx: -20, w: 12, mat: M.seatBlue },
      { cx: -9, w: 10, mat: M.seatGreen },
      { cx: 9, w: 10, mat: M.seatGreen },
      { cx: 20, w: 12, mat: M.seatBlue },
      { cx: 32, w: 12, mat: M.seatOrange }
    ];
    for (var s = 0; s < segments.length; s++) {
      var seg = segments[s];
      for (var row = 0; row < 8; row++) {
        var ry = 1.65 + row * 0.42;
        var rz = 1.6 + row * 0.72;
        B.add(seg.mat, seg.cx, ry + 0.08, rz, seg.w - 0.35, 0.16, 0.62);
      }
      // 底层浅灰粉刷墙与深红横幅带
      B.add(M.rostrumBase, seg.cx, 0.85, 7.6, seg.w, 1.7, 0.4);
      B.add(M.bannerBurgundy, seg.cx, 1.85, 7.82, seg.w - 0.3, 0.42, 0.08);
    }
    // 东侧中央主席台：亮蓝封边水平钢网架顶棚 + 4 根浅灰支柱
    B.add(M.rostrumBase, 0, 1.25, 4.8, 16.0, 2.5, 5.6);
    B.add(M.seatBlue, 0, 7.35, 4.6, 17.6, 0.45, 7.2);
    B.add(M.frameSilver, 0, 7.05, 4.6, 17.0, 0.25, 6.8);
    [-6.6, -2.2, 2.2, 6.6].forEach(function (cx) {
      B.add(M.rostrumBase, cx, 4.6, 6.8, 0.48, 4.6, 0.48);
    });
    // 东场与西场已有地面贴图，不再重复添加跑道边沿提示带（避免与两灯塔包围盒冲突）

    // 西侧（-Z）：保留航拍背靠背西场看台
    for (var j = 0; j < 10; j++) {
      var y = 0.8 + j * 0.42;
      var z = -8.6 - j * 0.82;
      B.add(M.grayWall, 0, y * 0.5, z, 72, y, 0.84);
      var bandMat = j % 3 === 1 ? M.seatYellow : M.seatBlue;
      B.add(bandMat, 0, y + 0.08, z, 70, 0.14, 0.62);
    }
    B.flush();
  })();

  // =========================================================================
  // 7. 生物西楼（-291, -317）、生物东楼（-201, -306）、生物楼连接段（-246, -309）
  //    依据：19_生命科学学院.jpg + 02/h02, 02/h08, 02/h38
  //    浅奶黄瓷砖 + 豆沙绿窗下饰板 + 古典双柱门廊 + 3 扇顶层拱窗 + 蓝绿彩绘台阶 + 红瓦四坡顶
  // =========================================================================
  function rebuildBioWing(name, w, d, floors, withMainPortico) {
    rebuildFlatBoxBuilding(name, w, d, floors, 3.65, M.bioCreamWall, M.bioCreamWall, M.beigeTrim, M.glassBlue, function (g, B, roofY, plinthH) {
      // 豆沙绿窗下装饰带（19_生命科学学院.jpg）
      addWindowRow(B, 'z', 1, 0, 0, w - 3, d * 0.5, floors - 1, 3.65, plinthH + 3.65, 1.85, 1.9, M.glassBlue, M.beigeTrim, { spandrelMat: M.bioSagePanel });
      if (withMainPortico) {
        var pz = d * 0.5;
        // 中央突出五层门廊主体（顶部 3 扇拱窗意象）
        B.add(M.bioCreamWall, 0, plinthH + (floors * 3.65) * 0.5, pz + 0.7, 16.4, floors * 3.65, 1.6);
        [-4.2, 0, 4.2].forEach(function (ax) {
          B.add(M.glassBlue, ax, plinthH + 4.45 * 3.65, pz + 1.56, 2.8, 2.2, 0.12);
          B.add(M.frameSilver, ax, plinthH + 4.45 * 3.65, pz + 1.62, 0.1, 2.2, 0.08);
        });
        // 前伸双层古典门廊（2 对并排浅灰白圆柱）+ 暖赭石内墙 + 两侧黑金院牌墩
        B.add(M.bioPierTan, -7.8, 4.1, pz + 1.8, 2.4, 7.6, 2.2);
        B.add(M.bioPierTan, 7.8, 4.1, pz + 1.8, 2.4, 7.6, 2.2);
        B.add(M.plaqueBlack, -7.8, 4.0, pz + 2.95, 1.35, 5.2, 0.08);
        B.add(M.plaqueBlack, 7.8, 4.0, pz + 2.95, 1.35, 5.2, 0.08);
        B.add(M.glassDark, 0, 3.9, pz + 0.9, 12.8, 6.8, 0.14);
        [-5.2, -3.7, 3.7, 5.2].forEach(function (cx) {
          B.addCyl(M.bioColGray, cx, 4.2, pz + 4.8, 0.88, 7.4);
        });
        // 门廊檐口 + 红金色“生命科学学院”
        B.add(M.bioCreamWall, 0, 8.2, pz + 3.2, 18.8, 1.35, 4.8);
        addSign(g, '生命科学学院', 0, 9.25, pz + 1.62, 13.0, 1.25, 0, 'transparent', null, '#b34b2e', { fontSize: 66 });
        // 蓝绿彩绘宽台阶（“I ♥ 生科”意象）
        B.add(M.bioStepGreen, 0, 0.56, pz + 4.8, 22.0, 0.32, 3.8);
        B.add(M.bioStepBlue, 0, 0.24, pz + 6.9, 25.0, 0.48, 2.6);
        addSign(g, '崇实维新', 5.8, 1.15, pz + 5.7, 3.4, 0.72, 0, '#1f62c7', '#dce9f2', '#ffffff', { fontSize: 56 });
      }
      addHipRoof(g, w + 1.6, d + 1.6, roofY + 0.25, 4.2, 0, 0, M.terracottaRoof, M.terracottaRidge);
    });
  }
  rebuildBioWing('生物西楼', 71, 21, 5, false);
  rebuildBioWing('生物东楼', 72, 20, 5, true);
  rebuildBioWing('生物楼连接段', 13, 10, 3, false);

  // =========================================================================
  // 8. 生物资源博物馆（-187, -270）：增量叠加航拍屋顶绿化 + 地面实景低矮红边雨棚入口（不冒充 5 层）
  //    依据：17_生物资源博物馆.jpg + 02/h02, 02/h08
  // =========================================================================
  (function () {
    var g = findGroup('生物资源博物馆');
    if (!g) return;
    if (g.userData && g.userData.westAuditDone) return;
    g.userData = g.userData || {};
    g.userData.westAuditDone = true;

    var B = createBatcher(g);
    // 航拍屋顶绿化带（避开中部玻璃天窗 [-13, 13] x [-6, 2]）
    B.add(M.greenRoof, -18.5, 19.62, -2.5, 9.5, 0.16, 17.2);
    B.add(M.greenRoof, 18.5, 19.62, -2.5, 9.5, 0.16, 17.2);
    B.add(M.greenRoof, 0, 19.62, -9.2, 26.0, 0.16, 4.2);
    B.add(M.greenRoof, 0, 19.62, 4.4, 26.0, 0.16, 4.0);

    // 17_生物资源博物馆.jpg 南立面（+Z）低矮卡其基座 + 红封边白平雨棚 + 中央白盒竖排金字“生物资源博物馆”
    var ez = 10.6;
    B.add(M.museumTan, 0, 0.35, ez + 1.8, 17.2, 0.7, 3.6);
    B.add(M.museumTan, 0, 2.35, ez + 0.6, 14.8, 3.4, 1.4);
    B.add(M.museumTan, -6.2, 2.35, ez + 2.4, 1.2, 3.4, 1.2);
    B.add(M.museumTan, 6.2, 2.35, ez + 2.4, 1.2, 3.4, 1.2);
    B.add(M.glassDark, -2.9, 1.9, ez + 1.32, 3.2, 2.5, 0.12);
    B.add(M.glassDark, 2.9, 1.9, ez + 1.32, 3.2, 2.5, 0.12);
    // 白平雨棚 + 醒目红色封边
    B.add(M.whiteWall, 0, 4.25, ez + 1.9, 18.6, 0.45, 4.6);
    B.add(M.museumRedFascia, 0, 4.28, ez + 4.22, 18.7, 0.48, 0.16);
    B.add(M.museumRedFascia, -9.32, 4.28, ez + 1.9, 0.16, 0.48, 4.64);
    B.add(M.museumRedFascia, 9.32, 4.28, ez + 1.9, 0.16, 0.48, 4.64);
    // 中央白色立面方盒（右上下两扇白框窗 + 左竖排金字）
    B.add(M.whiteWall, 0, 7.6, ez + 0.8, 9.6, 6.3, 3.2);
    B.add(M.glassBlue, 2.2, 8.9, ez + 2.44, 2.8, 1.9, 0.08);
    B.add(M.glassBlue, 2.2, 6.2, ez + 2.44, 2.8, 1.9, 0.08);
    addSign(g, '生物资源博物馆', -2.1, 7.65, ez + 2.46, 2.4, 5.4, 0, 'transparent', null, '#c7993c', { vertical: true, cw: 128, ch: 384, fontSize: 52 });

    B.flush();
  })();

  // =========================================================================
  // 9. 生物报告厅及西侧配房
  // =========================================================================
  rebuildFlatBoxBuilding('生物报告厅', 47, 23, 2, 4.2, M.whiteWall, M.greenRoof, M.mathTrim, M.glassDark);
  rebuildFlatBoxBuilding('生物楼南配房', 16, 8, 1, 3.4, M.creamWall, M.weatheredRoof, M.mathTrim, M.glassDark);
  rebuildFlatBoxBuilding('生物报告厅西配房', 15, 8, 1, 3.4, M.creamWall, M.weatheredRoof, M.mathTrim, M.glassDark);

  // =========================================================================
  // 10. 琢玉楼（-109, -243）：白灰墙 + 深灰旧屋面 + 内院蓝色雨棚（航拍 02/h03, 02/down）
  // =========================================================================
  rebuildFlatBoxBuilding('琢玉楼', 54, 18, 4, 3.6, M.whiteWall, M.darkRoof, M.mathTrim, M.glassDark, function (g, B) {
    B.add(M.blueAwning, -10, 3.2, 10.2, 18.0, 0.2, 2.4);
    B.add(M.blueAwning, 14, 3.2, 10.2, 12.0, 0.2, 2.4);
    addSign(g, '琢玉楼', 0, 4.1, 11.42, 4.8, 1.2, 0, '#273a4c', '#ded4b8', '#f6f0de');
  });

  // =========================================================================
  // 11. 旅游学院（-127, -280）：地面实景 18_旅游学院.jpg 修正为 3 层 + 土棕拉毛墙 + 浅米灰柱框 + 独立红底立牌
  // =========================================================================
  rebuildFlatBoxBuilding('旅游学院', 20, 36, 3, 3.6, M.tourismBrown, M.weatheredRoof, M.tourismConcrete, M.glassBlue, function (g, B, roofY, plinthH) {
    var fz = 18.0;
    // 门厅宽阔踏步与内凹暗红棕玻璃门（无外挑雨棚）
    B.add(M.stepStone, 0, 0.3, fz + 1.4, 12.0, 0.6, 2.8);
    B.add(M.tourismDoorWood, 2.2, plinthH + 1.55, fz + 0.08, 4.8, 2.9, 0.14);
    // 浅米灰竖向框柱
    [-8.8, -3.6, 3.6, 8.8].forEach(function (px) {
      B.add(M.tourismConcrete, px, plinthH + (roofY - plinthH) * 0.5, fz + 0.12, 0.55, roofY - plinthH, 0.4);
    });
    // 左侧草坪独立深红竖排立牌“旅游学院”
    B.add(M.tourismTotemRed, -7.8, 1.55, fz + 4.8, 1.05, 3.1, 0.28);
    addSign(g, '旅游学院', -7.8, 1.65, fz + 4.98, 0.92, 2.6, 0, 'transparent', null, '#f6f2eb', { vertical: true, cw: 128, ch: 320, fontSize: 64 });
  });

  // =========================================================================
  // 12. 体育楼及中部服务区（航拍 02/h28, 02/h29, 02/down）
  // =========================================================================
  rebuildFlatBoxBuilding('体育楼', 45, 17, 4, 3.6, M.whiteWall, M.darkRoof, M.mathTrim, M.glassDark, function (g) {
    addSign(g, '体育楼', 0, 4.05, 9.72, 4.4, 1.15, 0, '#243a4d', '#d9d3c3', '#f6f2e8');
  });
  rebuildFlatBoxBuilding('体育楼南侧附楼', 10, 10, 2, 3.4, M.creamWall, M.weatheredRoof, M.beigeTrim, M.glassDark);
  rebuildFlatBoxBuilding('一卡通中心', 28, 15, 2, 3.5, M.creamWall, M.weatheredRoof, M.beigeTrim, M.glassDark, function (g) {
    addSign(g, '一卡通中心', 0, 3.95, 8.68, 5.2, 1.15, 0, '#2b3f4f', '#d5dce0', '#f3f6f8');
  });
  rebuildFlatBoxBuilding('保卫处', 17, 37, 3, 3.5, M.whiteWall, M.darkRoof, M.mathTrim, M.glassDark, function (g) {
    addSign(g, '保卫处', 0, 4.0, 19.68, 4.4, 1.15, 0, '#25394a', '#d7dce0', '#f4f6f7');
  });
  rebuildFlatBoxBuilding('保卫处北侧配房一', 21, 7, 2, 3.2, M.creamWall, M.weatheredRoof, M.beigeTrim, M.glassDark);
  rebuildFlatBoxBuilding('保卫处北侧配房二', 21, 7, 2, 3.2, M.creamWall, M.weatheredRoof, M.beigeTrim, M.glassDark);
  rebuildFlatBoxBuilding('动力电源中心', 58, 16, 2, 3.8, M.grayWall, M.weatheredRoof, M.mathTrim, M.glassDark);
}
