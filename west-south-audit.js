/**
 * 河南师范大学本部西区 - 南部主轴教学区核查增量修正函数 (Three.js r128)
 *
 * 依据材料：
 * - HTU-West-Refs/01_西区航拍01/ 与 02_西区航拍02/ 航拍局部图
 * - HTU-West-Refs/地面实景/ 10 张地面实景照片：
 *   05_西区大门.jpg, 07_图书馆.jpg, 08_勤政楼.jpg, 09_音乐艺术中心.jpg,
 *   10_启智楼.jpg, 11_学报编辑部.jpg, 12_田家炳教育书院.jpg, 13_文渊楼.jpg,
 *   14_新五五四教室楼.jpg, 28_印务中心.jpg
 *
 * 坐标约定：Three.js r128，Y 向上，+X 东，-Z 北，地坪 Y = 0。
 * 原则：
 * - 在所有建筑创建完毕后调用 westAudit_south(THREE, envGroup, westBlock, addBox, makeCanvas)
 * - 不修改共享材质（改色前先 clone）
 * - 严禁仅靠 scale.y 拉伸冒充多一层；确认层数的建筑优先调用 westBlock 按实际层数重建楼板与窗排
 * - 避免压占广场或与既有建筑相交；存在场地冲突的附楼暂缓叠建并写入说明
 * - 仅修正影像可直接证实的特征，未实测的精确尺寸与未核清细节标注待核
 */
