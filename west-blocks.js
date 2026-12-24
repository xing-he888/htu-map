/**
 * 河南师范大学本部西区通用砖石建筑生成器 (Three.js r128)
 *
 * 仅暴露单个函数 westBlock(THREE, parent, name, x, z, w, d, floors, style)
 * - y 向上，建筑底面位于 y = 0，水平居中于 (x, z)
 * - 主入口朝向 +Z
 * - 所有几何体严格限制在 [-w/2, +w/2] x [-d/2, +d/2] 内
 * - style: 'lab' | 'school' | 'home' | 'service' | 'court'
 * - 性能：每栋建筑最多 3 个 draw calls
 *   1. InstancedMesh (砖石/檐口/窗框/门/屋顶/台阶)
 *   2. InstancedMesh (玻璃/金属反光面)
 *   3. Mesh (入口中文楼名牌 CanvasTexture，无名牌时跳过)
 */
function westBlock(THREE, parent, name, x, z, w, d, floors, style) {
  'use strict';

  var st = (typeof style === 'string' ? style : 'school').toLowerCase();
  if (st !== 'lab' && st !== 'school' && st !== 'home' && st !== 'service' && st !== 'court') {
    st = 'school';
  }

  var W = Math.max(4, Number(w) || 20);
  var D = Math.max(4, Number(d) || 12);
  var F = Math.max(1, Math.min(18, Math.round(Number(floors) || 4)));
  var hw = W * 0.5;
  var hd = D * 0.5;

  var PALETTES = {
    lab: {
      floorH: 3.65,
      plinthH: 0.85,
      parapetH: 0.72,
      wall: 0xa45845,
      wallAlt: 0x924c3b,
      wallBand: 0x8a4636,
      plinth: 0x5c6066,
      trim: 0xd9d2c5,
      trimDark: 0xc2b9aa,
      roof: 0x585e66,
      cap: 0xcbc4b5,
      frame: 0x2f373f,
      glass: 0x3e5e73,
      glassAlt: 0x4b6e84,
      door: 0x323a42,
      accent: 0x7c858c,
      signBg: '#233647',
      signBorder: '#d8c28a',
      signText: '#f5e4b8'
    },
    school: {
      floorH: 3.7,
      plinthH: 0.9,
      parapetH: 0.85,
      wall: 0xb16347,
      wallAlt: 0x9c553d,
      wallBand: 0x8e4b35,
      plinth: 0x67635d,
      trim: 0xe0d6c3,
      trimDark: 0xcabfa9,
      roof: 0x53575c,
      cap: 0xd4c9b4,
      frame: 0x3a312b,
      glass: 0x395062,
      glassAlt: 0x496276,
      door: 0x4b2a20,
      accent: 0x8c7b6b,
      signBg: '#5a241b',
      signBorder: '#e0c482',
      signText: '#f7e4b2'
    },
    home: {
      floorH: 3.05,
      plinthH: 0.65,
      parapetH: 0.55,
      wall: 0xc8a987,
      wallAlt: 0xb89673,
      wallBand: 0xa66e50,
      plinth: 0x746f67,
      trim: 0xe8e1d4,
      trimDark: 0xd1c8b8,
      roof: 0x564b45,
      cap: 0x6a5b52,
      frame: 0x473f3a,
      glass: 0x445866,
      glassAlt: 0x526978,
      door: 0x4d3629,
      accent: 0x8c6d56,
      signBg: '#394b3d',
      signBorder: '#d9caa2',
      signText: '#f2ead4'
    },
    service: {
      floorH: 3.45,
      plinthH: 0.72,
      parapetH: 0.62,
      wall: 0xb48361,
      wallAlt: 0x9f7152,
      wallBand: 0x8e6346,
      plinth: 0x5c5e60,
      trim: 0xd6d1c6,
      trimDark: 0xbeb8ab,
      roof: 0x606569,
      cap: 0xc8c3b8,
      frame: 0x3b4046,
      glass: 0x445a68,
      glassAlt: 0x536c7c,
      door: 0x3d4852,
      accent: 0x7f878c,
      signBg: '#32424d',
      signBorder: '#ced6da',
      signText: '#f0f4f5'
    },
    court: {
      floorH: 3.6,
      plinthH: 0.82,
      parapetH: 0.76,
      wall: 0xa85b44,
      wallAlt: 0x934e3a,
      wallBand: 0x864533,
      plinth: 0x635f5a,
      trim: 0xded4c1,
      trimDark: 0xc7bba6,
      roof: 0x4e5359,
      cap: 0xd1c5b0,
      frame: 0x362f2b,
      glass: 0x3b5163,
      glassAlt: 0x4a6377,
      door: 0x4a291f,
      accent: 0x7e6d5e,
      signBg: '#4c221a',
      signBorder: '#dfc17e',
      signText: '#f6e2ae'
    }
  };

  var P = PALETTES[st];
  var plinthH = P.plinthH;
  var bodyH = F * P.floorH;
  var roofY = plinthH + bodyH;

  var solidItems = [];
  var glassItems = [];

  function pushBox(list, cx, cy, cz, sx, sy, sz, color, rotY) {
    if (sx <= 0.004 || sy <= 0.004 || sz <= 0.004) return;
    var r = rotY || 0;
    if (r === 0) {
      var x0 = Math.max(-hw, cx - sx * 0.5);
      var x1 = Math.min(hw, cx + sx * 0.5);
      var z0 = Math.max(-hd, cz - sz * 0.5);
      var z1 = Math.min(hd, cz + sz * 0.5);
      var nx = x1 - x0;
      var nz = z1 - z0;
      if (nx <= 0.004 || nz <= 0.004) return;
      list.push({
        x: (x0 + x1) * 0.5,
        y: cy,
        z: (z0 + z1) * 0.5,
        sx: nx,
        sy: sy,
        sz: nz,
        color: color,
        ry: 0
      });
    } else {
      list.push({
        x: cx,
        y: cy,
        z: cz,
        sx: sx,
        sy: sy,
        sz: sz,
        color: color,
        ry: r
      });
    }
  }

  function addSolid(cx, cy, cz, sx, sy, sz, color, rotY) {
    pushBox(solidItems, cx, cy, cz, sx, sy, sz, color, rotY);
  }

  function addGlass(cx, cy, cz, sx, sy, sz, color, rotY) {
    pushBox(glassItems, cx, cy, cz, sx, sy, sz, color, rotY);
  }

  /**
   * 在任意朝向的立面上放置一扇砖石窗（窗台+窗楣+窗框+玻璃+中竖梃）
   * axis: 'x' 表示法线沿 X 轴（左右山墙），'z' 表示法线沿 Z 轴（前后立面）
   * dir: +1 或 -1
   */
  function addWindow(axis, dir, u, cy, faceCoord, winW, winH, isStair) {
    var frameT = 0.07;
    var sillH = 0.1;
    var sillProj = 0.09;
    var lintelH = 0.14;
    var lintelProj = 0.08;
    var glassColor = isStair ? P.glassAlt : P.glass;

    if (axis === 'z') {
      // 窗框外圈背板
      addSolid(u, cy, faceCoord + dir * 0.025, winW, winH, 0.05, P.frame);
      // 玻璃
      addGlass(u, cy, faceCoord + dir * 0.058, Math.max(0.18, winW - frameT * 2), Math.max(0.22, winH - frameT * 2), 0.022, glassColor);
      // 中竖梃
      addSolid(u, cy, faceCoord + dir * 0.072, 0.055, Math.max(0.2, winH - frameT * 1.5), 0.026, P.frame);
      // 上横梃（教学/实验/院落窗型细节）
      if (winH >= 1.35) {
        addSolid(u, cy + winH * 0.18, faceCoord + dir * 0.072, Math.max(0.16, winW - frameT * 1.5), 0.048, 0.026, P.frame);
      }
      // 窗台
      addSolid(u, cy - winH * 0.5 - sillH * 0.5, faceCoord + dir * (sillProj * 0.5 + 0.01), winW + 0.16, sillH, sillProj + 0.04, P.trim);
      // 窗楣
      addSolid(u, cy + winH * 0.5 + lintelH * 0.5, faceCoord + dir * (lintelProj * 0.5 + 0.01), winW + 0.18, lintelH, lintelProj + 0.03, P.trim);
    } else {
      addSolid(faceCoord + dir * 0.025, cy, u, 0.05, winH, winW, P.frame);
      addGlass(faceCoord + dir * 0.058, cy, u, 0.022, Math.max(0.22, winH - frameT * 2), Math.max(0.18, winW - frameT * 2), glassColor);
      addSolid(faceCoord + dir * 0.072, cy, u, 0.026, Math.max(0.2, winH - frameT * 1.5), 0.055, P.frame);
      if (winH >= 1.35) {
        addSolid(faceCoord + dir * 0.072, cy + winH * 0.18, u, 0.026, 0.048, Math.max(0.16, winW - frameT * 1.5), P.frame);
      }
      addSolid(faceCoord + dir * (sillProj * 0.5 + 0.01), cy - winH * 0.5 - sillH * 0.5, u, sillProj + 0.04, sillH, winW + 0.16, P.trim);
      addSolid(faceCoord + dir * (lintelProj * 0.5 + 0.01), cy + winH * 0.5 + lintelH * 0.5, u, lintelProj + 0.03, lintelH, winW + 0.18, P.trim);
    }
  }

  /**
   * 沿立面均匀布置窗列，并可选跳过中心入口区或插入壁柱
   */
  function populateFacadeWindows(axis, dir, centerU, length, faceCoord, skipCenterHalf, withPilasters, isHomeBalcony) {
    var edgePad = Math.min(1.6, Math.max(0.9, length * 0.08));
    var usable = length - edgePad * 2;
    if (usable < 1.2) return;

    var targetBay = st === 'lab' ? 3.2 : st === 'school' ? 3.4 : st === 'home' ? 3.0 : st === 'service' ? 3.6 : 3.3;
    var count = Math.max(1, Math.round(usable / targetBay));
    var step = usable / count;
    var winW = Math.min(step * 0.58, st === 'lab' ? 1.85 : st === 'home' ? 1.38 : 1.68);
    var winH = Math.min(P.floorH * 0.56, st === 'home' ? 1.55 : 2.05);

    for (var i = 0; i < count; i++) {
      var u = centerU - usable * 0.5 + step * (i + 0.5);
      var inCenterSkip = skipCenterHalf > 0 && Math.abs(u - centerU) < skipCenterHalf;

      // 家属楼阳台带（仅对非入口区 2 层以上且较长立面生效）
      var isBalconyBay = isHomeBalcony && !inCenterSkip && i % 2 === 1 && count >= 4 && winW >= 1.05;

      for (var fl = 0; fl < F; fl++) {
        if (inCenterSkip && fl === 0) continue;
        var cy = plinthH + fl * P.floorH + P.floorH * 0.54;

        if (isBalconyBay && fl >= 1) {
          var bW = Math.min(step * 0.72, 2.15);
          var bD = 0.24;
          // 阳台底板
          addSolid(u, plinthH + fl * P.floorH + 0.08, faceCoord + dir * (bD * 0.5), bW, 0.16, bD, P.trim);
          // 阳台实墙栏板
          addSolid(u, plinthH + fl * P.floorH + 0.62, faceCoord + dir * (bD - 0.04), bW, 0.88, 0.08, P.wallBand);
          // 栏板压顶
          addSolid(u, plinthH + fl * P.floorH + 1.08, faceCoord + dir * (bD - 0.03), bW + 0.06, 0.07, 0.12, P.trim);
          // 阳台推拉门窗
          addWindow(axis, dir, u, cy - 0.08, faceCoord, bW * 0.68, Math.min(1.9, P.floorH * 0.66), false);
        } else {
          addWindow(axis, dir, u, cy, faceCoord, winW, winH, inCenterSkip && fl >= 1);
        }
      }

      // 竖向壁柱（位于窗间）
      if (withPilasters && i < count - 1) {
        var pu = centerU - usable * 0.5 + step * (i + 1);
        var skipPil = skipCenterHalf > 0 && Math.abs(pu - centerU) < skipCenterHalf * 0.92;
        if (!skipPil && (count <= 8 || i % 2 === 1)) {
          var pilW = 0.28;
          var pilD = 0.11;
          if (axis === 'z') {
            addSolid(pu, plinthH + bodyH * 0.5, faceCoord + dir * (pilD * 0.5), pilW, bodyH, pilD, P.trim);
            addSolid(pu, roofY - 0.16, faceCoord + dir * (pilD * 0.68), pilW + 0.1, 0.22, pilD + 0.05, P.trimDark);
          } else {
            addSolid(faceCoord + dir * (pilD * 0.5), plinthH + bodyH * 0.5, pu, pilD, bodyH, pilW, P.trim);
            addSolid(faceCoord + dir * (pilD * 0.68), roofY - 0.16, pu, pilD + 0.05, 0.22, pilW + 0.1, P.trimDark);
          }
        }
      }
    }
  }

  /**
   * 构建矩形建筑体块（基础勒脚 + 砖墙 + 角柱 + 腰线 + 檐口 + 女儿墙 + 屋面）
   */
  function addRectangularMass(cx, cz, bw, bd, isMain) {
    var bhw = bw * 0.5;
    var bhd = bd * 0.5;

    // 石材勒脚基座
    addSolid(cx, plinthH * 0.5, cz, bw + 0.16, plinthH, bd + 0.16, P.plinth);
    // 勒脚顶线脚
    addSolid(cx, plinthH - 0.05, cz, bw + 0.24, 0.11, bd + 0.24, P.trim);

    // 主砖石墙体
    addSolid(cx, plinthH + bodyH * 0.5, cz, bw, bodyH, bd, P.wall);

    // 首层色带（增加砖石厚重感）
    var bandH = Math.min(P.floorH, bodyH);
    addSolid(cx, plinthH + bandH * 0.5, cz, bw + 0.04, bandH, bd + 0.04, P.wallBand);

    // 水平腰线（首层顶）
    if (F >= 2) {
      addSolid(cx, plinthH + P.floorH, cz, bw + 0.2, 0.15, bd + 0.2, P.trim);
    }
    // 高层建筑附加中腰线
    if (F >= 4 && st !== 'home') {
      var midFl = Math.floor(F * 0.5);
      addSolid(cx, plinthH + midFl * P.floorH, cz, bw + 0.16, 0.11, bd + 0.16, P.trimDark);
    } else if (st === 'home' && F >= 3) {
      for (var hf = 2; hf < F; hf++) {
        addSolid(cx, plinthH + hf * P.floorH, cz, bw + 0.12, 0.08, bd + 0.12, P.trimDark);
      }
    }

    // 四角石材角柱
    var qSize = Math.min(0.46, Math.min(bw, bd) * 0.06);
    var qOut = 0.09;
    var corners = [
      [cx - bhw, cz - bhd],
      [cx + bhw, cz - bhd],
      [cx - bhw, cz + bhd],
      [cx + bhw, cz + bhd]
    ];
    for (var c = 0; c < 4; c++) {
      addSolid(
        corners[c][0] + (c % 2 === 0 ? -qOut * 0.25 : qOut * 0.25),
        plinthH + bodyH * 0.5,
        corners[c][1] + (c < 2 ? -qOut * 0.25 : qOut * 0.25),
        qSize + qOut,
        bodyH + 0.04,
        qSize + qOut,
        P.trim
      );
    }

    // 三级挑出檐口
    addSolid(cx, roofY + 0.06, cz, bw + 0.22, 0.13, bd + 0.22, P.trimDark);
    addSolid(cx, roofY + 0.2, cz, bw + 0.44, 0.17, bd + 0.44, P.trim);
    addSolid(cx, roofY + 0.34, cz, bw + 0.56, 0.1, bd + 0.56, P.cap);

    // 屋面底板
    addSolid(cx, roofY + 0.38, cz, bw + 0.06, 0.08, bd + 0.06, P.roof);

    // 四周女儿墙 + 压顶
    var parH = P.parapetH;
    var parT = 0.3;
    var parY = roofY + 0.38 + parH * 0.5;
    addSolid(cx, parY, cz + bhd - parT * 0.5, bw, parH, parT, P.wallAlt);
    addSolid(cx, parY, cz - bhd + parT * 0.5, bw, parH, parT, P.wallAlt);
    addSolid(cx - bhw + parT * 0.5, parY, cz, parT, parH, bd - parT * 2, P.wallAlt);
    addSolid(cx + bhw - parT * 0.5, parY, cz, parT, parH, bd - parT * 2, P.wallAlt);

    // 女儿墙石材压顶
    var capY = roofY + 0.38 + parH + 0.055;
    addSolid(cx, capY, cz + bhd - parT * 0.5, bw + 0.12, 0.11, parT + 0.12, P.trim);
    addSolid(cx, capY, cz - bhd + parT * 0.5, bw + 0.12, 0.11, parT + 0.12, P.trim);
    addSolid(cx - bhw + parT * 0.5, capY, cz, parT + 0.12, 0.11, bd - parT * 2, P.trim);
    addSolid(cx + bhw - parT * 0.5, capY, cz, parT + 0.12, 0.11, bd - parT * 2, P.trim);

    if (!isMain) return;

    // 屋顶造型按风格区分
    var rBase = roofY + 0.42;
    if (st === 'home') {
      // 阶梯式深色坡屋顶轮廓
      var tiers = 4;
      var stepH = Math.min(0.42, Math.max(0.24, Math.min(bw, bd) * 0.032));
      for (var t = 0; t < tiers; t++) {
        var frac = 1 - t * 0.19;
        addSolid(cx, rBase + parH * 0.55 + t * stepH, cz, (bw - 0.5) * frac, stepH + 0.02, (bd - 0.5) * frac, t === tiers - 1 ? P.cap : P.roof);
      }
      // 屋脊线与通风烟道
      addSolid(cx, rBase + parH * 0.55 + tiers * stepH + 0.12, cz, (bw - 0.8) * 0.44, 0.24, 0.48, P.trimDark);
      if (bw > 10) {
        addSolid(cx - bw * 0.25, rBase + parH * 0.6 + tiers * stepH * 0.65, cz - bd * 0.16, 0.9, 0.95, 0.9, P.wallAlt);
        addSolid(cx + bw * 0.25, rBase + parH * 0.6 + tiers * stepH * 0.65, cz - bd * 0.16, 0.9, 0.95, 0.9, P.wallAlt);
      }
    } else if (st === 'lab') {
      // 实验楼屋顶电梯/设备间与采光/排风设施
      var phW = Math.min(6.4, bw * 0.34);
      var phD = Math.min(4.6, bd * 0.38);
      addSolid(cx, rBase + 1.25, cz - bd * 0.12, phW, 2.5, phD, P.wallAlt);
      addSolid(cx, rBase + 2.58, cz - bd * 0.12, phW + 0.28, 0.18, phD + 0.28, P.trim);
      if (bw > 12) {
        var sideX = Math.max(phW * 0.5 + 2.2, bw * 0.3);
        addSolid(cx - sideX, rBase + 0.55, cz + bd * 0.06, 2.4, 1.1, 1.8, P.accent);
        addSolid(cx + sideX, rBase + 0.55, cz + bd * 0.06, 2.4, 1.1, 1.8, P.accent);
        // 采光顶玻璃
        addSolid(cx, rBase + 0.35, cz + bd * 0.18, Math.min(6.5, bw * 0.28), 0.7, Math.min(2.2, bd * 0.2), P.frame);
        addGlass(cx, rBase + 0.72, cz + bd * 0.18, Math.min(6.2, bw * 0.26), 0.08, Math.min(1.9, bd * 0.17), P.glassAlt);
      }
    } else if (st === 'school') {
      // 教学楼屋顶楼梯间与采光脊
      var sW = Math.min(7.2, bw * 0.32);
      var sD = Math.min(4.2, bd * 0.34);
      addSolid(cx, rBase + 1.15, cz - bd * 0.08, sW, 2.3, sD, P.wallAlt);
      addSolid(cx, rBase + 2.38, cz - bd * 0.08, sW + 0.3, 0.18, sD + 0.3, P.trim);
      if (bw > 14) {
        addSolid(cx - bw * 0.28, rBase + 0.36, cz, Math.min(4.2, bw * 0.16), 0.72, Math.min(2.4, bd * 0.22), P.frame);
        addGlass(cx - bw * 0.28, rBase + 0.74, cz, Math.min(3.9, bw * 0.145), 0.08, Math.min(2.1, bd * 0.19), P.glassAlt);
        addSolid(cx + bw * 0.28, rBase + 0.36, cz, Math.min(4.2, bw * 0.16), 0.72, Math.min(2.4, bd * 0.22), P.frame);
        addGlass(cx + bw * 0.28, rBase + 0.74, cz, Math.min(3.9, bw * 0.145), 0.08, Math.min(2.1, bd * 0.19), P.glassAlt);
      }
    } else if (st === 'service') {
      var mW = Math.min(4.8, bw * 0.3);
      var mD = Math.min(3.6, bd * 0.32);
      addSolid(cx - bw * 0.15, rBase + 0.75, cz - bd * 0.1, mW, 1.5, mD, P.accent);
      addSolid(cx - bw * 0.15, rBase + 1.55, cz - bd * 0.1, mW + 0.2, 0.12, mD + 0.2, P.trim);
      if (bw > 10) {
        addSolid(cx + bw * 0.22, rBase + 0.48, cz, 2.0, 0.96, 1.6, P.accent);
      }
    }
  }

  /**
   * 构建 +Z 正门门廊、台阶、双开门、亮子、门楣山花，并返回楼名牌安装参数
   */
  function addFrontEntrance(faceZ, maxProj, spanW) {
    var proj = Math.max(0.45, Math.min(maxProj, 1.55));
    var entW = Math.min(spanW * 0.5, st === 'school' || st === 'court' ? 6.4 : st === 'lab' ? 5.6 : 4.4);
    entW = Math.max(3.0, Math.min(entW, spanW - 0.8));

    // 入口外凸门廊体/壁柱框
    var doorH = Math.min(P.floorH * 0.8, 3.05);
    var doorW = Math.min(entW * 0.58, 2.95);
    var doorTop = plinthH + doorH;

    // 台阶（确保不越过 +hd）
    var stepCount = Math.max(2, Math.min(3, Math.round(plinthH / 0.26)));
    for (var s = 0; s < stepCount; s++) {
      var stH = plinthH * ((stepCount - s) / stepCount);
      var stD = Math.max(0.26, (proj / stepCount) * (s + 1));
      addSolid(0, stH * 0.5, faceZ + stD * 0.5, entW * 0.88 + s * 0.36, stH, stD, P.plinth);
    }

    // 门框两侧石柱
    var colW = Math.min(0.52, entW * 0.11);
    var colD = Math.min(0.62, proj * 0.52);
    var colH = doorH + 0.85;
    addSolid(-entW * 0.5 + colW * 0.5, plinthH + colH * 0.5, faceZ + colD * 0.5, colW, colH, colD, P.trim);
    addSolid(entW * 0.5 - colW * 0.5, plinthH + colH * 0.5, faceZ + colD * 0.5, colW, colH, colD, P.trim);

    // 若入口较宽，内侧再加一对副柱（更显宏伟）
    if (entW >= 5.2) {
      addSolid(-doorW * 0.5 - colW * 0.55, plinthH + colH * 0.5, faceZ + colD * 0.32, colW * 0.72, colH, colD * 0.64, P.trimDark);
      addSolid(doorW * 0.5 + colW * 0.55, plinthH + colH * 0.5, faceZ + colD * 0.32, colW * 0.72, colH, colD * 0.64, P.trimDark);
    }

    // 门洞深色门框与双开门
    addSolid(0, plinthH + doorH * 0.5, faceZ + 0.04, doorW + 0.24, doorH + 0.12, 0.12, P.frame);
    addSolid(0, plinthH + doorH * 0.36, faceZ + 0.08, doorW, doorH * 0.72, 0.09, P.door);
    // 门扇玻璃嵌板
    var leafW = doorW * 0.34;
    addGlass(-doorW * 0.24, plinthH + doorH * 0.38, faceZ + 0.13, leafW, doorH * 0.44, 0.024, P.glassAlt);
    addGlass(doorW * 0.24, plinthH + doorH * 0.38, faceZ + 0.13, leafW, doorH * 0.44, 0.024, P.glassAlt);
    // 门上方亮子玻璃
    addGlass(0, plinthH + doorH * 0.85, faceZ + 0.12, doorW - 0.16, doorH * 0.2, 0.024, P.glassAlt);

    // 雨棚/门楣横梁（铭牌挂载基准）
    var canopyY = doorTop + 0.42;
    var canopyD = Math.min(proj, 1.38);
    var canopyW = entW + 0.6;
    addSolid(0, canopyY, faceZ + canopyD * 0.5, canopyW, 0.34, canopyD, P.trim);
    addSolid(0, canopyY + 0.22, faceZ + canopyD * 0.5, canopyW + 0.22, 0.12, canopyD + 0.14, P.cap);

    // 顶部门楼山花/女儿墙徽饰（school / court / lab）
    if (st === 'school' || st === 'court' || st === 'lab') {
      var pedW = Math.min(spanW * 0.38, Math.max(entW + 1.4, 6.2));
      var pedBase = roofY + 0.38 + P.parapetH;
      addSolid(0, pedBase + 0.45, faceZ - 0.14, pedW, 0.9, 0.42, P.wallAlt);
      addSolid(0, pedBase + 0.96, faceZ - 0.1, pedW + 0.28, 0.18, 0.56, P.trim);
      if (st === 'school' || st === 'court') {
        addSolid(0, pedBase + 1.28, faceZ - 0.12, pedW * 0.58, 0.46, 0.46, P.trim);
        addSolid(0, pedBase + 1.56, faceZ - 0.1, pedW * 0.64, 0.14, 0.54, P.cap);
      }
    }

    // 铭牌背板
    var signW = Math.min(canopyW * 0.82, Math.max(2.6, entW * 0.84));
    var signH = Math.min(0.76, Math.max(0.54, signW * 0.19));
    var signZ = Math.min(hd - 0.04, faceZ + canopyD + 0.05);
    var signY = canopyY + 0.08;
    addSolid(0, signY, signZ - 0.025, signW + 0.12, signH + 0.1, 0.05, P.frame);

    return {
      w: signW,
      h: signH,
      x: 0,
      y: signY,
      z: Math.min(hd - 0.008, signZ + 0.018)
    };
  }

  // =========================================================
  // 主体布局生成：中空回字形院落 (court) vs 单体矩形楼
  // =========================================================
  var signSpec;

  if (st === 'court') {
    var outerMarginX = Math.min(0.55, W * 0.04);
    var outerMarginBack = Math.min(0.55, D * 0.04);
    var outerMarginFront = Math.min(1.5, Math.max(0.7, D * 0.085));

    var cW = Math.max(6, W - outerMarginX * 2);
    var cD = Math.max(6, D - outerMarginBack - outerMarginFront);
    var cCZ = (outerMarginBack - outerMarginFront) * 0.5;
    var frontZ = cCZ + cD * 0.5;
    var backZ = cCZ - cD * 0.5;
    var leftX = -cW * 0.5;
    var rightX = cW * 0.5;

    // 翼宽，确保中间留出清晰的中空回字形天井
    var wingT = Math.min(7.8, Math.max(3.2, Math.min(cW, cD) * 0.24));
    if (cW - wingT * 2 < 2.4) wingT = Math.max(1.8, (cW - 2.4) * 0.5);
    if (cD - wingT * 2 < 2.4) wingT = Math.max(1.8, (cD - 2.4) * 0.5);

    var innerSpanZ = Math.max(1.2, cD - wingT * 2);
    var innerW = Math.max(1.2, cW - wingT * 2);

    // 四翼：前翼 (+Z)、后翼 (-Z)、左翼 (-X)、右翼 (+X)
    addRectangularMass(0, frontZ - wingT * 0.5, cW, wingT, false);
    addRectangularMass(0, backZ + wingT * 0.5, cW, wingT, false);
    addRectangularMass(leftX + wingT * 0.5, cCZ, wingT, innerSpanZ, false);
    addRectangularMass(rightX - wingT * 0.5, cCZ, wingT, innerSpanZ, false);

    // 外立面开窗
    populateFacadeWindows('z', 1, 0, cW, frontZ, Math.min(3.4, cW * 0.22), true, false);
    populateFacadeWindows('z', -1, 0, cW, backZ, 0, true, false);
    populateFacadeWindows('x', -1, cCZ, cD, leftX, 0, true, false);
    populateFacadeWindows('x', 1, cCZ, cD, rightX, 0, true, false);

    // 内院四壁开窗（中空院落向心采光）
    if (innerW >= 3.2) {
      populateFacadeWindows('z', -1, 0, innerW, frontZ - wingT, 0, false, false);
      populateFacadeWindows('z', 1, 0, innerW, backZ + wingT, 0, false, false);
    }
    if (innerSpanZ >= 3.2) {
      populateFacadeWindows('x', 1, cCZ, innerSpanZ, leftX + wingT, 0, false, false);
      populateFacadeWindows('x', -1, cCZ, innerSpanZ, rightX - wingT, 0, false, false);
    }

    // 四角屋顶加厚角亭轮廓
    var cornerCap = Math.min(wingT + 0.2, 4.4);
    var capTop = roofY + 0.42 + P.parapetH + 0.22;
    addSolid(leftX + wingT * 0.5, capTop, frontZ - wingT * 0.5, cornerCap, 0.36, cornerCap, P.cap);
    addSolid(rightX - wingT * 0.5, capTop, frontZ - wingT * 0.5, cornerCap, 0.36, cornerCap, P.cap);
    addSolid(leftX + wingT * 0.5, capTop, backZ + wingT * 0.5, cornerCap, 0.36, cornerCap, P.cap);
    addSolid(rightX - wingT * 0.5, capTop, backZ + wingT * 0.5, cornerCap, 0.36, cornerCap, P.cap);

    // 正门入口与中文楼名牌
    signSpec = addFrontEntrance(frontZ, outerMarginFront - 0.08, cW);
  } else {
    var mSide = Math.min(0.55, W * 0.05);
    var mBack = Math.min(0.55, D * 0.05);
    var mFront = Math.min(1.65, Math.max(0.75, D * 0.1));

    var bW = Math.max(2.6, W - mSide * 2);
    var bD = Math.max(2.6, D - mBack - mFront);
    var bCZ = (mBack - mFront) * 0.5;
    var fZ = bCZ + bD * 0.5;
    var bZ = bCZ - bD * 0.5;
    var lX = -bW * 0.5;
    var rX = bW * 0.5;

    addRectangularMass(0, bCZ, bW, bD, true);

    var useBalcony = st === 'home';
    var skipEnt = Math.min(3.2, bW * 0.24);

    // 四周立面窗列
    populateFacadeWindows('z', 1, 0, bW, fZ, skipEnt, st !== 'home', useBalcony);
    populateFacadeWindows('z', -1, 0, bW, bZ, 0, st !== 'home', useBalcony);
    populateFacadeWindows('x', -1, bCZ, bD, lX, 0, st !== 'home', false);
    populateFacadeWindows('x', 1, bCZ, bD, rX, 0, st !== 'home', false);

    // 正门入口与中文楼名牌
    signSpec = addFrontEntrance(fZ, mFront - 0.08, bW);
  }

  // =========================================================
  // 实例化合批（共最多 3 draw calls）
  // =========================================================
  var group = new THREE.Group();
  group.name = name || st;
  group.position.set(Number(x) || 0, 0, Number(z) || 0);

  var boxGeo = new THREE.BoxGeometry(1, 1, 1);
  var dummy = new THREE.Object3D();
  var tmpColor = new THREE.Color();

  function buildInstanced(items, mat, castShadow, receiveShadow) {
    if (!items.length) return null;
    var mesh = new THREE.InstancedMesh(boxGeo, mat, items.length);
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.ry || 0, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(it.color);
      mesh.setColorAt(i, tmpColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }

  // Draw Call 1: 砖石、檐口、窗框、门、屋顶、台阶
  var masonryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04
  });
  var masonryMesh = buildInstanced(solidItems, masonryMat, true, true);
  if (masonryMesh) group.add(masonryMesh);

  // Draw Call 2: 玻璃与反光嵌板
  var glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.56
  });
  var glassMesh = buildInstanced(glassItems, glassMat, false, true);
  if (glassMesh) group.add(glassMesh);

  // Draw Call 3: 入口中文楼名牌 (CanvasTexture)
  var labelText = name == null ? '' : String(name).trim();
  if (labelText && signSpec && typeof document !== 'undefined') {
    var cw = 512;
    var ch = 128;
    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = P.signBg;
      ctx.fillRect(0, 0, cw, ch);

      ctx.strokeStyle = P.signBorder;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, cw - 16, ch - 16);

      ctx.fillStyle = P.signText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var fontSize = labelText.length <= 4 ? 64 : labelText.length <= 7 ? 50 : labelText.length <= 10 ? 38 : 30;
      ctx.font = 'bold ' + fontSize + 'px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Heiti SC", sans-serif';
      ctx.fillText(labelText, cw * 0.5, ch * 0.53, cw - 44);

      var tex = new THREE.CanvasTexture(canvas);
      if (THREE.sRGBEncoding !== undefined) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;

      var signGeo = new THREE.PlaneGeometry(signSpec.w, signSpec.h);
      var signMat = new THREE.MeshBasicMaterial({ map: tex });
      var signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(signSpec.x, signSpec.y, signSpec.z);
      signMesh.castShadow = false;
      signMesh.receiveShadow = false;
      group.add(signMesh);
    }
  }

  if (parent && typeof parent.add === 'function') {
    parent.add(group);
  }

  return group;
}
