/**
 * 河南师范大学本部西区 · 北端学生公寓与生活区实景核查增量修正模块
 *
 * 规范：
 * - 仅针对本部西区：西寓1–17、心理健康教育中心、学苑餐厅、学府餐厅、致远楼、
 *   商业街（west-shops-sunshine-street）及邻近附楼核查。
 * - Three.js r128 兼容，Y 向上，+X 东，-Z 北。
 * - 在所有建筑创建完毕后调用：westAudit_north(THREE, envGroup, westBlock, addBox, makeCanvas)
 * - 不修改任何共享材质；每个被修正建筑隐藏原子节点，并在同一 Group 内挂载独立材质的
 *   InstancedMesh 子节点，保持 Group 名称/位置/朝向不变，避免浮空与重复建筑。
 * - 幂等保护：重复调用不会叠加重复几何体。
 */
function westAudit_north(THREE, envGroup, westBlock, addBox, makeCanvas) {
  if (!THREE || !envGroup) return;

  var T = THREE;
  var unitBox = new T.BoxGeometry(1, 1, 1);
  var dummy = new T.Object3D();
  var tmpColor = new T.Color();

  // ---------------- 通用工具 ----------------
  function hideAndTag(group) {
    if (!group) return false;
    if (group.userData && group.userData._westAuditNorthApplied) return false;
    for (var i = 0; i < group.children.length; i++) {
      group.children[i].visible = false;
    }
    group.userData = group.userData || {};
    group.userData._westAuditNorthApplied = true;
    return true;
  }

  function makeBatcher(targetGroup) {
    var solidItems = [];
    var glassItems = [];
    var accentItems = [];

    function push(arr, color, w, h, d, u, y, v, rx, ry, rz) {
      arr.push({
        color: color,
        w: w, h: h, d: d,
        u: u, y: y, v: v,
        rx: rx || 0, ry: ry || 0, rz: rz || 0
      });
    }

    return {
      solid: function (c, w, h, d, u, y, v, rx, ry, rz) {
        push(solidItems, c, w, h, d, u, y, v, rx, ry, rz);
      },
      glass: function (c, w, h, d, u, y, v, rx, ry, rz) {
        push(glassItems, c, w, h, d, u, y, v, rx, ry, rz);
      },
      accent: function (c, w, h, d, u, y, v, rx, ry, rz) {
        push(accentItems, c, w, h, d, u, y, v, rx, ry, rz);
      },
      commit: function (namePrefix) {
        function build(items, mat, castShadow, suffix) {
          if (!items.length) return null;
          var im = new T.InstancedMesh(unitBox, mat, items.length);
          im.name = namePrefix + '-' + suffix;
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            dummy.position.set(it.u, it.y, it.v);
            dummy.rotation.set(it.rx, it.ry, it.rz);
            dummy.scale.set(it.w, it.h, it.d);
            dummy.updateMatrix();
            im.setMatrixAt(i, dummy.matrix);
            tmpColor.setHex(it.color);
            im.setColorAt(i, tmpColor);
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.castShadow = castShadow;
          im.receiveShadow = true;
          targetGroup.add(im);
          return im;
        }

        var solidMat = new T.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.84,
          metalness: 0.04
        });
        var glassMat = new T.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.22,
          metalness: 0.28,
          emissive: 0xffcf7a,
          emissiveIntensity: 0
        });
        var accentMat = new T.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.35,
          metalness: 0.12,
          emissive: 0xffda98,
          emissiveIntensity: 0
        });

        build(solidItems, solidMat, true, 'solid');
        build(glassItems, glassMat, false, 'glass');
        build(accentItems, accentMat, false, 'accent');

        if (typeof window !== 'undefined' && window.t0ExtraHooks) {
          if (window.t0ExtraHooks.windowGlowMats) {
            window.t0ExtraHooks.windowGlowMats.push(glassMat);
          }
          if (window.t0ExtraHooks.accentGlowMats) {
            window.t0ExtraHooks.accentGlowMats.push(accentMat);
          }
        }
      }
    };
  }

  function makeSignMesh(text, w, h, bg, border, fg, x, y, z, ry) {
    if (typeof makeCanvas !== 'function' || !text) return null;
    var pair = makeCanvas(1024, 160);
    var canvas = pair[0];
    var ctx = pair[1];
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 92px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
    ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.52, canvas.width - 64);

    var tex = new T.CanvasTexture(canvas);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;

    var mat = new T.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffdf91,
      emissiveIntensity: 0,
      roughness: 0.45
    });
    var mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    if (ry) mesh.rotation.y = ry;
    if (typeof window !== 'undefined' && window.t0ExtraHooks && window.t0ExtraHooks.accentGlowMats) {
      window.t0ExtraHooks.accentGlowMats.push(mat);
    }
    return mesh;
  }

  function row(n, spacing, fn) {
    for (var i = 0; i < n; i++) {
      fn((i - (n - 1) / 2) * spacing, i);
    }
  }

  // ---------------- 1. 西寓 1–17 逐栋实景参数 ----------------
  // 证据来源：02_西区航拍02 (h12–h23, down.jpg)、03_西区航拍03 (h08–h26, down.jpg)
  var dormSpecs = {
    1:  { floors: 6, w: 49.8, d: 12.2, wall: 0xe6e4de, base: 0x6f6e6a, roof: 0xb8bec2, roofStyle: 'vents',      facade: 'balcony', accent: 0x9aa0a6, endYellow: false },
    2:  { floors: 6, w: 49.8, d: 12.2, wall: 0xede0b8, base: 0x8a795d, roof: 0xc9ab72, roofStyle: 'tan_vents',  facade: 'balcony', accent: 0xc49c4b, endYellow: false, westCanopy: true },
    3:  { floors: 6, w: 49.8, d: 12.2, wall: 0xe2ddd2, base: 0x6d6a64, roof: 0x4b4e52, roofStyle: 'grid',       facade: 'balcony', accent: 0xc43c32, endYellow: false, redTopCenter: true },
    4:  { floors: 6, w: 49.8, d: 12.2, wall: 0xe0dbd0, base: 0x6d6a64, roof: 0x4b4e52, roofStyle: 'grid',       facade: 'balcony', accent: 0xc43c32, endYellow: false, redTopCenter: true, southWestWing: true },
    5:  { floors: 4, w: 49.8, d: 12.2, wall: 0xe7eae6, base: 0x737775, roof: 0x3b3f44, roofStyle: 'dark',       facade: 'flush',   accent: 0xc8cdc9, endYellow: false },
    6:  { floors: 4, w: 49.8, d: 12.2, wall: 0xe8ece8, base: 0x767b79, roof: 0xc4cace, roofStyle: 'silver',     facade: 'flush',   accent: 0xbec5c9, endYellow: false },
    7:  { floors: 4, w: 49.8, d: 12.2, wall: 0xeadfb8, base: 0x7c745c, roof: 0x45494e, roofStyle: 'dark',       facade: 'flush',   accent: 0xbab49b, endYellow: false },
    8:  { floors: 6, w: 49.8, d: 12.4, wall: 0xdfe4e6, base: 0x636c70, roof: 0xb7bdc2, roofStyle: 'silver',     facade: 'ribbon',  accent: 0x5c736b, endYellow: false },
    9:  { floors: 5, w: 49.8, d: 12.2, wall: 0xe3e7ea, base: 0x6a7176, roof: 0xc2c7cb, roofStyle: 'silver',     facade: 'flush',   accent: 0xb7bec2, endYellow: false },
    10: { floors: 6, w: 49.8, d: 12.2, wall: 0xe4c4b2, base: 0x785648, roof: 0x2f3338, roofStyle: 'dark',       facade: 'balcony', accent: 0x9b5a46, endYellow: false },
    11: { floors: 4, w: 49.8, d: 12.2, wall: 0xeadcb0, base: 0x7b7159, roof: 0x95a8b8, roofStyle: 'silver',     facade: 'flush',   accent: 0xc6be9d, endYellow: false },
    12: { floors: 6, w: 49.8, d: 12.2, wall: 0xe8e1d2, base: 0x6f685c, roof: 0x4f5256, roofStyle: 'dark',       facade: 'balcony', accent: 0xc23e34, endYellow: false, redTopCenter: true, eastWing: true },
    13: { floors: 5, w: 49.8, d: 12.2, wall: 0xeadfc7, base: 0x7b715e, roof: 0xb6a183, roofStyle: 'tan_bluebox',facade: 'balcony', accent: 0xb79b73, endYellow: false },
    14: { floors: 5, w: 49.8, d: 12.2, wall: 0xe7e1d1, base: 0x78715f, roof: 0x5c5854, roofStyle: 'dark',       facade: 'balcony', accent: 0xb94338, endYellow: true,  redFascia: true },
    15: { floors: 5, w: 49.8, d: 12.2, wall: 0xe6e0d2, base: 0x757063, roof: 0x5f5b57, roofStyle: 'dark',       facade: 'balcony', accent: 0xb94338, endYellow: false, redFascia: true },
    16: { floors: 5, w: 49.8, d: 12.2, wall: 0xe4dfd3, base: 0x726f67, roof: 0x63605d, roofStyle: 'dark',       facade: 'balcony', accent: 0x9f998f, endYellow: false },
    17: { floors: 5, w: 49.8, d: 12.2, wall: 0xe6dfcd, base: 0x78715f, roof: 0x5b5854, roofStyle: 'dark',       facade: 'balcony', accent: 0xc49f3b, endYellow: true }
  };

  function buildDormWing(b, spec, cx, cz, w, d, orientZ) {
    // 简化附翼：保持同楼层、同屋面色与开窗节奏
    var floorH = 3.1;
    var H = spec.floors * floorH;
    b.solid(spec.wall, w, H, d, cx, H * 0.5, cz);
    b.solid(spec.base, w + 0.16, 0.85, d + 0.16, cx, 0.425, cz);
    b.solid(spec.roof, w - 0.3, 0.14, d - 0.3, cx, H + 0.07, cz);
    // 女儿墙
    var par = 0xe9e4d8;
    b.solid(par, w, 0.58, 0.22, cx, H + 0.29, cz + d * 0.5 - 0.11);
    b.solid(par, w, 0.58, 0.22, cx, H + 0.29, cz - d * 0.5 + 0.11);
    b.solid(par, 0.22, 0.58, d, cx - w * 0.5 + 0.11, H + 0.29, cz);
    b.solid(par, 0.22, 0.58, d, cx + w * 0.5 - 0.11, H + 0.29, cz);

    if (spec.roofStyle === 'grid') {
      var gridLine = 0xd6d2c8;
      var nx = Math.max(2, Math.round(w / 3.8));
      for (var gx = 1; gx < nx; gx++) {
        b.solid(gridLine, 0.16, 0.06, d - 0.4, cx - w * 0.5 + gx * (w / nx), H + 0.17, cz);
      }
      b.solid(gridLine, w - 0.4, 0.06, 0.18, cx, H + 0.17, cz);
    }

    var bays = Math.max(3, Math.round((orientZ ? d : w) / 3.4));
    var step = (orientZ ? d : w) / bays;
    for (var j = 0; j < spec.floors; j++) {
      var fy = j * floorH;
      b.solid(spec.accent, w + 0.12, 0.18, d + 0.12, cx, fy + floorH - 0.08, cz);
      for (var i = 0; i < bays; i++) {
        var t = (i - (bays - 1) * 0.5) * step;
        if (orientZ) {
          for (var sx = -1; sx <= 1; sx += 2) {
            var fx = cx + sx * (w * 0.5 + 0.05);
            b.solid(0x3a4852, 0.09, 1.75, 2.05, fx, fy + 1.6, cz + t);
            b.glass(0x365263, 0.06, 1.56, 1.85, fx + sx * 0.04, fy + 1.6, cz + t);
          }
        } else {
          for (var sz = -1; sz <= 1; sz += 2) {
            var fz = cz + sz * (d * 0.5 + 0.05);
            b.solid(0x3a4852, 2.05, 1.75, 0.09, cx + t, fy + 1.6, fz);
            b.glass(0x365263, 1.85, 1.56, 0.06, cx + t, fy + 1.6, fz + sz * 0.04);
          }
        }
      }
    }
  }

  function rebuildDorm(group, idx, spec) {
    var floorH = 3.1;
    var W = spec.w;
    var D = spec.d;
    var H = spec.floors * floorH;
    var cz = -0.7;
    var b = makeBatcher(group);

    // 主体
    b.solid(spec.wall, W, H, D, 0, H * 0.5, cz);
    b.solid(spec.base, W + 0.2, 0.85, D + 0.2, 0, 0.425, cz);

    // 西山墙亮黄涂装（西寓14、西寓17 实景明显特征）
    if (spec.endYellow) {
      b.solid(0xe0be3a, 0.14, H - 0.85, D + 0.04, -W * 0.5 - 0.05, 0.85 + (H - 0.85) * 0.5, cz);
    }

    // 东/西山墙小楼梯阳台/采光窗（西寓13 等明显）
    for (var s = 0; s < spec.floors; s++) {
      var ey = s * floorH + 1.55;
      b.solid(0x384853, 0.09, 1.6, 2.2, -W * 0.5 - 0.04, ey, cz);
      b.glass(0x344c5c, 0.06, 1.4, 1.9, -W * 0.5 - 0.09, ey, cz);
      b.solid(0x384853, 0.09, 1.6, 2.2, W * 0.5 + 0.04, ey, cz);
      b.glass(0x344c5c, 0.06, 1.4, 1.9, W * 0.5 + 0.09, ey, cz);
      if (idx === 13) {
        b.solid(0xf1ece0, 0.9, 0.16, 2.6, -W * 0.5 - 0.45, s * floorH + 0.08, cz);
        b.solid(0xf1ece0, 0.08, 1.0, 2.6, -W * 0.5 - 0.88, s * floorH + 0.58, cz);
      }
    }

    // 立面窗排与阳台风格
    var bays = 13;
    var pitch = 3.72;
    var frameC = 0x384853;
    var trimC = 0xf2ede2;
    var winC1 = 0x334b5a;
    var winC2 = 0x426173;

    for (var f = 0; f < spec.floors; f++) {
      var flY = f * floorH;
      // 层间水平腰线
      if (spec.facade === 'ribbon') {
        b.solid(spec.accent, W + 0.22, 0.46, D + 0.22, 0, flY + 0.36, cz);
        b.solid(0xf0f2f0, W + 0.18, 0.30, D + 0.18, 0, flY + floorH - 0.16, cz);
      } else {
        b.solid(spec.accent, W + 0.16, 0.20, D + 0.16, 0, flY + floorH - 0.09, cz);
      }

      row(bays, pitch, function (u, i) {
        var entry = (f === 0 && i === 6);
        var winY = flY + (entry ? 1.35 : 1.58);
        for (var side = -1; side <= 1; side += 2) {
          var vFace = cz + side * (D * 0.5);
          if (spec.facade === 'ribbon') {
            var rW = entry ? 2.8 : pitch - 0.18;
            var rH = entry ? 2.6 : 1.72;
            b.solid(frameC, rW + 0.06, rH + 0.06, 0.08, u, winY, vFace + side * 0.04);
            b.glass((i + f) % 3 === 0 ? winC2 : winC1, rW, rH - 0.08, 0.05, u, winY, vFace + side * 0.09);
            b.solid(0xd8dde0, 0.07, rH, 0.06, u, winY, vFace + side * 0.13);
          } else if (spec.facade === 'flush') {
            var fW = entry ? 2.7 : 2.35;
            var fH = entry ? 2.65 : 1.65;
            b.solid(frameC, fW + 0.1, fH + 0.1, 0.08, u, winY, vFace + side * 0.04);
            b.glass((i * 3 + f + side) % 4 === 0 ? winC2 : winC1, fW - 0.08, fH - 0.08, 0.05, u, winY, vFace + side * 0.09);
            b.solid(trimC, fW + 0.22, 0.1, 0.24, u, winY - fH * 0.5 - 0.06, vFace + side * 0.09);
            b.solid(0xbec4c6, 0.07, fH, 0.05, u, winY, vFace + side * 0.13);
          } else {
            // balcony 风格（西寓1–4、10、12–17）
            var bW = entry ? 2.65 : 2.52;
            var bH = entry ? 2.68 : (side > 0 ? 2.25 : 1.64);
            b.solid(frameC, bW, bH, 0.08, u, winY, vFace + side * 0.04);
            b.glass((i * 7 + f * 3 + side + 1) % 5 < 2 ? winC2 : winC1, bW - 0.18, bH - 0.14, 0.05, u, winY, vFace + side * 0.10);
            b.solid(0xb5bcc0, 0.075, bH, 0.05, u, winY, vFace + side * 0.14);
            if (side > 0 && f > 0) {
              b.solid(trimC, 3.35, 0.16, 1.38, u, flY, vFace + 0.69);
              b.solid(frameC, 3.28, 0.08, 0.08, u, flY + 1.05, vFace + 1.34);
              row(8, 0.42, function (a) {
                b.solid(frameC, 0.045, 0.96, 0.045, u + a, flY + 0.56, vFace + 1.34);
              });
              b.solid(trimC, 0.10, 1.06, 1.28, u - 1.62, flY + 0.53, vFace + 0.66);
              b.solid(trimC, 0.10, 1.06, 1.28, u + 1.62, flY + 0.53, vFace + 0.66);
            }
          }
        }
      });
    }

    // 入口雨棚与暖色门灯
    b.solid(spec.redTopCenter ? 0xc43c32 : trimC, 4.2, 0.24, 1.9, 0, 2.95, cz + D * 0.5 + 0.95);
    b.accent(0xffe6b1, 3.3, 0.10, 0.14, 0, 2.78, cz + D * 0.5 + 1.82);

    // 屋顶主体与女儿墙
    b.solid(spec.roof, W - 0.36, 0.16, D - 0.36, 0, H + 0.08, cz);
    var parColor = spec.redFascia ? 0xb94338 : 0xebe6da;
    b.solid(parColor, W, 0.62, 0.22, 0, H + 0.31, cz + D * 0.5 - 0.11);
    b.solid(parColor, W, 0.62, 0.22, 0, H + 0.31, cz - D * 0.5 + 0.11);
    b.solid(parColor, 0.22, 0.62, D, -W * 0.5 + 0.11, H + 0.31, cz);
    b.solid(parColor, 0.22, 0.62, D, W * 0.5 - 0.11, H + 0.31, cz);

    // 屋顶中央红色装饰带（西寓3、4、12）
    if (spec.redTopCenter) {
      b.solid(0xc43c32, 6.4, 0.52, 0.34, 0, H + 0.34, cz + D * 0.5 + 0.05);
      b.solid(0xc43c32, 6.4, 0.52, 0.34, 0, H + 0.34, cz - D * 0.5 - 0.05);
    }

    // 分楼栋屋顶实景细节
    if (spec.roofStyle === 'grid') {
      var gridC = 0xdad5ca;
      row(11, 4.1, function (u) {
        b.solid(gridC, 0.16, 0.07, D - 0.5, u, H + 0.19, cz);
      });
      b.solid(gridC, W - 0.5, 0.07, 0.20, 0, H + 0.19, cz);
    } else if (spec.roofStyle === 'vents' || spec.roofStyle === 'tan_vents') {
      // 两排小方形屋顶通风/设备箱 + 中央分缝（对应 02/h12, h13, down.jpg）
      b.solid(0x909599, 0.14, 0.08, D - 0.4, 0, H + 0.18, cz);
      row(10, 4.4, function (u, i) {
        b.solid(0x8b867d, 0.95, 0.65, 0.85, u, H + 0.46, cz - 2.3);
        if (i % 2 === 0) {
          b.solid(0x7c7870, 0.88, 0.56, 0.82, u + 0.6, H + 0.42, cz + 2.1);
        }
      });
      if (spec.roofStyle === 'tan_vents') {
        // 西端屋顶空调机组（02/h13）
        b.solid(0xc7ccd0, 4.2, 1.0, 2.2, -W * 0.5 + 4.8, H + 0.66, cz + 1.5);
      }
    } else if (spec.roofStyle === 'tan_bluebox') {
      b.solid(0x2894cf, 2.8, 1.15, 2.4, -W * 0.5 + 3.2, H + 0.72, cz + 1.2);
      b.solid(0x918677, 0.16, 0.07, D - 0.5, 0, H + 0.19, cz);
    } else {
      // 其余平屋顶保留中央伸缩缝与两侧低矮楼梯间
      b.solid(spec.roofStyle === 'silver' ? 0x9aa2a8 : 0x2c3035, 0.14, 0.07, D - 0.5, 0, H + 0.18, cz);
      b.solid(0x9fa5aa, 3.0, 1.05, 2.2, -W * 0.5 + 5.8, H + 0.68, cz - 2.6);
      b.solid(0x9fa5aa, 3.0, 1.05, 2.2, W * 0.5 - 5.8, H + 0.68, cz - 2.6);
    }

    // 西寓2 西端青绿色玻璃入口雨棚/门厅（02/h13, h17, down.jpg）
    if (spec.westCanopy) {
      b.solid(0x3a9c93, 2.8, 0.18, 4.6, -W * 0.5 - 1.4, 3.25, cz + 0.5);
      b.glass(0x52bfb4, 2.6, 2.9, 4.2, -W * 0.5 - 1.3, 1.45, cz + 0.5);
      b.solid(0xdde4e4, 0.14, 3.2, 0.14, -W * 0.5 - 2.65, 1.6, cz - 1.5);
      b.solid(0xdde4e4, 0.14, 3.2, 0.14, -W * 0.5 - 2.65, 1.6, cz + 2.5);
    }

    // 西寓4 西南向附翼（形成倒 L / Γ 形，02/h14, h17, h18 与 03/h22）
    // 南面距西寓3 保留约 4.8m 通道，不重叠
    if (spec.southWestWing) {
      buildDormWing(b, spec, -W * 0.5 + 5.2, cz + D * 0.5 + 5.5, 10.4, 11.0, true);
    }

    // 西寓12 东翼（02/h18, h22 与 03/h12–h14）
    if (spec.eastWing) {
      buildDormWing(b, spec, 20.0, 13.0, 10.0, 15.0, true);
    }

    b.commit('audit-dorm-' + idx);
  }

  for (var di = 1; di <= 17; di++) {
    var dGroup = envGroup.getObjectByName('西寓' + di);
    if (dGroup && hideAndTag(dGroup)) {
      rebuildDorm(dGroup, di, dormSpecs[di]);
    }
  }

  // ---------------- 2. 专用精细辅助函数（学苑/学府餐厅独立材质、曲面雨棚、镂空中文字、横幅） ----------------
  function makeTileMat(baseCss, groutCss, repeatX, repeatY) {
    if (typeof makeCanvas !== 'function') {
      return new T.MeshStandardMaterial({ color: baseCss, roughness: 0.78, metalness: 0.05 });
    }
    var pair = makeCanvas(256, 256);
    var c = pair[0], ctx = pair[1];
    ctx.fillStyle = baseCss;
    ctx.fillRect(0, 0, 256, 256);
    // 轻微马赛克色差变化，模拟实景米白小方砖
    var step = 16;
    for (var gy = 0; gy < 256; gy += step) {
      for (var gx = 0; gx < 256; gx += step) {
        var n = ((gx * 13 + gy * 37) % 19) - 9;
        ctx.fillStyle = n > 0 ? 'rgba(255,252,240,' + (n * 0.012).toFixed(3) + ')' : 'rgba(130,118,92,' + (-n * 0.012).toFixed(3) + ')';
        ctx.fillRect(gx + 1, gy + 1, step - 2, step - 2);
      }
    }
    ctx.strokeStyle = groutCss;
    ctx.lineWidth = 1.4;
    for (var i = 0; i <= 256; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX || 4, repeatY || 2);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.04
    });
  }

  function makeModernPanelMat(baseCss, seamCss, repeatX, repeatY) {
    if (typeof makeCanvas !== 'function') {
      return new T.MeshStandardMaterial({ color: baseCss, roughness: 0.74, metalness: 0.08 });
    }
    var pair = makeCanvas(256, 256);
    var c = pair[0], ctx = pair[1];
    ctx.fillStyle = baseCss;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = seamCss;
    ctx.lineWidth = 2;
    for (var x = 0; x <= 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (var y = 0; y <= 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX || 4, repeatY || 2);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.08
    });
  }

  function makeCharSignMesh(ch, w, h, fg, strokeColor, backHex, x, y, z, ry) {
    if (typeof makeCanvas !== 'function' || !ch) return null;
    var pair = makeCanvas(256, 256);
    var canvas = pair[0], ctx = pair[1];
    ctx.clearRect(0, 0, 256, 256);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 205px "Kaiti SC","STKaiti","PingFang SC","Microsoft YaHei",serif';
    if (strokeColor) {
      ctx.lineWidth = 10;
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(ch, 128, 134);
    }
    ctx.fillStyle = fg;
    ctx.fillText(ch, 128, 134);

    var tex = new T.CanvasTexture(canvas);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;

    var grp = new T.Group();
    grp.position.set(x, y, z);
    if (ry) grp.rotation.y = ry;

    var frontMat = new T.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.16,
      roughness: 0.32,
      metalness: 0.38,
      emissive: 0xffc857,
      emissiveMap: tex,
      emissiveIntensity: 0
    });
    var front = new T.Mesh(new T.PlaneGeometry(w, h), frontMat);
    front.position.z = 0.04;
    grp.add(front);

    // 背面微偏暗金层制造立体厚度，避免从建筑北侧透出镜像反字
    var backMat = new T.MeshStandardMaterial({
      map: tex,
      color: backHex !== undefined ? backHex : 0x7b561c,
      transparent: true,
      alphaTest: 0.16,
      roughness: 0.55,
      metalness: 0.45,
      side: T.DoubleSide
    });
    var back = new T.Mesh(new T.PlaneGeometry(w, h), backMat);
    back.position.z = -0.04;
    grp.add(back);

    if (typeof window !== 'undefined' && window.t0ExtraHooks && window.t0ExtraHooks.accentGlowMats) {
      window.t0ExtraHooks.accentGlowMats.push(frontMat);
    }
    return grp;
  }

  function makeDiningBannerMesh(w, h, x, y, z) {
    if (typeof makeCanvas !== 'function') return null;
    var pair = makeCanvas(1024, 144);
    var c = pair[0], ctx = pair[1];
    // 左半红底/浅蓝底宣传栏
    ctx.fillStyle = '#dde5eb';
    ctx.fillRect(0, 0, 504, 144);
    ctx.fillStyle = '#b92c27';
    ctx.fillRect(0, 108, 504, 36);
    ctx.fillStyle = '#244a75';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 30px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('文明用餐  珍惜粮食', 252, 48);
    ctx.fillStyle = '#5a2220';
    ctx.font = 'bold 22px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('光盘行动从我做起', 252, 84);
    // 右半暖黄/红字“拒绝舌尖上的浪费”
    ctx.fillStyle = '#eee3cc';
    ctx.fillRect(520, 0, 504, 144);
    ctx.fillStyle = '#b92c27';
    ctx.fillRect(520, 108, 504, 36);
    ctx.fillStyle = '#9e2620';
    ctx.font = 'bold 24px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('厉行节约  反对浪费', 772, 42);
    ctx.font = 'bold 36px "Kaiti SC","STKaiti","Microsoft YaHei",serif';
    ctx.fillText('拒绝舌尖上的浪费', 772, 82);
    // 中缝深灰边框
    ctx.fillStyle = '#5b6268';
    ctx.fillRect(504, 0, 16, 144);

    var tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    var mat = new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.62,
      metalness: 0.04
    });
    var mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    return mesh;
  }

  function addBullnoseCanopy(targetGroup, mat, centerX, bottomY, thickness, startZ, endZ, width) {
    var r = thickness * 0.5;
    var cy = bottomY + r;
    var straightD = Math.max(0.2, endZ - startZ - r);
    // 平直顶/底主体
    var body = new T.Mesh(new T.BoxGeometry(width, thickness, straightD), mat);
    body.position.set(centerX, cy, startZ + straightD * 0.5);
    body.castShadow = true;
    body.receiveShadow = true;
    targetGroup.add(body);
    // 前沿圆弧包边（bullnose）
    var frontCyl = new T.Mesh(new T.CylinderGeometry(r, r, width, 18, 1, false), mat);
    frontCyl.rotation.z = Math.PI * 0.5;
    frontCyl.position.set(centerX, cy, endZ - r);
    frontCyl.castShadow = true;
    frontCyl.receiveShadow = true;
    targetGroup.add(frontCyl);
    // 左右两端转角圆头
    var endGeo = new T.CylinderGeometry(r, r, straightD, 14, 1, false);
    for (var s = -1; s <= 1; s += 2) {
      var sideCyl = new T.Mesh(endGeo, mat);
      sideCyl.rotation.x = Math.PI * 0.5;
      sideCyl.position.set(centerX + s * (width * 0.5), cy, startZ + straightD * 0.5);
      sideCyl.castShadow = true;
      sideCyl.receiveShadow = true;
      targetGroup.add(sideCyl);
      var cap = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat);
      cap.position.set(centerX + s * (width * 0.5), cy, endZ - r);
      cap.castShadow = true;
      cap.receiveShadow = true;
      targetGroup.add(cap);
    }
  }

  // ---------------- 2. 学苑餐厅（地面实景 26 + 航拍 02/h00, h10, h24, 03/h26 多视角精细重建） ----------------
  // 局部原点对应世界 (88, 0, -370)；南侧正学路中心 z=-345 (局部 +25)，北侧西寓7中心 z=-401 (局部 -31)
  var xueyuanGroup = envGroup.getObjectByName('学苑餐厅');
  if (xueyuanGroup && hideAndTag(xueyuanGroup)) {
    var xy = makeBatcher(xueyuanGroup);
    var xyW = 54.0, xyD = 24.0, xyH = 13.2; // 3 层主体，每层 4.4m
    var xyZ0 = 0; // z ∈ [-12, +12]
    var xySouth = xyZ0 + xyD * 0.5; // +12.0 (世界 -358)
    var xyNorth = xyZ0 - xyD * 0.5; // -12.0 (世界 -382)
    var xyWest = -xyW * 0.5;        // -27.0
    var xyEast = xyW * 0.5;         // +27.0
    var xyEc = 2.0;                 // 南主入口中心（避开西南角 4 层塔楼，与主立面协调）

    // 色彩参数（参照地面实景 26_学苑餐厅.jpg 米白/浅米黄小方砖与蓝灰横百叶装饰带）
    var xyTile = 0xd9d1b4;
    var xyTileLight = 0xe3dcc2;
    var xyTileShade = 0xc6be9f;
    var xyBandBlue = 0x768894;
    var xyBandDark = 0x5c6d78;
    var xyBase = 0x626567;
    var xyFrame = 0x3b4850;
    var xyMullion = 0xbac2c6;
    var xyRoof = 0x7b786e;
    var xyBlueSky = 0x1cb4e8;
    var xyTeal = 0x2c9ea8;
    var xySteel = 0x3a4045;

    // 专属米白小方砖材质用于曲面圆弧雨棚与南向主墙质感层
    var xyTileMat = makeTileMat('#d9d1b4', '#9e967b', 6, 3);
    var xyCanopyTileMat = makeTileMat('#d5ccb0', '#968d73', 5, 1.2);

    // 主体 3 层体量 + 勒脚（严丝合缝贴地 y=0）
    xy.solid(xyTile, xyW, xyH, xyD, 0, xyH * 0.5, xyZ0);
    xy.solid(xyBase, xyW + 0.34, 0.85, xyD + 0.34, 0, 0.425, xyZ0);
    // 南主立面瓷砖微凸贴面（避开主入口玻璃区，增强近景质感）
    var southTileSkin = new T.Mesh(new T.BoxGeometry(xyW - 0.1, xyH - 0.9, 0.06), xyTileMat);
    southTileSkin.position.set(0, 0.85 + (xyH - 0.9) * 0.5, xySouth + 0.01);
    southTileSkin.receiveShadow = true;
    xueyuanGroup.add(southTileSkin);

    // 屋顶主体 + 女儿墙 + 浅色压顶
    xy.solid(xyRoof, xyW - 0.6, 0.18, xyD - 0.6, 0, xyH + 0.09, xyZ0);
    // 南侧女儿墙（中央 4 鳍之间局部微凹槽口，对应实景 26）
    xy.solid(xyTileLight, (xyEc - 2.2) - xyWest, 0.88, 0.38, (xyWest + (xyEc - 2.2)) * 0.5, xyH + 0.44, xySouth - 0.19);
    xy.solid(xyTileLight, xyEast - (xyEc + 2.2), 0.88, 0.38, ((xyEc + 2.2) + xyEast) * 0.5, xyH + 0.44, xySouth - 0.19);
    xy.solid(xyTileShade, 4.4, 0.42, 0.38, xyEc, xyH + 0.21, xySouth - 0.19);
    xy.solid(xyTileLight, xyW, 0.88, 0.38, 0, xyH + 0.44, xyNorth + 0.19);
    xy.solid(xyTileLight, 0.38, 0.88, xyD, xyWest + 0.19, xyH + 0.44, xyZ0);
    xy.solid(xyTileLight, 0.38, 0.88, xyD, xyEast - 0.19, xyH + 0.44, xyZ0);
    // 女儿墙顶压顶
    xy.solid(0xc9c3af, (xyEc - 2.2) - xyWest + 0.1, 0.12, 0.48, (xyWest + (xyEc - 2.2)) * 0.5, xyH + 0.94, xySouth - 0.19);
    xy.solid(0xc9c3af, xyEast - (xyEc + 2.2) + 0.1, 0.12, 0.48, ((xyEc + 2.2) + xyEast) * 0.5, xyH + 0.94, xySouth - 0.19);
    xy.solid(0xc9c3af, xyW + 0.1, 0.12, 0.48, 0, xyH + 0.94, xyNorth + 0.19);
    xy.solid(0xc9c3af, 0.48, 0.12, xyD + 0.1, xyWest + 0.19, xyH + 0.94, xyZ0);
    xy.solid(0xc9c3af, 0.48, 0.12, xyD + 0.1, xyEast - 0.19, xyH + 0.94, xyZ0);

    // 3 层层间蓝灰横向百叶/线条装饰带 + 窗间墙（完全还原实景 26 的特征横纹）
    for (var xf = 0; xf < 3; xf++) {
      var flBase = xf * 4.4;
      var winY = flBase + (xf === 0 ? 2.45 : 2.38);
      var winH = xf === 0 ? 2.1 : 1.75;
      // 层间水平挑带
      xy.solid(xyTileShade, xyW + 0.22, 0.26, xyD + 0.22, 0, flBase + 4.27, xyZ0);
      // 窗下与窗侧 4 条细蓝灰横线条纹
      for (var st = 0; st < 4; st++) {
        var sy = flBase + 1.0 + st * 0.24;
        if (xf === 0) {
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, xyW + 0.10, 0.11, 0.08, 0, sy, xyNorth - 0.04);
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, 0.08, 0.11, xyD + 0.10, xyEast + 0.04, sy, xyZ0);
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, 0.08, 0.11, xyD + 0.10, xyWest - 0.04, sy, xyZ0);
        } else {
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, xyW + 0.12, 0.12, 0.08, 0, sy, xySouth + 0.05);
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, xyW + 0.12, 0.12, 0.08, 0, sy, xyNorth - 0.05);
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, 0.08, 0.12, xyD + 0.12, xyEast + 0.05, sy, xyZ0);
          xy.solid(st % 2 === 0 ? xyBandBlue : xyBandDark, 0.08, 0.12, xyD + 0.12, xyWest - 0.05, sy, xyZ0);
        }
      }

      // 南立面窗排 + 1F 防盗格栅（实景 26 明显可见）
      row(11, 4.5, function (u, i) {
        if (xf === 0 && u > xyEc - 10.6 && u < xyEc + 10.6) return;
        // 避免与西南塔楼重叠
        if (u < xyWest + 9.6) return;
        var isCenter = (Math.abs(u - xyEc) < 6.8);
        var wW = isCenter ? 3.55 : 3.85;
        xy.solid(xyFrame, wW + 0.12, winH + 0.12, 0.10, u, winY, xySouth + 0.05);
        xy.glass((i + xf) % 3 === 0 ? 0x4b7482 : 0x3b6070, wW - 0.06, winH - 0.08, 0.06, u, winY, xySouth + 0.09);
        // 铝框中梃
        row(3, wW / 3.2, function (m) {
          xy.solid(xyMullion, 0.055, winH, 0.05, u + m, winY, xySouth + 0.12);
        });
        // 1F 防盗竖格栅
        if (xf === 0) {
          row(7, wW / 7.2, function (g) {
            xy.solid(0xc2c8cc, 0.032, winH - 0.06, 0.04, u + g, winY, xySouth + 0.15);
          });
        }
      });

      // 北立面窗排
      row(11, 4.5, function (u, i) {
        if (xf === 0 && Math.abs(u - 2) < 4.5) return;
        xy.solid(xyFrame, 3.6, winH + 0.1, 0.10, u, winY, xyNorth - 0.05);
        xy.glass((i + xf) % 3 === 0 ? 0x456978 : 0x365564, 3.4, winH - 0.08, 0.06, u, winY, xyNorth - 0.09);
        xy.solid(xyMullion, 0.055, winH, 0.05, u, winY, xyNorth - 0.12);
      });

      // 东/西山墙窗排
      row(4, 5.2, function (v, i) {
        xy.solid(xyFrame, 0.10, winH + 0.1, 3.5, xyEast + 0.05, winY, v);
        xy.glass((i + xf) % 2 === 0 ? 0x456978 : 0x375664, 0.06, winH - 0.08, 3.3, xyEast + 0.09, winY, v);
        xy.solid(xyMullion, 0.05, winH, 0.055, xyEast + 0.12, winY, v);
        if (v < 2.2) {
          xy.solid(xyFrame, 0.10, winH + 0.1, 3.5, xyWest - 0.05, winY, v);
          xy.glass((i + xf) % 2 === 0 ? 0x456978 : 0x375664, 0.06, winH - 0.08, 3.3, xyWest - 0.09, winY, v);
          xy.solid(xyMullion, 0.05, winH, 0.055, xyWest - 0.12, winY, v);
        }
      });
    }

    // 实景 26 左侧 3F 圆窗细节
    var portHole = new T.Mesh(
      new T.CylinderGeometry(0.62, 0.62, 0.16, 20),
      new T.MeshStandardMaterial({ color: 0x3f5e6e, roughness: 0.28, metalness: 0.25 })
    );
    portHole.rotation.x = Math.PI * 0.5;
    portHole.position.set(-15.6, 11.18, xySouth + 0.06);
    xueyuanGroup.add(portHole);
    var portRing = new T.Mesh(
      new T.TorusGeometry(0.64, 0.09, 10, 22),
      new T.MeshStandardMaterial({ color: 0xc9c2ab, roughness: 0.72 })
    );
    portRing.position.set(-15.6, 11.18, xySouth + 0.12);
    xueyuanGroup.add(portRing);

    // 3F 窗下少量空调外机（参照实景 26 右侧与左侧可见的挂机）
    var acSpots = [-13.2, 13.8, 17.5, 19.2, -9.8];
    for (var aci = 0; aci < acSpots.length; aci++) {
      var acx = acSpots[aci];
      xy.solid(0xd6d9da, 0.85, 0.58, 0.36, acx, 9.72, xySouth + 0.26);
      xy.solid(0x4a5258, 0.44, 0.44, 0.04, acx - 0.15, 9.72, xySouth + 0.45);
      xy.solid(0x63696e, 0.08, 0.28, 0.32, acx - 0.3, 9.34, xySouth + 0.22);
      xy.solid(0x63696e, 0.08, 0.28, 0.32, acx + 0.3, 9.34, xySouth + 0.22);
    }
    // 入口右侧两根深色立管（参照实景 26 右侧）
    xy.solid(0x2e3134, 0.14, 13.1, 0.14, 14.5, 6.55, xySouth + 0.18);
    xy.solid(0x2e3134, 0.12, 13.1, 0.12, 14.88, 6.55, xySouth + 0.18);

    // ---- 南主入口核心门头（严格对应 26_学苑餐厅.jpg） ----
    // 4 道高耸出挑的米白小方砖竖向翅柱/壁柱（高出女儿墙约 1.15m）
    var finOffsets = [-6.6, -2.2, 2.2, 6.6];
    for (var fi = 0; fi < finOffsets.length; fi++) {
      var fx = xyEc + finOffsets[fi];
      // 上段主翅柱（雨棚顶 5.45 至屋顶上方 15.25）
      xy.solid(xyTileLight, 1.12, 9.8, 1.05, fx, 10.35, xySouth + 0.52);
      xy.solid(xyTileShade, 1.18, 0.18, 1.12, fx, 15.32, xySouth + 0.52);
      // 竖向微凹刻线
      xy.solid(xyTileShade, 0.16, 9.5, 0.08, fx, 10.2, xySouth + 1.06);
      // 1F 下段暗托壁柱
      xy.solid(xyTileShade, 1.0, 3.6, 0.65, fx, 2.45, xySouth + 0.32);
    }

    // 2F 中央挑空大窗幕墙（位于“学苑餐厅”文字后方，不挡字）
    xy.solid(xyFrame, 13.0, 3.85, 0.12, xyEc, 7.1, xySouth + 0.06);
    xy.glass(0x3a6173, 12.6, 3.55, 0.08, xyEc, 7.1, xySouth + 0.12);
    row(6, 2.1, function (m) {
      xy.solid(xyMullion, 0.07, 3.7, 0.08, xyEc + m, 7.1, xySouth + 0.16);
    });
    // 两侧内收贴砖斜支撑（紧贴内侧 ±2.2 主翅柱后缘，避免穿插在“学苑”“餐厅”字缝中）
    for (var bs = -1; bs <= 1; bs += 2) {
      xy.solid(xyTileShade, 0.42, 2.2, 0.9, xyEc + bs * 2.2, 5.95, xySouth + 1.05, -0.35, 0, 0);
    }

    // 标志性圆弧包边（bullnose）米白小方砖主入口大雨棚（宽 20.8m，前挑 4.2m，厚 1.2m）
    addBullnoseCanopy(xueyuanGroup, xyCanopyTileMat, xyEc, 4.25, 1.20, xySouth, xySouth + 4.2, 20.8);
    // 雨棚底面暖色筒灯条
    xy.accent(0xffe7b8, 12.4, 0.08, 0.18, xyEc, 4.22, xySouth + 2.4);

    // 4 个独立金色书法中文字“学 苑 餐 厅”（位于雨棚顶面钢支架上，面向正南 +Z，从室外左→右正读）
    var chars = ['学', '苑', '餐', '厅'];
    for (var ci = 0; ci < 4; ci++) {
      var cx = xyEc + finOffsets[ci];
      var cMesh = makeCharSignMesh(chars[ci], 2.1, 2.2, '#f1b94c', '#8e5e14', 0x6b4610, cx, 7.15, xySouth + 3.45, 0);
      if (cMesh) xueyuanGroup.add(cMesh);
      // 钢架支撑立柱与斜撑（扎根于雨棚顶 y=5.45，绝不悬空）
      xy.solid(xySteel, 0.09, 2.05, 0.09, cx - 0.55, 6.45, xySouth + 3.26);
      xy.solid(xySteel, 0.09, 2.05, 0.09, cx + 0.55, 6.45, xySouth + 3.26);
      xy.solid(xySteel, 1.28, 0.08, 0.08, cx, 6.75, xySouth + 3.26);
      xy.solid(xySteel, 0.07, 1.7, 0.07, cx - 0.55, 6.1, xySouth + 2.75, 0.55, 0, 0);
      xy.solid(xySteel, 0.07, 1.7, 0.07, cx + 0.55, 6.1, xySouth + 2.75, 0.55, 0, 0);
    }

    // 宽大石材台阶（6 级，从 y=0 升至 y=0.90）与入口平台
    xy.solid(0xcbbca0, 10.8, 0.90, 2.6, xyEc, 0.45, xySouth + 1.3);
    for (var stp = 0; stp < 6; stp++) {
      var sh = (6 - stp) * 0.15;
      var sz = xySouth + 2.6 + (stp + 0.5) * 0.42;
      xy.solid(stp % 2 === 0 ? 0xd8cbb0 : 0xcabaa0, 10.8, sh, 0.42, xyEc, sh * 0.5, sz);
    }

    // 左右斜收米白方砖花池挡墙 + 修剪整齐的深绿灌木绿篱
    for (var ps = -1; ps <= 1; ps += 2) {
      var px = xyEc + ps * 7.9;
      xy.solid(xyTile, 5.0, 1.15, 3.8, px, 0.575, xySouth + 1.9);
      // 底座略外扩模拟斜坡收分
      xy.solid(xyTileShade, 5.25, 0.45, 4.05, px, 0.225, xySouth + 1.9);
      xy.solid(0xbcb59d, 5.15, 0.10, 3.92, px, 1.20, xySouth + 1.9);
      // 修剪灌木绿篱（多层次深绿质感）
      xy.solid(0x2f5a2d, 4.5, 0.72, 2.9, px, 1.56, xySouth + 1.95);
      xy.solid(0x3a6c35, 4.2, 0.24, 2.6, px, 1.92, xySouth + 1.95);
      xy.solid(0x467b3e, 3.6, 0.14, 1.8, px, 2.02, xySouth + 2.0);
    }

    // 1F 退凹多扇铝框玻璃门厅（位于台阶上方 y=0.90 起，顶高止于 y=3.02 以让出横幅）
    xy.solid(xyFrame, 9.6, 2.15, 0.16, xyEc, 1.975, xySouth + 0.10);
    row(4, 2.25, function (dx) {
      xy.glass(0x2f4f5c, 1.95, 1.98, 0.08, xyEc + dx, 1.94, xySouth + 0.18);
      xy.solid(0xc9d0d4, 0.09, 2.02, 0.10, xyEc + dx, 1.94, xySouth + 0.21);
      // 门玻璃红色防撞横条
      xy.solid(0xb8352e, 1.92, 0.08, 0.04, xyEc + dx, 1.85, xySouth + 0.24);
    });
    // 门厅两侧 1F 格栅大窗
    for (var sps = -1; sps <= 1; sps += 2) {
      var sxw = xyEc + sps * 7.6;
      xy.solid(xyFrame, 3.4, 2.2, 0.10, sxw, 2.45, xySouth + 0.06);
      xy.glass(0x34525e, 3.2, 2.0, 0.06, sxw, 2.45, xySouth + 0.10);
      row(6, 0.5, function (g) {
        xy.solid(0xbec5c9, 0.032, 1.98, 0.04, sxw + g, 2.45, xySouth + 0.14);
      });
    }

    // 门厅正上方双联红米色宣传横幅（前移至 xySouth + 0.72 彻底避开 ±2.2 暗托壁柱穿模）
    xy.solid(0x52585e, 9.6, 1.24, 0.06, xyEc, 3.63, xySouth + 0.68);
    var banner = makeDiningBannerMesh(9.4, 1.18, xyEc, 3.63, xySouth + 0.73);
    if (banner) xueyuanGroup.add(banner);

    // 入口南侧深灰蓝石材铺装广场前坪（北接建筑，南止局部 +20.4，距正学路中心 +25 留 4.6m）
    xy.solid(0x525d66, 44.0, 0.05, 8.4, 4.0, 0.025, xySouth + 4.2);
    row(9, 4.8, function (gx) {
      xy.solid(0x7c868e, 0.08, 0.06, 8.4, 4.0 + gx, 0.03, xySouth + 4.2);
    });
    xy.solid(0x7c868e, 44.0, 0.06, 0.08, 4.0, 0.03, xySouth + 4.4);
    xy.solid(0x7c868e, 44.0, 0.06, 0.08, 4.0, 0.03, xySouth + 8.35);

    // ---- 西南角加高 4 层楼梯/电梯核心塔楼（02/h00、h10、h24） ----
    var twW = 9.6, twD = 9.2, twH = 17.6;
    var twX = xyWest + twW * 0.5;
    var twZ = xySouth - twD * 0.5;
    xy.solid(xyTileLight, twW, twH, twD, twX, twH * 0.5, twZ);
    xy.solid(xyBase, twW + 0.25, 0.85, twD + 0.25, twX, 0.425, twZ);
    xy.solid(xyRoof, twW - 0.5, 0.16, twD - 0.5, twX, twH + 0.08, twZ);
    xy.solid(xyTileLight, twW, 0.68, 0.34, twX, twH + 0.34, twZ + twD * 0.5 - 0.17);
    xy.solid(xyTileLight, twW, 0.68, 0.34, twX, twH + 0.34, twZ - twD * 0.5 + 0.17);
    xy.solid(xyTileLight, 0.34, 0.68, twD, twX - twW * 0.5 + 0.17, twH + 0.34, twZ);
    xy.solid(xyTileLight, 0.34, 0.68, twD, twX + twW * 0.5 - 0.17, twH + 0.34, twZ);
    // 塔楼楼梯竖向采光窗
    xy.solid(xyFrame, 2.2, 11.4, 0.10, twX, 8.8, xySouth + 0.06);
    xy.glass(0x3a6173, 1.9, 11.0, 0.06, twX, 8.8, xySouth + 0.10);
    xy.solid(xyFrame, 0.10, 9.6, 2.2, xyWest - 0.06, 9.2, twZ);
    xy.glass(0x3a6173, 0.06, 9.2, 1.9, xyWest - 0.10, 9.2, twZ);
    xy.solid(0x9da09e, 3.2, 1.1, 2.8, twX + 1.4, twH + 0.68, twZ - 1.2);

    // ---- 东南侧青绿色玻璃走廊雨棚（02/h00、h10、h24，与中央主雨棚留 0.8m 缝隙不穿插） ----
    var tcX = 20.0, tcW = 13.6, tcD = 3.6;
    xy.glass(xyTeal, tcW, 0.16, tcD, tcX, 3.55, xySouth + tcD * 0.5, 0.14, 0, 0);
    xy.solid(0xd8ecef, tcW + 0.2, 0.18, 0.22, tcX, 3.30, xySouth + tcD);
    xy.solid(0xd8ecef, tcW + 0.2, 0.18, 0.22, tcX, 3.80, xySouth + 0.12);
    row(6, 2.6, function (dx) {
      xy.solid(0xd8ecef, 0.14, 3.35, 0.14, tcX + dx, 1.675, xySouth + tcD - 0.12);
      xy.solid(0xd8ecef, 0.12, 0.14, tcD, tcX + dx, 3.54, xySouth + tcD * 0.5, 0.14, 0, 0);
    });
    // 东南角侧入口玻璃门面
    xy.glass(0x386675, 9.8, 2.9, 0.12, tcX, 1.45, xySouth + 0.10);

    // ---- 北侧次入口/后勤装卸雨棚 ----
    xy.solid(0x8e959a, 7.2, 0.22, 2.4, 2.0, 3.6, xyNorth - 1.2);
    xy.solid(0x52575c, 4.6, 2.9, 0.14, 2.0, 1.45, xyNorth - 0.08);
    xy.solid(0x6e7378, 0.12, 3.55, 0.12, -1.3, 1.775, xyNorth - 2.25);
    xy.solid(0x6e7378, 0.12, 3.55, 0.12, 5.3, 1.775, xyNorth - 2.25);

    // ---- 屋顶核心识别特征（严格对照 02/h00、02/h10、02/h24、03/h26） ----
    // 1. 两大青蓝色矩形采光/天幕顶（带白色边框与纵横钢肋）
    function addBlueSkylight(cx, cz, w, d) {
      xy.solid(0xe6e2d4, w + 0.9, 0.56, d + 0.9, cx, xyH + 0.44, cz);
      xy.solid(xyBlueSky, w, 0.34, d, cx, xyH + 0.78, cz);
      // 采光顶金属压条肋
      var nx = Math.max(3, Math.round(w / 3.2));
      for (var i = 1; i < nx; i++) {
        xy.solid(0xd2eef7, 0.12, 0.08, d + 0.06, cx - w * 0.5 + i * (w / nx), xyH + 0.98, cz);
      }
      xy.solid(0xd2eef7, w + 0.06, 0.08, 0.14, cx, xyH + 0.98, cz);
    }
    addBlueSkylight(11.5, 2.2, 19.6, 10.6);   // 南侧大青蓝采光顶
    addBlueSkylight(15.6, -6.8, 12.6, 7.0);   // 北侧小青蓝采光顶

    // 东侧银灰彩钢板屋面带（紧邻大采光顶东侧，航拍 02/h00 明显）
    xy.solid(0x9ea5a9, 4.4, 0.18, 20.6, 23.0, xyH + 0.25, -0.4);
    row(9, 2.4, function (vz) {
      xy.solid(0xbcc2c6, 4.3, 0.06, 0.12, 23.0, xyH + 0.36, -0.4 + vz);
    });

    // 2. 西中部成组米色排风/烟道塔（8 座不同高度，配深灰金属风帽）
    var shaftSpecs = [
      [-14.2, -5.8, 2.3, 4.2, 2.1],
      [-9.2,  -6.0, 2.1, 3.8, 2.0],
      [-4.2,  -5.6, 2.2, 4.4, 2.1],
      [-12.0, -0.6, 2.4, 3.9, 2.2],
      [-7.0,  -0.2, 2.2, 4.6, 2.0],
      [-2.0,  -0.8, 2.0, 3.6, 1.9],
      [-14.0,  4.8, 2.1, 3.4, 2.0],
      [-5.2,   5.2, 2.0, 3.5, 1.9]
    ];
    for (var sp = 0; sp < shaftSpecs.length; sp++) {
      var s = shaftSpecs[sp];
      xy.solid(0xd6c7a2, s[2], s[3], s[4], s[0], xyH + 0.18 + s[3] * 0.5, s[1]);
      xy.solid(0x5c6063, s[2] + 0.26, 0.24, s[4] + 0.26, s[0], xyH + 0.30 + s[3], s[1]);
      xy.solid(0x3a3f44, s[2] * 0.72, 0.38, s[4] * 0.72, s[0], xyH + 0.56 + s[3], s[1]);
    }

    // 3. 屋顶镀锌铁皮横纵风管与小型风机机组
    xy.solid(0xbcc2c6, 12.6, 0.62, 0.74, -8.5, xyH + 0.56, -3.1);
    xy.solid(0xbcc2c6, 0.74, 0.62, 11.4, -4.6, xyH + 0.56, -0.5);
    xy.solid(0xbcc2c6, 9.2, 0.56, 0.66, -9.2, xyH + 0.52, 2.4);
    xy.solid(0x9ea5aa, 2.4, 1.25, 1.8, -1.5, xyH + 0.80, -8.4);
    xy.solid(0x9ea5aa, 2.1, 1.10, 1.6, 3.8, xyH + 0.72, -7.8);

    // 4. 屋顶西沿亮蓝色金属包边/管道（02/h00、02/h24 醒目特征）
    xy.solid(0x1f6fd1, 0.82, 0.78, 12.4, xyWest + 0.85, xyH + 0.56, -4.8);
    xy.solid(0x1f6fd1, 8.6, 0.78, 0.82, xyWest + 4.8, xyH + 0.56, -10.8);

    xy.commit('audit-xueyuan');
  }

  // ---------------- 3. 致远楼（去除误加的两块青蓝天窗，恢复平灰屋顶与浅米黄 4 层立面） ----------------
  // 证据来源：02/h10_致远楼.jpg
  var zhiyuanGroup = envGroup.getObjectByName('致远楼');
  if (zhiyuanGroup && hideAndTag(zhiyuanGroup)) {
    var zy = makeBatcher(zhiyuanGroup);
    var zyW = 57, zyD = 38, zyH = 15.8; // 4 层公共楼
    var zyWall = 0xe8dbb8;
    var zyRoof = 0x8e918f;
    var zyTrim = 0xf0e9d8;

    zy.solid(zyWall, zyW, zyH, zyD, 0, zyH * 0.5, 0);
    zy.solid(0x706c64, zyW + 0.3, 0.7, zyD + 0.3, 0, 0.35, 0);
    zy.solid(zyRoof, zyW - 0.6, 0.16, zyD - 0.6, 0, zyH + 0.08, 0);
    zy.solid(zyTrim, zyW, 0.68, 0.35, 0, zyH + 0.34, zyD * 0.5 - 0.17);
    zy.solid(zyTrim, zyW, 0.68, 0.35, 0, zyH + 0.34, -zyD * 0.5 + 0.17);
    zy.solid(zyTrim, 0.35, 0.68, zyD, -zyW * 0.5 + 0.17, zyH + 0.34, 0);
    zy.solid(zyTrim, 0.35, 0.68, zyD, zyW * 0.5 - 0.17, zyH + 0.34, 0);

    // 4 层窗列
    for (var zf = 0; zf < 4; zf++) {
      var zwy = 2.4 + zf * 3.7;
      zy.solid(0xd8caa3, zyW + 0.16, 0.22, zyD + 0.16, 0, zwy - 1.35, 0);
      row(13, 4.1, function (u) {
        if (zf === 0 && Math.abs(u) < 4.5) return;
        zy.solid(0x3a4852, 2.7, 2.05, 0.1, u, zwy, zyD * 0.5 + 0.05);
        zy.glass(0x365668, 2.5, 1.85, 0.06, u, zwy, zyD * 0.5 + 0.10);
        zy.solid(0x3a4852, 2.7, 2.05, 0.1, u, zwy, -zyD * 0.5 - 0.05);
        zy.glass(0x365668, 2.5, 1.85, 0.06, u, zwy, -zyD * 0.5 - 0.10);
      });
      row(8, 4.3, function (v) {
        zy.solid(0x3a4852, 0.1, 2.05, 2.7, -zyW * 0.5 - 0.05, zwy, v);
        zy.glass(0x365668, 0.06, 1.85, 2.5, -zyW * 0.5 - 0.10, zwy, v);
        zy.solid(0x3a4852, 0.1, 2.05, 2.7, zyW * 0.5 + 0.05, zwy, v);
        zy.glass(0x365668, 0.06, 1.85, 2.5, zyW * 0.5 + 0.10, zwy, v);
      });
    }

    // 南面入口门廊
    zy.solid(zyTrim, 9.2, 0.42, 2.8, 0, 4.1, zyD * 0.5 + 1.4);
    zy.glass(0x2f5469, 6.2, 3.6, 0.16, 0, 2.0, zyD * 0.5 + 0.12);

    // 屋顶常规灰色设备间（无青蓝天窗）
    zy.solid(0xb0b3b0, 6.4, 1.4, 4.4, -13, zyH + 0.85, -3);
    zy.solid(0xb0b3b0, 5.2, 1.2, 3.8, 12, zyH + 0.76, 4);

    zy.commit('audit-zhiyuan');
    var zySign = makeSignMesh('致 远 楼', 8.0, 1.35, '#1d3c66', '#e7cb7c', '#fff0be', 0, 4.85, zyD * 0.5 + 2.85, 0);
    if (zySign) zhiyuanGroup.add(zySign);
  }

  // ---------------- 4. 学府餐厅（依据 02/h25, 03/h02, 03/h13 航拍独立重建为双体量分段现代 2 层餐厅） ----------------
  // 注意：原 buildWestExpand2023 使用世界坐标创建子节点，group.position 为 (0,0,0)
  // 边界约束：东配房西边界 x=175（本楼东界 <= 171），南楼北边界 z=-487（本楼南界 <= -491.8）
  // 无地面实景图：一层门头字体样式、北立面与细部配色标注为估算/待核
  var xuefuGroup = envGroup.getObjectByName('学府餐厅');
  if (xuefuGroup && hideAndTag(xuefuGroup)) {
    var xfB = makeBatcher(xuefuGroup);
    var xfcx = 153, xfcz = -507;

    // 专属现代浅灰米外墙板材质（与学苑餐厅小方砖明显区分）
    var xfPanelMat = makeModernPanelMat('#dbd9d1', '#b4b2a9', 5, 2);

    // A. 东侧主就餐楼（2 层，高 9.2m；x ∈ [149.0, 169.5], z ∈ [-518.0, -496.0]）
    var eW = 20.5, eD = 22.0, eH = 9.2;
    var eCX = 159.25, eCZ = -507.0;
    var eSouth = eCZ + eD * 0.5; // -496.0
    var eNorth = eCZ - eD * 0.5; // -518.0
    var eEast = eCX + eW * 0.5;  // 169.5 (距东配房 x=175 留 5.5m 通道)

    xfB.solid(0xdad8d0, eW, eH, eD, eCX, eH * 0.5, eCZ);
    xfB.solid(0x4a4f54, eW + 0.28, 0.72, eD + 0.28, eCX, 0.36, eCZ);
    // 南主立面现代分格板贴面（估算）
    var eSkin = new T.Mesh(new T.BoxGeometry(eW - 0.12, eH - 0.8, 0.06), xfPanelMat);
    eSkin.position.set(eCX, 0.72 + (eH - 0.8) * 0.5, eSouth + 0.01);
    eSkin.receiveShadow = true;
    xuefuGroup.add(eSkin);

    // 深炭灰平屋顶 + 灰白压顶女儿墙 + 屋面分格缝
    xfB.solid(0x44484d, eW - 0.5, 0.16, eD - 0.5, eCX, eH + 0.08, eCZ);
    xfB.solid(0xcbc8bf, eW, 0.68, 0.34, eCX, eH + 0.34, eSouth - 0.17);
    xfB.solid(0xcbc8bf, eW, 0.68, 0.34, eCX, eH + 0.34, eNorth + 0.17);
    xfB.solid(0xcbc8bf, 0.34, 0.68, eD, eEast - 0.17, eH + 0.34, eCZ);
    xfB.solid(0xcbc8bf, 0.34, 0.68, eD, eCX - eW * 0.5 + 0.17, eH + 0.34, eCZ);
    xfB.solid(0x3a3f44, eW + 0.14, 0.14, 0.44, eCX, eH + 0.74, eSouth - 0.17);
    xfB.solid(0x3a3f44, eW + 0.14, 0.14, 0.44, eCX, eH + 0.74, eNorth + 0.17);
    xfB.solid(0x3a3f44, 0.44, 0.14, eD + 0.14, eEast - 0.17, eH + 0.74, eCZ);
    xfB.solid(0x3a3f44, 0.44, 0.14, eD + 0.14, eCX - eW * 0.5 + 0.17, eH + 0.74, eCZ);
    // 屋面分格排水缝与低矮检修口/排风帽
    xfB.solid(0x63676b, eW - 0.8, 0.05, 0.14, eCX, eH + 0.19, eCZ);
    xfB.solid(0x63676b, 0.14, 0.05, eD - 0.8, eCX, eH + 0.19, eCZ);
    xfB.solid(0x8e9397, 2.2, 0.85, 1.8, eCX + 5.6, eH + 0.58, eCZ - 5.2);
    xfB.solid(0x6d7276, 1.4, 0.7, 1.4, eCX - 4.2, eH + 0.50, eCZ + 4.8);

    // 深灰钢结构水平腰线与转角竖向收边装饰框
    xfB.solid(0x3d4247, eW + 0.24, 0.30, eD + 0.24, eCX, 4.55, eCZ);
    xfB.solid(0x3d4247, 0.55, eH, 0.55, eEast - 0.1, eH * 0.5, eSouth - 0.1);
    xfB.solid(0x3d4247, 0.55, eH, 0.55, eCX - eW * 0.5 + 0.1, eH * 0.5, eSouth - 0.1);

    // 南面 1F 现代落地玻璃门厅幕墙 + 2F 连续横窗带
    xfB.solid(0x2e353b, 17.6, 3.65, 0.14, eCX, 2.30, eSouth + 0.05);
    xfB.glass(0x385869, 17.2, 3.40, 0.08, eCX, 2.30, eSouth + 0.10);
    row(6, 2.85, function (dx) {
      xfB.solid(0xc2c7ca, 0.08, 3.55, 0.10, eCX + dx, 2.30, eSouth + 0.14);
    });
    // 中央双开自动玻璃门框与齐平红色防撞带（与左右竖梃对齐，消除浮空横条观感）
    xfB.solid(0x2e353b, 5.75, 0.10, 0.12, eCX, 3.12, eSouth + 0.13);
    xfB.solid(0x8e3a32, 5.65, 0.08, 0.03, eCX, 1.72, eSouth + 0.15);
    xfB.solid(0xc2c7ca, 0.07, 1.1, 0.08, eCX - 0.18, 1.72, eSouth + 0.18);
    xfB.solid(0xc2c7ca, 0.07, 1.1, 0.08, eCX + 0.18, 1.72, eSouth + 0.18);
    // 2F 横向连续玻璃窗
    xfB.solid(0x2e353b, 17.6, 2.55, 0.14, eCX, 6.80, eSouth + 0.05);
    xfB.glass(0x3f6578, 17.2, 2.30, 0.08, eCX, 6.80, eSouth + 0.10);
    row(7, 2.45, function (dx) {
      xfB.solid(0xc2c7ca, 0.07, 2.45, 0.08, eCX + dx, 6.80, eSouth + 0.14);
    });

    // 东侧（朝商业街通道）1F/2F 窗排与遮雨挑檐（东界 <= 171.0，距 x=175 留 4.0m）
    row(5, 3.8, function (dz) {
      xfB.solid(0x2e353b, 0.12, 2.9, 2.8, eEast + 0.05, 2.4, eCZ + dz);
      xfB.glass(0x385869, 0.08, 2.65, 2.6, eEast + 0.09, 2.4, eCZ + dz);
      xfB.solid(0x2e353b, 0.12, 2.35, 3.0, eEast + 0.05, 6.8, eCZ + dz);
      xfB.glass(0x3f6578, 0.08, 2.1, 2.8, eEast + 0.09, 6.8, eCZ + dz);
    });
    xfB.solid(0x464c52, 1.4, 0.18, 16.0, eEast + 0.7, 4.15, eCZ);
    // 东侧落水管
    xfB.solid(0x3b4044, 0.12, 9.0, 0.12, eEast + 0.14, 4.5, eSouth - 2.2);
    xfB.solid(0x3b4044, 0.12, 9.0, 0.12, eEast + 0.14, 4.5, eNorth + 2.2);

    // 北侧 2F 窗排与后勤门雨棚（估算）
    row(5, 3.6, function (dx) {
      xfB.solid(0x2e353b, 2.8, 2.35, 0.12, eCX + dx, 6.8, eNorth - 0.05);
      xfB.glass(0x3b5c6e, 2.6, 2.1, 0.08, eCX + dx, 6.8, eNorth - 0.09);
    });
    xfB.solid(0x4a5056, 5.2, 0.20, 1.8, eCX, 3.4, eNorth - 0.9);
    xfB.solid(0x63686d, 3.2, 2.6, 0.14, eCX, 1.3, eNorth - 0.08);

    // 南主入口现代悬挑平雨棚 + 低矮石材台阶（南界 <= -491.8，距南楼北界 -487 留 4.8m）
    xfB.solid(0x3d4247, 18.2, 0.42, 3.2, eCX, 4.56, eSouth + 1.6);
    xfB.solid(0xd6d4cc, 18.0, 0.14, 3.0, eCX, 4.82, eSouth + 1.55);
    xfB.accent(0xffe7b3, 14.8, 0.08, 0.16, eCX, 4.32, eSouth + 2.35);
    // 支撑细钢柱（贴地 y=0）
    xfB.solid(0x363b40, 0.18, 4.35, 0.18, eCX - 7.8, 2.175, eSouth + 2.8);
    xfB.solid(0x363b40, 0.18, 4.35, 0.18, eCX + 7.8, 2.175, eSouth + 2.8);
    // 3 级石材台阶 + 入口铺装带
    xfB.solid(0xbcbab2, 12.6, 0.48, 2.0, eCX, 0.24, eSouth + 1.0);
    xfB.solid(0xc9c7bf, 12.6, 0.32, 0.48, eCX, 0.16, eSouth + 2.24);
    xfB.solid(0xd1cfc7, 12.6, 0.16, 0.48, eCX, 0.08, eSouth + 2.72);
    xfB.solid(0x74787c, 22.0, 0.05, 4.2, eCX - 1.5, 0.025, eSouth + 2.1);

    // B. 西侧低矮后勤/厨房设备附楼（高 7.4m；x ∈ [135.5, 149.0], z ∈ [-517.2, -497.4]，较东楼南面内退 1.4m）
    var wW = 13.5, wD = 19.8, wH = 7.4;
    var wCX = 142.25, wCZ = -507.3;
    var wSouth = wCZ + wD * 0.5; // -497.4
    var wWest = wCX - wW * 0.5;  // 135.5

    xfB.solid(0xcfd0cc, wW, wH, wD, wCX, wH * 0.5, wCZ);
    xfB.solid(0x4d5257, wW + 0.22, 0.65, wD + 0.22, wCX, 0.325, wCZ);
    // 浅灰混凝土设备屋面 + 围合女儿墙井
    xfB.solid(0x9ca0a2, wW - 0.5, 0.16, wD - 0.5, wCX, wH + 0.08, wCZ);
    xfB.solid(0xbfbfb8, wW, 0.68, 0.30, wCX, wH + 0.34, wSouth - 0.15);
    xfB.solid(0xbfbfb8, wW, 0.68, 0.30, wCX, wH + 0.34, wCZ - wD * 0.5 + 0.15);
    xfB.solid(0xbfbfb8, 0.30, 0.68, wD, wWest + 0.15, wH + 0.34, wCZ);

    // 西附楼屋顶密集机电设备（对应 02/h25, 03/h02 明显特征）
    // 3 组天蓝/浅蓝色矩形棚/采光设备盖
    xfB.solid(0x219ed6, 4.8, 0.52, 3.0, wCX - 2.6, wH + 0.52, wCZ + 5.2);
    xfB.solid(0x219ed6, 4.2, 0.48, 2.6, wCX + 2.8, wH + 0.50, wCZ + 5.0);
    xfB.solid(0x2ba9e0, 5.4, 0.44, 2.2, wCX - 1.8, wH + 0.48, wCZ + 0.8);
    // 镀锌银色风管、排烟机组与冷却风机
    xfB.solid(0xbcc2c6, 10.6, 0.54, 0.68, wCX + 0.4, wH + 0.48, wCZ - 3.0);
    xfB.solid(0xbcc2c6, 0.68, 0.54, 10.8, wCX + 2.4, wH + 0.48, wCZ - 2.0);
    xfB.solid(0xbcc2c6, 0.62, 0.50, 7.6, wCX - 3.6, wH + 0.46, wCZ - 4.4);
    xfB.solid(0x888e92, 2.6, 1.15, 1.8, wCX - 1.2, wH + 0.72, wCZ - 6.2);
    xfB.solid(0x888e92, 2.0, 1.05, 1.6, wCX + 3.4, wH + 0.68, wCZ - 6.4);
    xfB.solid(0x6d7378, 1.4, 0.85, 1.4, wCX - 4.2, wH + 0.58, wCZ - 1.6);
    // 西北角小型楼梯间出屋面体块
    xfB.solid(0xc9cac4, 3.8, 2.2, 3.6, wWest + 2.1, wH + 1.1, wCZ - wD * 0.5 + 2.0);
    xfB.solid(0x52565a, 3.6, 0.14, 3.4, wWest + 2.1, wH + 2.27, wCZ - wD * 0.5 + 2.0);

    // 西附楼南/西立面百叶窗、高窗与室外镀锌排风立管
    row(3, 3.6, function (dx) {
      xfB.solid(0x3a4045, 2.6, 1.45, 0.12, wCX + dx, 5.2, wSouth + 0.05);
      xfB.glass(0x3a5866, 2.4, 1.25, 0.08, wCX + dx, 5.2, wSouth + 0.09);
      xfB.solid(0x5c6368, 2.6, 1.1, 0.12, wCX + dx, 2.4, wSouth + 0.05);
    });
    // 修正：原宽/深写反导致门板横插出墙面 2.8m；改为贴合西立面 Z 向展开
    xfB.solid(0x5b6064, 0.14, 2.6, 2.8, wWest - 0.06, 1.3, wCZ + 3.0);
    xfB.solid(0xb8bec2, 0.42, 7.6, 0.42, wWest - 0.25, 3.8, wCZ - 3.6);
    xfB.solid(0xb8bec2, 0.36, 7.6, 0.36, wWest - 0.22, 3.8, wCZ - 5.2);

    xfB.commit('audit-xuefu');
    // 面向正南 (+Z) 招牌（加背衬托板与居中双线边框）
    var xfBack = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 1.62, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x363b40, roughness: 0.6, metalness: 0.3 })
    );
    xfBack.position.set(eCX, 5.56, eSouth + 3.12);
    xuefuGroup.add(xfBack);
    var xfSign = makeSignMesh('学 府 餐 厅', 11.8, 1.48, '#6a2621', '#e6c879', '#f7dfa0', eCX, 5.56, eSouth + 3.22, 0);
    if (xfSign) xuefuGroup.add(xfSign);
  }

  // ---------------- 5. 心理健康教育中心（白色现代 5 层规整立面与深灰平屋顶） ----------------
  // 证据来源：02/h44、03/h06, h08, h10（2023校图同时标 26 新联学院，功能对应待核）
  var psychGroup = envGroup.getObjectByName('心理健康教育中心');
  if (psychGroup && hideAndTag(psychGroup)) {
    var py = makeBatcher(psychGroup);
    var pW = 54, pD = 16, pH = 19.0; // 5 层
    py.solid(0xedf0f2, pW, pH, pD, 0, pH * 0.5, 0);
    py.solid(0x6c7278, pW + 0.2, 0.7, pD + 0.2, 0, 0.35, 0);
    py.solid(0x555c63, pW - 0.5, 0.16, pD - 0.5, 0, pH + 0.08, 0);
    py.solid(0xe2e6ea, pW, 0.65, 0.3, 0, pH + 0.32, pD * 0.5 - 0.15);
    py.solid(0xe2e6ea, pW, 0.65, 0.3, 0, pH + 0.32, -pD * 0.5 + 0.15);
    py.solid(0xe2e6ea, 0.3, 0.65, pD, -pW * 0.5 + 0.15, pH + 0.32, 0);
    py.solid(0xe2e6ea, 0.3, 0.65, pD, pW * 0.5 - 0.15, pH + 0.32, 0);

    // 5 层规整深色窗格
    for (var pf = 0; pf < 5; pf++) {
      var pwy = 2.1 + pf * 3.6;
      row(13, 3.85, function (u) {
        if (pf === 0 && Math.abs(u) < 4.0) return;
        py.solid(0x2f3b44, 2.35, 1.95, 0.1, u, pwy, pD * 0.5 + 0.05);
        py.glass(0x365265, 2.15, 1.75, 0.06, u, pwy, pD * 0.5 + 0.10);
        py.solid(0x2f3b44, 2.35, 1.95, 0.1, u, pwy, -pD * 0.5 - 0.05);
        py.glass(0x365265, 2.15, 1.75, 0.06, u, pwy, -pD * 0.5 - 0.10);
      });
      row(3, 4.4, function (v) {
        py.solid(0x2f3b44, 0.1, 1.95, 2.2, -pW * 0.5 - 0.05, pwy, v);
        py.glass(0x365265, 0.06, 1.75, 2.0, -pW * 0.5 - 0.10, pwy, v);
        py.solid(0x2f3b44, 0.1, 1.95, 2.2, pW * 0.5 + 0.05, pwy, v);
        py.glass(0x365265, 0.06, 1.75, 2.0, pW * 0.5 + 0.10, pwy, v);
      });
    }

    // 中部竖向楼梯间玻璃与入口雨棚
    py.glass(0x3f6075, 5.2, 16.0, 0.16, 0, 9.6, pD * 0.5 + 0.12);
    py.solid(0xdce2e6, 9.6, 0.36, 2.8, 0, 3.85, pD * 0.5 + 1.4);

    py.commit('audit-psych');
    var pySign = makeSignMesh('心理健康教育中心', 9.2, 1.25, '#1e4268', '#d7e2ec', '#ffffff', 0, 4.65, pD * 0.5 + 2.85, 0);
    if (pySign) psychGroup.add(pySign);
  }
}

if (typeof window !== 'undefined') {
  window.westAudit_north = westAudit_north;
}