function westAudit_south(THREE, envGroup, westBlock, addBox, makeCanvas) {
  'use strict';

  if (!THREE || !envGroup) return { modified: [], notes: [] };

  var modified = [];
  var notes = [];
  var tmpColor = new THREE.Color();

  function cloneMat(mesh, colorHex, extra) {
    if (!mesh || !mesh.material || mesh.material.isShaderMaterial) return null;
    var m = mesh.material.clone();
    if (colorHex !== undefined && colorHex !== null && m.color) {
      m.color.setHex(colorHex);
    }
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        if (k === 'emissive' && m.emissive) m.emissive.setHex(extra[k]);
        else m[k] = extra[k];
      });
    }
    m.needsUpdate = true;
    mesh.material = m;
    return m;
  }

  function hexDist(c, targetHex) {
    var t = new THREE.Color(targetHex);
    var dr = c.r - t.r, dg = c.g - t.g, db = c.b - t.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  // 安全地给 westBlock 的 InstancedMesh 按原色表映射为新色表（克隆材质，绝不污染共享材质）
  function recolorWestBlock(group, colorMap) {
    if (!group) return false;
    var changed = false;
    group.traverse(function (obj) {
      if (!obj.isInstancedMesh || !obj.instanceColor) return;
      // 跳过玻璃网格（roughness 较低）
      if (obj.material && obj.material.roughness !== undefined && obj.material.roughness < 0.35) return;
      obj.material = obj.material.clone();
      var count = obj.count;
      for (var i = 0; i < count; i++) {
        obj.getColorAt(i, tmpColor);
        var bestHex = null;
        var bestD = 0.045;
        for (var j = 0; j < colorMap.length; j++) {
          var d = hexDist(tmpColor, colorMap[j][0]);
          if (d < bestD) {
            bestD = d;
            bestHex = colorMap[j][1];
          }
        }
        if (bestHex !== null) {
          tmpColor.setHex(bestHex);
          obj.setColorAt(i, tmpColor);
          changed = true;
        }
      }
      if (changed) obj.instanceColor.needsUpdate = true;
    });
    return changed;
  }

  function mkMat(hex, roughness, metalness) {
    return new THREE.MeshStandardMaterial({
      color: hex,
      roughness: roughness !== undefined ? roughness : 0.84,
      metalness: metalness !== undefined ? metalness : 0.04
    });
  }

  function makePlaqueMat(text, bgHex, borderHex, textHex) {
    if (typeof makeCanvas !== 'function') return mkMat(0x5c2420, 0.55, 0.08);
    var pair = makeCanvas(512, 128);
    var c = pair[0], g = pair[1];
    g.fillStyle = bgHex;
    g.fillRect(0, 0, 512, 128);
    if (borderHex) {
      g.strokeStyle = borderHex;
      g.lineWidth = 6;
      g.strokeRect(6, 6, 496, 116);
    }
    g.fillStyle = textHex;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    var fs = text.length <= 4 ? 64 : text.length <= 7 ? 48 : 36;
    g.font = 'bold ' + fs + 'px "STKaiti","KaiTi","PingFang SC","Microsoft YaHei",serif';
    g.fillText(text, 256, 66);
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.08 });
  }

  // 用 westBlock 按实际层数重建建筑，避免 scale.y 拉伸冒充楼层
  function rebuildWithWestBlock(oldObj, name, x, z, w, d, floors, style) {
    if (typeof westBlock !== 'function' || !oldObj) return null;
    envGroup.remove(oldObj);
    var rebuilt = westBlock(THREE, envGroup, name, x, z, w, d, floors, style);
    return rebuilt || null;
  }

  // =========================================================================
  // 1. 西区大门 (西门) - 05_西区大门.jpg, 01/h06
  // gateGroup 挂载在 scene 而非 envGroup，且五跨石牌楼与实景高度一致，不重复叠加。
  // =========================================================================
  notes.push('西区大门：gateGroup 不在 envGroup 下，05_西区大门.jpg 与 01/h06 均证实既有五跨凯旋门造型基本一致，未重复叠加。');

  // =========================================================================
  // 2. 图书馆 - 07_图书馆.jpg, 01/h00, 02/h32
  // 地面实景 07_图书馆.jpg 确认：灰白干挂石材、两层深灰基座、中央巨拱蓝玻幕墙、
  // 银灰弧形雨棚、大台阶及同心圆环格栅与模型吻合；仅补屋面低调设备带与压顶。
  // =========================================================================
  var lib = envGroup.getObjectByName('河南师范大学 · 图书馆');
  if (lib && typeof addBox === 'function') {
    var libEquipMat = mkMat(0x8e9396, 0.82, 0.12);
    var libCurbMat = mkMat(0xdfd9cc, 0.86, 0.02);
    var libUnit = mkMat(0x6e757a, 0.65, 0.25);
    addBox(lib, 9.0, 0.9, 4.2, -29.5, 30.45, -7.5, libCurbMat, true, true);
    addBox(lib, 9.0, 0.9, 4.2, 29.5, 30.45, -7.5, libCurbMat, true, true);
    addBox(lib, 14.0, 0.75, 3.6, -15.0, 30.38, -39.2, libEquipMat, false, true);
    addBox(lib, 14.0, 0.75, 3.6, 15.0, 30.38, -39.2, libEquipMat, false, true);
    for (var lx = -20; lx <= 20; lx += 10) {
      if (lx === 0) continue;
      addBox(lib, 2.2, 0.85, 1.8, lx, 30.42, -41.5, libUnit, false, true);
    }
    modified.push('河南师范大学 · 图书馆（屋面设备带与女儿墙压顶细节）');
  }

  // =========================================================================
  // 3. 勤政楼 - 08_勤政楼.jpg, 01/h09, 01/h01, 01/h10
  // - 纠偏：从毛主席像向东看 01/h09，画面中间露出的是窄山墙，建筑进深沿视线向东延伸，
  //   与 2023 校图东西长一致。此前将 rotation.y 改为 Math.PI（南北向）混淆了正立面朝向与
  //   长轴且压路，缺乏可靠依据，现已撤销，保留原 rotation.y = -Math.PI/2 以匹配原镜头与校图。
  // - 08_勤政楼.jpg 确认主入口为 4 层中心开间、三跨玻璃门、二层石栏阳台及三块蓝底金边字牌；
  // - 正立面具体朝向存疑待核；附楼暂缓叠建，避免压占道路、广场或与既有建筑相交。
  // =========================================================================
  var qinzheng = envGroup.getObjectByName('勤政楼 · 1956');
  if (qinzheng) {
    modified.push('勤政楼 · 1956（撤销无可靠依据的 rotation.y = Math.PI，保留原 -Math.PI/2 以匹配原镜头与 2023 校图；暂缓附楼叠建）');
    notes.push('勤政楼：01/h09 从毛主席像向东看中间为窄山墙、进深沿视线东西延伸，与 2023 校图一致；已撤销旋转并保留原 -Math.PI/2，不需要改镜头。正立面具体朝向存疑待核；附楼仍暂缓叠建。');
  }

  // =========================================================================
  // 4. 启智楼 - 10_启智楼.jpg, 01/h05, 01/h03, 01/h04
  // - 纠偏：从毛主席像向西看 01/h05，画面中间露出的是窄山墙，建筑进深沿视线向西延伸，
  //   与 2023 校图东西长一致。此前改为南北向（rotation.y = Math.PI / 2）并挪位、压缩后
  //   压住博学路且与化学南楼包围盒相交，现已全部撤销，保留原 rotation.y = 0、原位置与原尺度。
  // - 保留合理立面优化：地面实景 10_启智楼.jpg 证实墙体为浅米黄/暖米灰马赛克砖（非冷灰白），
  //   首层基座为深灰褐石材，屋面补充深灰防水分区与楼梯间。正立面朝向存疑待核。
  // =========================================================================
  var qizhi = envGroup.getObjectByName('启智楼');
  if (qizhi) {
    qizhi.traverse(function (obj) {
      if (!obj.isInstancedMesh || !obj.material) return;
      if (obj.material.map) {
        cloneMat(obj, 0xddd2ba); // 暖米黄浅砖色调，校正先前过度冷灰白化
      } else if (obj.material.color) {
        var c = obj.material.color;
        if (hexDist(c, 0xebd5aa) < 0.12 || hexDist(c, 0xeee3ce) < 0.12) {
          cloneMat(obj, 0xe1d7c2);
        } else if (hexDist(c, 0x656563) < 0.1) {
          cloneMat(obj, 0x5c5b52); // 深灰褐花岗岩基座
        } else if (hexDist(c, 0x99958b) < 0.1) {
          cloneMat(obj, 0x5c6062);
        }
      }
    });
    if (typeof addBox === 'function') {
      var qzRoofDark = mkMat(0x4b5054, 0.9, 0.04);
      var qzBoxWall = mkMat(0xe1d7c2, 0.85, 0.02);
      addBox(qizhi, 24, 0.14, 14, -14, 21.14, 0, qzRoofDark, false, true);
      addBox(qizhi, 22, 0.14, 14, 15, 21.14, 0, qzRoofDark, false, true);
      addBox(qizhi, 7.5, 2.2, 6.0, -18, 22.15, -1.5, qzBoxWall, true, true);
    }
    modified.push('启智楼（撤销旋转、position.z 挪位与 scale.x 压缩，保留原 rotation.y = 0；依 10_启智楼.jpg 保留浅暖米黄砖色调与深灰褐基座；补屋面深灰防水分区与楼梯间）');
    notes.push('启智楼：01/h05 从毛主席像向西看中间为窄山墙、进深沿视线东西延伸，与 2023 校图一致；已撤销旋转与挪位压缩以避免压住博学路及与化学南楼相交。正立面具体朝向存疑待核。');
  }

  // =========================================================================
  // 5. 文渊楼 - 13_文渊楼.jpg, 01/h01, 01/h02, 01/h09, 02/h32
  // 纠错：
  // - 航拍与地面实景均确认外墙为暖米黄/浅米白瓷砖（非砖红），封闭回字合院；
  // - 13_文渊楼.jpg 证实南立面正中雨棚并非大红平顶板，而是三跨浅米黄弧形雨棚，
  //   柱间镶暗红褐色石材贴面，中跨上方挂“文渊楼”小牌。
  // =========================================================================
  var wenyuan = envGroup.getObjectByName('文渊楼');
  if (wenyuan) {
    recolorWestBlock(wenyuan, [
      [0xa85b44, 0xded4bf], // wall
      [0x934e3a, 0xcfc4ac], // wallAlt
      [0x864533, 0xbfb49b], // wallBand
      [0x4e5359, 0x8e8d84], // roof
      [0xd1c5b0, 0xc8c0b0]  // cap
    ]);
    if (typeof addBox === 'function') {
      var wyCanopy = mkMat(0xdcd1b8, 0.8, 0.04);
      var wyPierRed = mkMat(0x7d3a31, 0.65, 0.06);
      var wyStep = mkMat(0xc4bcae, 0.85, 0.02);
      var wyRoofBox = mkMat(0xcfc4ac, 0.84, 0.02);
      var wyRoofCap = mkMat(0x7c7b74, 0.88, 0.04);
      // 南立面 (+Z, halfD=22) 前阶 + 三跨浅米黄弧形雨棚 + 暗红石材门柱
      addBox(wenyuan, 16.5, 0.36, 4.4, 0, 0.18, 22.8, wyStep, false, true);
      for (var wc = -1; wc <= 1; wc++) {
        addBox(wenyuan, 4.6, 0.56, 3.2, wc * 5.1, 4.05, 22.5, wyCanopy, true, true);
      }
      for (var wp = -7.6; wp <= 7.6; wp += 5.067) {
        addBox(wenyuan, 0.48, 3.7, 0.52, wp, 2.05, 22.15, wyPierRed, true, true);
      }
      var wyPlaque = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.68),
        makePlaqueMat('文渊楼', '#4f3829', '#d2b47c', '#f3e1b4')
      );
      wyPlaque.position.set(0, 5.1, 22.12);
      wenyuan.add(wyPlaque);
      // 屋顶设备间/楼梯间（贴合回字楼顶面 y=19.24）
      addBox(wenyuan, 6.2, 2.1, 4.8, -18, 20.29, -15, wyRoofBox, true, true);
      addBox(wenyuan, 6.5, 0.18, 5.1, -18, 21.43, -15, wyRoofCap, false, true);
      addBox(wenyuan, 6.2, 2.1, 4.8, 18, 20.29, -15, wyRoofBox, true, true);
      addBox(wenyuan, 6.5, 0.18, 5.1, 18, 21.43, -15, wyRoofCap, false, true);
    }
    modified.push('文渊楼（改色为浅暖米黄砖面；依 13_文渊楼.jpg 将南立面红色平板改为三跨浅米黄雨棚、暗红石材门柱与“文渊楼”铭牌；补屋顶楼梯间）');
  }

  // =========================================================================
  // 6. 平原楼 / 马克思主义学院 - 01/h02, 01/h01, 02/h32, 02/h33
  // 航拍现状为亮橘红坡屋顶 + 浅米黄外墙（原模型为青砖灰瓦，报告注明差异）。
  // =========================================================================
  var pingyuan = envGroup.getObjectByName('平原楼');
  if (pingyuan) {
    pingyuan.traverse(function (obj) {
      if (!obj.isMesh || !obj.material) return;
      if (obj.material.emissiveIntensity && obj.material.emissiveIntensity > 0.05 && obj.material.map) return;
      if (obj.material.color && hexDist(obj.material.color, 0x3b4248) < 0.08) {
        cloneMat(obj, 0xc85532, { roughness: 0.72, metalness: 0.06 });
      } else if (obj.material.map && obj.material.color && hexDist(obj.material.color, 0xffffff) < 0.05) {
        var nm = obj.material.clone();
        nm.map = null;
        nm.color.setHex(0xdfd0b2);
        nm.roughness = 0.85;
        nm.needsUpdate = true;
        obj.material = nm;
      }
    });
    modified.push('平原楼（屋顶改为航拍现状橘红瓦顶；墙体改为浅米黄）');
  }

  // =========================================================================
  // 7. 物理南楼 - 01/h12, 01/h06, 01/h14
  // 重大纠错：严禁仅用 scale.y = 1.18 拉伸冒充 5 层！
  // - 航拍 01/h06 与 01/h12 可辨主楼与东端楼梯塔体约 5 层窗带（本批无地面实景，层高与首层入口细部待核）；
  // - 优先调用 westBlock 按实际 5 层重新生成楼板、壁柱与 5 排真实窗列；
  //   若 westBlock 不可用则保留原 4 层不作 Y 向拉伸。
  // =========================================================================
  var physSouthOld = envGroup.getObjectByName('物理南楼');
  if (physSouthOld) {
    var physSouth = rebuildWithWestBlock(physSouthOld, '物理南楼', -94, -26, 78, 17, 5, 'lab') || physSouthOld;
    var physRebuilt = physSouth !== physSouthOld;
    recolorWestBlock(physSouth, [
      [0xa45845, 0xd9dde0], // wall
      [0x924c3b, 0xc5cbd0], // wallAlt
      [0x8a4636, 0xb8c0c6], // wallBand
      [0x585e66, 0xb2b8bc]  // roof
    ]);
    if (typeof addBox === 'function') {
      // 东端突出白色楼梯/设备塔体（5 层 lab: plinthH=0.85 + 5*3.65 + 0.42 = 19.52m；fallback 4 层: 15.87m）
      var psRoofY = physRebuilt ? 19.52 : 15.87;
      var psTowerWall = mkMat(0xe2e6e8, 0.82, 0.03);
      var psTowerRoof = mkMat(0x9ca3a8, 0.85, 0.06);
      var psTowerWin = mkMat(0x364d5c, 0.25, 0.3);
      addBox(physSouth, 9.6, 4.0, 13.5, 32.5, psRoofY + 2.0, 0, psTowerWall, true, true);
      addBox(physSouth, 10.0, 0.26, 13.9, 32.5, psRoofY + 4.13, 0, psTowerRoof, false, true);
      addBox(physSouth, 0.14, 0.9, 3.2, 37.34, psRoofY + 1.4, 0, psTowerWin, false, true);
      addBox(physSouth, 0.14, 0.9, 3.2, 37.34, psRoofY + 2.8, 0, psTowerWin, false, true);
    }
    modified.push(physRebuilt
      ? '物理南楼（移除 scale.y 拉伸，按 westBlock 实际重建 5 层楼板与窗排；改浅灰白现代立面与东端塔体）'
      : '物理南楼（移除 scale.y 拉伸，保留原 4 层；改浅灰白现代立面与东端塔体；实际层数待核）');
  }

  // =========================================================================
  // 8. 化学南楼 - 01/h13, 01/h04, 01/h05
  // 东端突出灰白楼梯塔体及底部橘红色入口底裙雨棚。
  // =========================================================================
  var chemSouth = envGroup.getObjectByName('化学南楼');
  if (chemSouth && typeof addBox === 'function') {
    var csTower = mkMat(0xe5e7e6, 0.82, 0.03);
    var csRoof = mkMat(0x767c80, 0.86, 0.05);
    var csOrange = mkMat(0xc85d38, 0.65, 0.08);
    var csWin = mkMat(0x344c59, 0.24, 0.28);
    addBox(chemSouth, 8.8, 24.2, 10.4, 21.5, 12.1, 5.2, csTower, true, true);
    addBox(chemSouth, 9.2, 0.32, 10.8, 21.5, 24.36, 5.2, csRoof, false, true);
    addBox(chemSouth, 10.2, 0.55, 4.2, 21.5, 4.15, 10.8, csOrange, true, true);
    addBox(chemSouth, 9.4, 3.6, 0.6, 21.5, 1.8, 10.5, csOrange, true, true);
    for (var cy = 6.5; cy <= 21.5; cy += 3.8) {
      addBox(chemSouth, 1.6, 2.2, 0.14, 21.5, cy, 10.44, csWin, false, true);
    }
    modified.push('化学南楼（东端增补突出灰白楼梯塔体与橘红色入口底裙雨棚）');
  }

  // =========================================================================
  // 9. 学报编辑部 - 11_学报编辑部.jpg, 01/h04, 01/h05
  // 地面实景 11_学报编辑部.jpg 证实为浅暖米黄砖墙配灰石壁柱、平顶门廊与深褐双门，
  // 门侧挂绿底竖排“河南师范大学 学报编辑部”牌匾。
  // =========================================================================
  var journal = envGroup.getObjectByName('学报编辑部');
  if (journal) {
    recolorWestBlock(journal, [
      [0xb48361, 0xdcd4be],
      [0x9f7152, 0xcbc2ab],
      [0x8e6346, 0xbab19b],
      [0x606569, 0x9fa3a6]
    ]);
    modified.push('学报编辑部（依 11_学报编辑部.jpg 由棕褐修正为浅暖米黄，屋面浅灰；总层数与背面细节待核）');
  }

  // =========================================================================
  // 10. 田家炳教育书院 - 12_田家炳教育书院.jpg, 01/h03, 02/h31, 02/h32
  // 重大纠错：
  // - 严禁仅用 scale.y = 1.18 拉伸冒充加层！
  // - 12_田家炳教育书院.jpg（高分近景）清晰显示银灰雨棚上方至少 5 排窗带 + 下部 2 层，
  //   与 02/h31 东翼可数出的 7 层窗带一致；优先调用 westBlock 按实际 7 层重建楼板与窗排；
  // - 12_田家炳教育书院.jpg 证实雨棚本体为【银灰色弧面金属雨棚】与浅灰石方柱，
  //   红色只是雨棚顶部的立体标语字，雨棚下方为深枣红底金字“田家炳教育书院”牌匾！
  // =========================================================================
  var tjbOld = envGroup.getObjectByName('田家炳教育书院');
  if (tjbOld) {
    var tjb = rebuildWithWestBlock(tjbOld, '田家炳教育书院', -94, -173, 64, 20, 7, 'school') || tjbOld;
    var tjbRebuilt = tjb !== tjbOld;
    if (tjbRebuilt) {
      recolorWestBlock(tjb, [
        [0xb16347, 0xe4cfca], // 淡粉米灰瓷砖
        [0x9c553d, 0xd8c1bc],
        [0x8e4b35, 0xcab2ac],
        [0x53575c, 0x707478]
      ]);
    } else {
      tjb.traverse(function (obj) {
        if (!obj.isInstancedMesh || !obj.material) return;
        if (obj.material.color && (hexDist(obj.material.color, 0xddd5c4) < 0.08 || hexDist(obj.material.color, 0xeee3ce) < 0.08)) {
          cloneMat(obj, 0xe4cfca);
        }
      });
    }
    if (typeof addBox === 'function') {
      var tjbRoofY = tjbRebuilt ? 27.22 : 20.0; // school 7 层: 0.9 + 7*3.7 + 0.42 = 27.22
      var tjbCanopySilver = mkMat(0x9ea8ae, 0.38, 0.45);
      var tjbStoneCol = mkMat(0xcac5bc, 0.8, 0.04);
      var tjbMottoRed = mkMat(0xc63228, 0.5, 0.12);
      var tjbWall = mkMat(0xe4cfca, 0.84, 0.02);
      var tjbRoof = mkMat(0x707478, 0.88, 0.04);
      // 南立面 (+Z, halfD=10)：银灰金属弧形雨棚 + 浅灰石柱 + 顶部红色立体标语带 + 深红金字匾额
      addBox(tjb, 18.0, 0.95, 3.8, 0, 6.2, 11.7, tjbCanopySilver, true, true);
      addBox(tjb, 15.6, 0.62, 0.28, 0, 6.95, 13.15, tjbMottoRed, false, true);
      for (var tc = -7.2; tc <= 7.2; tc += 4.8) {
        addBox(tjb, 0.68, 5.75, 0.68, tc, 2.88, 12.6, tjbStoneCol, true, true);
      }
      var tjbPlaque = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.35),
        makePlaqueMat('田家炳教育书院', '#6b2622', '#d7b46a', '#f5d98a')
      );
      tjbPlaque.position.set(0, 4.95, 12.98);
      tjb.add(tjbPlaque);
      // 屋顶设备间
      addBox(tjb, 8.6, 2.2, 6.4, -18, tjbRoofY + 1.1, -1.5, tjbWall, true, true);
      addBox(tjb, 9.0, 0.22, 6.8, -18, tjbRoofY + 2.31, -1.5, tjbRoof, false, true);
      addBox(tjb, 7.8, 1.9, 5.8, 19, tjbRoofY + 0.95, 1.0, tjbWall, true, true);
      addBox(tjb, 8.2, 0.22, 6.2, 19, tjbRoofY + 2.01, 1.0, tjbRoof, false, true);
    }
    modified.push(tjbRebuilt
      ? '田家炳教育书院（移除 scale.y 拉伸，按 westBlock 实际重建 7 层楼板与窗排；改淡粉米灰并依 12_田家炳教育书院.jpg 修正为银灰雨棚+红字标语+深红金字匾额）'
      : '田家炳教育书院（移除 scale.y 拉伸，保留原 5 层待核；改淡粉米灰并修正入口雨棚与匾额样式）');
  }

  // =========================================================================
  // 11. 校医院与西翼 - 01/h14, 01/h12, 01/h06
  // 本批无地面实景，仅修正为航拍可见浅灰白平顶色调，细部待核。
  // =========================================================================
  ['校医院', '校医院西翼'].forEach(function (nm) {
    var g = envGroup.getObjectByName(nm);
    if (g) {
      recolorWestBlock(g, [
        [0xb48361, 0xd9dcde],
        [0x9f7152, 0xc7cbce],
        [0x8e6346, 0xb5b9bc],
        [0x606569, 0xa8aeb2]
      ]);
      modified.push(nm + '（墙体改为浅灰白，屋面浅灰；细部与层数待核）');
    }
  });

  // =========================================================================
  // 12. 印务中心 - 28_印务中心.jpg, 01/h17, 01/h01, 02/h34
  // 地面实景 28_印务中心.jpg 清晰确认：2 层浅米灰白砖墙、顶冠大红底白字“印务中心”
  // 横向招牌、4 级台阶、点支玻璃小雨棚、左右暗红斜遮阳篷及门左红色竖牌。
  // =========================================================================
  var printing = envGroup.getObjectByName('印务中心');
  if (printing && typeof addBox === 'function') {
    printing.children.forEach(function (ch) { ch.visible = false; });
    var prWall = mkMat(0xdedcd3, 0.86, 0.02);
    var prBase = mkMat(0x6d7276, 0.85, 0.04);
    var prRoof = mkMat(0x88939c, 0.80, 0.08);
    var prRed  = mkMat(0xb6272e, 0.52, 0.12);
    var prAwning = mkMat(0x861e26, 0.72, 0.04);
    var prGlass = mkMat(0x4b7488, 0.18, 0.35);
    var prSteel = mkMat(0xcfd4d8, 0.35, 0.75);
    var prStep  = mkMat(0xc4c0b8, 0.86, 0.02);
    var prW = 28, prD = 14, prH = 7.8; // 2 层真实高度

    addBox(printing, prW, prH, prD, 0, prH * 0.5, 0, prWall, true, true);
    addBox(printing, prW + 0.3, 0.55, prD + 0.3, 0, 0.275, 0, prBase, false, true);
    addBox(printing, prW + 0.4, 0.3, prD + 0.4, 0, prH + 0.15, 0, prRoof, false, true);

    // 顶冠大红底白字“印务中心”横幅招牌（含白弧装饰与右侧业务红签）
    addBox(printing, 15.6, 2.15, 0.28, 0, prH + 1.05, prD * 0.5 + 0.08, prRed, true, true);
    if (typeof makeCanvas === 'function') {
      var prPair = makeCanvas(1024, 144);
      var prC = prPair[0], prG = prPair[1];
      prG.fillStyle = '#c2262e';
      prG.fillRect(0, 0, 1024, 144);
      // 右侧弧形浅灰白衬底
      prG.fillStyle = '#ebeef0';
      prG.beginPath();
      prG.moveTo(760, 0); prG.lineTo(1024, 0); prG.lineTo(1024, 144); prG.lineTo(690, 144);
      prG.quadraticCurveTo(750, 72, 760, 0);
      prG.fill();
      // 左侧校徽简圆与大白字“印务中心”
      prG.strokeStyle = '#fff'; prG.lineWidth = 5;
      prG.beginPath(); prG.arc(118, 72, 34, 0, Math.PI * 2); prG.stroke();
      prG.fillStyle = '#fff';
      prG.font = 'bold 80px "PingFang SC","Microsoft YaHei",sans-serif';
      prG.textAlign = 'center'; prG.textBaseline = 'middle';
      prG.fillText('印 务 中 心', 435, 76);
      // 右侧 6 个服务小标签
      prG.fillStyle = '#c2262e';
      var tags = ['打印复印', '装订排版', '条幅喷绘', 'PPT制作', '课程录制', '视频剪辑'];
      prG.font = 'bold 18px "PingFang SC","Microsoft YaHei",sans-serif';
      for (var ti = 0; ti < 6; ti++) {
        var tx = 795 + (ti % 2) * 112, ty = 22 + Math.floor(ti / 2) * 38;
        prG.fillRect(tx, ty, 98, 28);
        prG.fillStyle = '#fff';
        prG.fillText(tags[ti], tx + 49, ty + 15);
        prG.fillStyle = '#c2262e';
      }
      var prTex = new THREE.CanvasTexture(prC);
      if (THREE.sRGBEncoding !== undefined) prTex.encoding = THREE.sRGBEncoding;
      var prSignMat = new THREE.MeshStandardMaterial({ map: prTex, roughness: 0.45, metalness: 0.08 });
      var prSign = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 2.04), prSignMat);
      prSign.position.set(0, prH + 1.05, prD * 0.5 + 0.24);
      printing.add(prSign);

      // 门左侧红色竖版小招牌
      var vpPair = makeCanvas(180, 260);
      var vpC = vpPair[0], vpG = vpPair[1];
      vpG.fillStyle = '#b6272e'; vpG.fillRect(0, 0, 180, 260);
      vpG.strokeStyle = '#fff'; vpG.lineWidth = 6; vpG.strokeRect(8, 8, 164, 244);
      vpG.fillStyle = '#fff'; vpG.font = 'bold 46px "PingFang SC","Microsoft YaHei",sans-serif';
      vpG.textAlign = 'center'; vpG.textBaseline = 'middle';
      vpG.fillText('印务', 90, 96); vpG.fillText('中心', 90, 158);
      var vpTex = new THREE.CanvasTexture(vpC);
      if (THREE.sRGBEncoding !== undefined) vpTex.encoding = THREE.sRGBEncoding;
      var vpMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.95), new THREE.MeshStandardMaterial({ map: vpTex, roughness: 0.5 }));
      vpMesh.position.set(-3.45, 2.0, prD * 0.5 + 0.08);
      printing.add(vpMesh);
    }

    // 4 级入口台阶 + 不锈钢双开玻璃门 + 点支玻璃拉杆小雨棚
    for (var ps = 0; ps < 4; ps++) {
      var psh = (4 - ps) * 0.14;
      addBox(printing, 8.8, psh, 0.42, 0, psh * 0.5, prD * 0.5 + 0.35 + ps * 0.42, prStep, false, true);
    }
    addBox(printing, 3.6, 2.65, 0.12, 0, 1.88, prD * 0.5 + 0.05, prGlass, false, true);
    addBox(printing, 3.8, 0.12, 0.16, 0, 3.22, prD * 0.5 + 0.06, prSteel, false, true);
    var pCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x8cc2b8, transparent: true, opacity: 0.62, roughness: 0.15, metalness: 0.2 })
    );
    pCanopy.position.set(0, 3.55, prD * 0.5 + 0.72);
    printing.add(pCanopy);
    for (var prx = -2.2; prx <= 2.21; prx += 2.2) {
      addBox(printing, 0.05, 0.05, 1.35, prx, 3.92, prD * 0.5 + 0.58, prSteel, false, false);
    }

    // 左右暗红倾斜遮阳篷 + 1F/2F 窗阵
    for (var side of [-1, 1]) {
      var awn = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.25), prAwning);
      awn.position.set(side * 6.8, 3.18, prD * 0.5 + 0.56);
      awn.rotation.x = 0.28;
      awn.castShadow = true;
      printing.add(awn);
      addBox(printing, 2.8, 1.65, 0.08, side * 6.8, 2.05, prD * 0.5 + 0.04, prGlass, false, true);
      addBox(printing, 2.8, 1.65, 0.08, side * 6.8, 5.75, prD * 0.5 + 0.04, prGlass, false, true);
      // 背面窗排
      addBox(printing, 2.8, 1.65, 0.08, side * 6.8, 5.75, -prD * 0.5 - 0.04, prGlass, false, true);
    }
    addBox(printing, 3.2, 1.65, 0.08, 0, 5.75, prD * 0.5 + 0.04, prGlass, false, true);

    modified.push('印务中心（依 28_印务中心.jpg 重建为真实 2 层浅米灰白砖墙、大红顶冠招牌、暗红遮阳篷、玻璃小雨棚与 4 级台阶）');
  }

  // =========================================================================
  // 13. 新五五四教室楼 - 14_新五五四教室楼.jpg, 01/h07, 01/h01, 01/h09
  // 纠错：14_新五五四教室楼.jpg 清晰显示白砖外墙上确有鲜明的天蓝色/湖蓝色水平条带
  // 与蓝色水平雨棚，先前将 sky 降饱和为银灰蓝属于过度校正；改为柔和但清晰的蓝色。
  // =========================================================================
  var b554 = envGroup.getObjectByName('新五五四教室楼');
  if (b554) {
    b554.traverse(function (obj) {
      if (!obj.isInstancedMesh || !obj.material || !obj.material.color) return;
      if (hexDist(obj.material.color, 0x489ed7) < 0.12) {
        cloneMat(obj, 0x4f8fc4, { roughness: 0.48, metalness: 0.12 });
      }
    });
    if (typeof addBox === 'function') {
      var r554Wall = mkMat(0xe5e8ea, 0.84, 0.02);
      var r554Dark = mkMat(0x525d66, 0.65, 0.25);
      addBox(b554, 48, 0.65, 1.0, 0, 20.32, -12.0, r554Wall, false, true);
      addBox(b554, 48, 0.65, 1.0, 0, 20.32, 12.0, r554Wall, false, true);
      addBox(b554, 34, 0.36, 9.0, 0, 20.18, 0, r554Dark, false, true);
    }
    modified.push('新五五四教室楼（依 14_新五五四教室楼.jpg 恢复清晰蓝色水平腰带，克隆材质不污染共享 sky；补屋顶女儿墙与天窗带）');
  }

  // =========================================================================
  // 14. 音乐厅 / 帕瓦罗蒂音乐厅 - 09_音乐艺术中心.jpg, 01/h10, 01/h09, 01/h01
  // 09_音乐艺术中心.jpg 确认外立面为偏冷的浅灰白/青白色，入口处有显著的蓝色反光玻璃体块门厅；
  // 两侧低矮附翼改用冷浅灰白色调，与实景统一。
  // =========================================================================
  var hall = envGroup.getObjectByName('帕瓦罗蒂音乐厅 · 音乐艺术中心');
  if (hall && typeof addBox === 'function') {
    var hallRoofDark = mkMat(0x3a4856, 0.48, 0.32);
    var hallRib = mkMat(0xd5dad8, 0.62, 0.22);
    var hallWing = mkMat(0xdde4e8, 0.84, 0.02);
    var hallWingRoof = mkMat(0x9ca2a4, 0.85, 0.05);
    var archGeo = new THREE.CylinderGeometry(11.5, 11.5, 28, 24, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);
    var archMesh = new THREE.Mesh(archGeo, hallRoofDark);
    archMesh.scale.set(1.0, 0.28, 1.0);
    archMesh.position.set(0, 17.8, -3.5);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    hall.add(archMesh);
    addBox(hall, 0.55, 0.42, 28.4, 0, 21.05, -3.5, hallRib, false, true);
    for (var rz = -15.5; rz <= 8.5; rz += 6.0) {
      addBox(hall, 23.4, 0.36, 0.36, 0, 17.98, rz, hallRib, false, true);
    }
    for (var hs of [-1, 1]) {
      addBox(hall, 6.2, 9.6, 26.0, hs * 18.8, 4.8, -5.0, hallWing, true, true);
      addBox(hall, 6.5, 0.24, 26.3, hs * 18.8, 9.72, -5.0, hallWingRoof, false, true);
    }

    // 依 09_音乐艺术中心.jpg 补建标志性深蓝反光玻璃立方体门厅（南主入口 z=+18..+23）
    var hBlueGlass = new THREE.MeshStandardMaterial({
      color: 0x165e9c, roughness: 0.14, metalness: 0.58,
      emissive: 0x0b2c4a, emissiveIntensity: 0.18
    });
    var hDarkDoor = mkMat(0x1f2830, 0.35, 0.5);
    var hStep = mkMat(0xb6bcc2, 0.85, 0.04);
    var hLobbyZ = 20.6;
    addBox(hall, 11.4, 8.2, 5.2, 0, 4.6, hLobbyZ, hBlueGlass, true, true);
    // 门厅银灰玻璃幕墙竖梃与压边
    addBox(hall, 11.6, 0.18, 5.4, 0, 8.75, hLobbyZ, hallRib, false, true);
    for (var mx = -5.7; mx <= 5.71; mx += 2.85) {
      addBox(hall, 0.09, 8.2, 0.1, mx, 4.6, hLobbyZ + 2.62, hallRib, false, false);
    }
    // 内凹深灰玻璃双开大门 + 5 级宽石阶
    addBox(hall, 4.6, 3.8, 0.16, 0, 2.4, hLobbyZ + 2.62, hDarkDoor, false, true);
    for (var hst = 0; hst < 5; hst++) {
      var hsh = (5 - hst) * 0.14;
      addBox(hall, 10.6 - hst * 0.2, hsh, 0.42, 0, hsh * 0.5, hLobbyZ + 2.82 + hst * 0.42, hStep, false, true);
    }
    // 门厅金字横额 & 左侧墙竖排金字“逸夫音乐”
    if (typeof makeCanvas === 'function') {
      var hmPair = makeCanvas(640, 120);
      var hmC = hmPair[0], hmG = hmPair[1];
      hmG.clearRect(0, 0, 640, 120);
      hmG.fillStyle = '#e8c468';
      hmG.font = 'bold 48px "STKaiti","KaiTi","PingFang SC",serif';
      hmG.textAlign = 'center'; hmG.textBaseline = 'middle';
      hmG.fillText('帕瓦罗蒂音乐艺术中心', 320, 62);
      var hmTex = new THREE.CanvasTexture(hmC);
      if (THREE.sRGBEncoding !== undefined) hmTex.encoding = THREE.sRGBEncoding;
      var hmMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(8.8, 1.65),
        new THREE.MeshStandardMaterial({ map: hmTex, transparent: true, roughness: 0.4, metalness: 0.45 })
      );
      hmMesh.position.set(0, 6.25, hLobbyZ + 2.68);
      hall.add(hmMesh);

      var yvPair = makeCanvas(160, 520);
      var yvC = yvPair[0], yvG = yvPair[1];
      yvG.clearRect(0, 0, 160, 520);
      yvG.fillStyle = '#e4be64';
      yvG.font = 'bold 92px "STKaiti","KaiTi",serif';
      yvG.textAlign = 'center'; yvG.textBaseline = 'middle';
      ['逸', '夫', '音', '乐'].forEach(function (ch, idx) { yvG.fillText(ch, 80, 78 + idx * 120); });
      var yvTex = new THREE.CanvasTexture(yvC);
      if (THREE.sRGBEncoding !== undefined) yvTex.encoding = THREE.sRGBEncoding;
      var yvMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 7.8),
        new THREE.MeshStandardMaterial({ map: yvTex, transparent: true, roughness: 0.4, metalness: 0.45 })
      );
      yvMesh.position.set(-10.5, 11.8, 18.18);
      hall.add(yvMesh);
    }

    modified.push('帕瓦罗蒂音乐厅 · 音乐艺术中心（屋顶深蓝灰弧顶 + 依 09_音乐艺术中心.jpg 补建深蓝反光玻璃立方门厅、5 级石阶与金字“帕瓦罗蒂音乐艺术中心 / 逸夫音乐”）');
  }

  // =========================================================================
  // 15. 沿河办公服务楼：国际合作与交流处、学术交流中心及附翼
  //     (01/h18, 01/h19, 02/h35, 02/h36)
  // =========================================================================
  ['国际合作与交流处', '国际合作与交流处东翼'].forEach(function (nm) {
    var g = envGroup.getObjectByName(nm);
    if (g) {
      recolorWestBlock(g, [
        [0xb48361, 0xdcd7ca],
        [0x9f7152, 0xcac4b6],
        [0x8e6346, 0xb8b2a4],
        [0x606569, 0x9aa2a8]
      ]);
      modified.push(nm + '（墙体改为浅米灰白，屋面浅灰；地面近景待核）');
    }
  });

  ['学术交流中心', '学术交流中心北翼'].forEach(function (nm) {
    var g = envGroup.getObjectByName(nm);
    if (g) {
      recolorWestBlock(g, [
        [0xb16347, 0xdec89c],
        [0x9c553d, 0xceb687],
        [0x8e4b35, 0xbda475],
        [0xb48361, 0xdec89c],
        [0x9f7152, 0xceb687],
        [0x8e6346, 0xbda475],
        [0x53575c, 0x8a9298]
      ]);
      if (nm === '学术交流中心' && typeof addBox === 'function') {
        var acBlue = mkMat(0x2899d6, 0.36, 0.14);
        var acTrim = mkMat(0xe6decb, 0.82, 0.02);
        addBox(g, 19.5, 0.28, 22.0, -11.5, 19.96, -1.0, acBlue, false, true);
        addBox(g, 19.5, 0.28, 22.0, 11.5, 19.96, -1.0, acBlue, false, true);
        addBox(g, 20.1, 0.34, 0.45, -11.5, 20.02, 10.1, acTrim, false, true);
        addBox(g, 20.1, 0.34, 0.45, 11.5, 20.02, 10.1, acTrim, false, true);
        addBox(g, 20.1, 0.34, 0.45, -11.5, 20.02, -12.1, acTrim, false, true);
        addBox(g, 20.1, 0.34, 0.45, 11.5, 20.02, -12.1, acTrim, false, true);
      }
      modified.push(nm + (nm === '学术交流中心'
        ? '（墙体改为暖米黄；屋顶增补两大块亮蓝色矩形顶板）'
        : '（墙体改为暖米黄）'));
    }
  });

  return { modified: modified, notes: notes };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = westAudit_south;
}
