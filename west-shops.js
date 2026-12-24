/* global module */
/**
 * 河南师范大学本部西区 - 阳光生活商业街 (参考 h02_印象师大文创中心.jpg & h25_商业街.jpg)
 *
 * 规范:
 * - Three.js r128 兼容
 * - 整体东西宽 10m (局部 X: -5 ~ +5)，沿南北 Z 轴长 length 米 (局部 Z: -length/2 ~ +length/2)
 * - 底面 y = 0，店面朝西 (-X)，2 层约 8m 高
 * - 大量重复构件使用 InstancedMesh 合批
 * - 中文店铺招牌使用单张 Canvas 图集 (CanvasTexture)
 * - 所有几何体严格不超过 10m × length 占地
 * - 返回已加入 parent 的命名 Group
 */
function westShops(THREE, parent, x, z, length) {
  var W = 10.0;
  var halfW = W * 0.5;
  var totalL = Math.max(8, Number(length) || 60);
  var halfL = totalL * 0.5;
  var cx = Number.isFinite(Number(x)) ? Number(x) : 0;
  var cz = Number.isFinite(Number(z)) ? Number(z) : 0;

  var group = new THREE.Group();
  group.name = 'west-shops-sunshine-street';
  group.position.set(cx, 0, cz);

  // ---------- 1. 核心尺寸常数 (严格保证所有顶点在 X∈[-5,5], Z∈[-halfL,halfL]) ----------
  var plinthH = 0.14;
  var floor1H = 3.95;        // 一层顶 (二层地坪底)
  var beltH = 0.24;          // 层间腰线
  var floor2Top = 7.25;      // 二层顶檐口底
  var wallBackX = 4.72;      // 东侧背墙外表面
  var wallFrontX = -3.70;    // 西侧主墙外表面
  var bodyDepth = wallBackX - wallFrontX; // 8.42m
  var bodyCenterX = (wallFrontX + wallBackX) * 0.5; // +0.51m
  var bodyL = totalL - 0.16; // 两端留 0.08m 余量

  var bayCount = Math.max(2, Math.round(totalL / 5.0));
  var bayW = bodyL / bayCount;
  // 文创门头仅在靠致远楼的南段出现一次，其余店铺为示意业态。
  function shopAt(i){return i===bayCount-2 ? 0 : 1+i%(SHOPS.length-1);}

  // ---------- 2. 辅助工具 ----------
  var dummy = new THREE.Object3D();
  var tmpColor = new THREE.Color();

  function makeInstanced(name, geo, mat, matrices, colors, castShadow, receiveShadow) {
    if (!matrices || matrices.length === 0) return null;
    var mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    mesh.name = name;
    mesh.castShadow = !!castShadow;
    mesh.receiveShadow = !!receiveShadow;
    for (var i = 0; i < matrices.length; i++) {
      var m = matrices[i];
      dummy.position.set(m.px, m.py, m.pz);
      dummy.rotation.set(m.rx || 0, m.ry || 0, m.rz || 0);
      dummy.scale.set(m.sx !== undefined ? m.sx : 1, m.sy !== undefined ? m.sy : 1, m.sz !== undefined ? m.sz : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (colors && colors[i] !== undefined) {
        tmpColor.setHex(colors[i]);
        mesh.setColorAt(i, tmpColor);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    return mesh;
  }

  function configureTexture(tex, isColor) {
    if (isColor && typeof THREE.sRGBEncoding !== 'undefined') {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  // ---------- 3. 程序化 Canvas 纹理 ----------
  // 3.1 屋面深蓝灰压型金属瓦纹理 (参考航拍 h02 / h25 的折坡深蓝屋顶)
  function createRoofTexture() {
    var c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#2d455e';
    ctx.fillRect(0, 0, 512, 512);
    // 竖向直立锁边条纹
    for (var i = 0; i < 512; i += 16) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(i, 0, 2, 512);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(i + 13, 0, 3, 512);
    }
    // 横向搭接微纹
    for (var y = 0; y < 512; y += 64) {
      ctx.fillStyle = 'rgba(10,18,28,0.16)';
      ctx.fillRect(0, y, 512, 2);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    return configureTexture(tex, true);
  }

  // 3.2 浅米色外墙灰泥微肌理
  function createStuccoTexture() {
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ebe3d5';
    ctx.fillRect(0, 0, 256, 256);
    var seed = 1337;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (var i = 0; i < 1800; i++) {
      var rx = rand() * 256;
      var ry = rand() * 256;
      var a = 0.02 + rand() * 0.04;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,245,' + a + ')' : 'rgba(120,108,92,' + a + ')';
      ctx.fillRect(rx, ry, 2 + rand() * 3, 2 + rand() * 3);
    }
    // 淡淡的水平分格缝
    ctx.strokeStyle = 'rgba(140,128,112,0.12)';
    ctx.lineWidth = 1;
    for (var gy = 32; gy < 256; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(256, gy);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(2, Math.round(totalL / 8)), 2);
    return configureTexture(tex, true);
  }

  // 3.3 门前浅灰铺装地砖
  function createApronTexture() {
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#d1cdc5';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(90,88,82,0.28)';
    ctx.lineWidth = 2;
    for (var i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, Math.max(4, Math.round(totalL / 3)));
    return configureTexture(tex, true);
  }

  // 3.4 店铺中文招牌图集 (单张 2048×1024, 4×4 共 16 块高清中文门头)
  var SHOPS = [
    { name: '印象师大文创中心', sub: 'HTU CULTURAL & CREATIVE', bg: '#1e3a5f', fg: '#ffffff', acc: '#f0b84c', awning: 0x22466e },
    { name: '阳光生活超市', sub: 'SUNSHINE MART', bg: '#c8342d', fg: '#fffdf7', acc: '#ffe07a', awning: 0xc2312a },
    { name: '茶饮冰品', sub: 'FRESH TEA & ICE CREAM', bg: '#d62f42', fg: '#ffffff', acc: '#ffd9de', awning: 0xd12f43 },
    { name: '校园文具', sub: 'STATIONERY & BOOKS', bg: '#1f6e5c', fg: '#ffffff', acc: '#a8ebd4', awning: 0x1e6b58 },
    { name: '咖啡屋', sub: 'CRAFT COFFEE · ROASTERY', bg: '#162d54', fg: '#f4f7fb', acc: '#7bb2ff', awning: 0x18325c },
    { name: '鲜果时光铺', sub: 'DAILY FRESH FRUIT', bg: '#387d2e', fg: '#ffffff', acc: '#d4f288', awning: 0x3b8030 },
    { name: '学子图文打印', sub: 'PRINT · COPY · BINDING', bg: '#35588c', fg: '#ffffff', acc: '#b6d5ff', awning: 0x36598a },
    { name: '师大烘焙坊', sub: 'ARTISAN BAKERY & CAKE', bg: '#6e3e26', fg: '#fff5e6', acc: '#f2b86e', awning: 0x7a462b },
    { name: '青春形象沙龙', sub: 'HAIR DESIGN STUDIO', bg: '#4e2d5c', fg: '#fff8ff', acc: '#d9a6f0', awning: 0x553366 },
    { name: '校园快递驿站', sub: 'EXPRESS & PARCEL HUB', bg: '#d66d1f', fg: '#ffffff', acc: '#ffe0ad', awning: 0xcf681b },
    { name: '兰州牛肉拉面', sub: 'NOODLE HOUSE', bg: '#9e2620', fg: '#fff4d6', acc: '#f2c257', awning: 0x99241f },
    { name: '惠民康健药房', sub: 'PHARMACY · HEALTHCARE', bg: '#1a7a6d', fg: '#ffffff', acc: '#9bf0de', awning: 0x197568 },
    { name: '明亮眼镜工坊', sub: 'OPTICAL CENTER', bg: '#2e4756', fg: '#ffffff', acc: '#8fd3eb', awning: 0x314b5c },
    { name: '数码快修中心', sub: 'PHONE & LAPTOP CARE', bg: '#264f8a', fg: '#ffffff', acc: '#8cc7ff', awning: 0x264e87 },
    { name: '师大书屋阅读', sub: 'CAMPUS BOOKSHOP', bg: '#3b4f3a', fg: '#f8f5e9', acc: '#e3c98a', awning: 0x3e523d },
    { name: '暖心小吃铺', sub: 'SNACKS & BREAKFAST', bg: '#b84227', fg: '#fff8eb', acc: '#ffd178', awning: 0xb03e25 }
  ];

  var ATLAS_COLS = 4;
  var ATLAS_ROWS = 4;

  function createSignAtlasTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    var ctx = canvas.getContext('2d');
    var cellW = canvas.width / ATLAS_COLS;   // 512
    var cellH = canvas.height / ATLAS_ROWS;  // 256

    for (var i = 0; i < SHOPS.length; i++) {
      var shop = SHOPS[i];
      var col = i % ATLAS_COLS;
      var row = Math.floor(i / ATLAS_COLS);
      var ox = col * cellW;
      var oy = row * cellH;

      // 背景
      ctx.fillStyle = shop.bg;
      ctx.fillRect(ox, oy, cellW, cellH);

      // 细腻竖向渐变
      var grad = ctx.createLinearGradient(ox, oy, ox, oy + cellH);
      grad.addColorStop(0, 'rgba(255,255,255,0.14)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(ox, oy, cellW, cellH);

      // 边框装饰线
      ctx.strokeStyle = shop.acc;
      ctx.lineWidth = 6;
      ctx.strokeRect(ox + 12, oy + 12, cellW - 24, cellH - 24);

      // 左侧徽章圆点
      ctx.fillStyle = shop.acc;
      ctx.beginPath();
      ctx.arc(ox + 56, oy + 108, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shop.bg;
      ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shop.name.charAt(0), ox + 56, oy + 110);

      // 主中文店名
      ctx.fillStyle = shop.fg;
      ctx.font = 'bold 62px "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shop.name, ox + cellW * 0.5 + 22, oy + 106, cellW - 135);

      // 底部英文副标
      ctx.fillStyle = shop.acc;
      ctx.font = 'bold 22px Arial, Helvetica, sans-serif';
      ctx.fillText(shop.sub, ox + cellW * 0.5 + 16, oy + 188, cellW - 110);

      // 底边压条
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(ox, oy + cellH - 12, cellW, 12);
    }

    var tex = new THREE.CanvasTexture(canvas);
    if (typeof tex.anisotropy !== 'undefined') tex.anisotropy = 4;
    return configureTexture(tex, true);
  }

  // ---------- 4. 材质 ----------
  var stuccoTex = createStuccoTexture();
  var roofTex = createRoofTexture();
  var apronTex = createApronTexture();
  var signAtlasTex = createSignAtlasTexture();

  var matWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stuccoTex,
    roughness: 0.88,
    metalness: 0.02
  });
  var matTrimWhite = new THREE.MeshStandardMaterial({
    color: 0xf0ede6,
    roughness: 0.72,
    metalness: 0.05
  });
  var matPlinth = new THREE.MeshStandardMaterial({
    color: 0x767470,
    roughness: 0.85,
    metalness: 0.05
  });
  var matApron = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: apronTex,
    roughness: 0.9,
    metalness: 0.02
  });
  var matPilaster = new THREE.MeshStandardMaterial({
    color: 0xdfd7c8,
    roughness: 0.82,
    metalness: 0.04
  });
  var matDarkFrame = new THREE.MeshStandardMaterial({
    color: 0x2d333b,
    roughness: 0.45,
    metalness: 0.55
  });
  var matChrome = new THREE.MeshStandardMaterial({
    color: 0xc8cdd2,
    roughness: 0.25,
    metalness: 0.85
  });
  var matGlassShop = new THREE.MeshStandardMaterial({
    color: 0x7aa4b8,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.62
  });
  var matGlassUpper = new THREE.MeshStandardMaterial({
    color: 0x456078,
    roughness: 0.18,
    metalness: 0.48
  });
  var matInteriorWarm = new THREE.MeshStandardMaterial({
    color: 0xf2dfc0,
    emissive: 0x6e4e28,
    emissiveIntensity: 0.22,
    roughness: 0.95,
    metalness: 0.0
  });
  var matAwning = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.12
  });
  var matSignBox = new THREE.MeshStandardMaterial({
    color: 0x282d34,
    roughness: 0.5,
    metalness: 0.45
  });
  var matSignFace = new THREE.MeshStandardMaterial({
    map: signAtlasTex,
    roughness: 0.38,
    metalness: 0.06,
    emissive: 0xffffff,
    emissiveMap: signAtlasTex,
    emissiveIntensity: 0.12
  });
  var matRoofBlue = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTex,
    roughness: 0.52,
    metalness: 0.35
  });
  var matRoofFlat = new THREE.MeshStandardMaterial({
    color: 0x6e7378,
    roughness: 0.88,
    metalness: 0.08
  });
  var matRoofAccentRed = new THREE.MeshStandardMaterial({
    color: 0xb0483a,
    roughness: 0.72,
    metalness: 0.12
  });
  var matAcUnit = new THREE.MeshStandardMaterial({
    color: 0xd9d8d2,
    roughness: 0.65,
    metalness: 0.25
  });
  var matPipe = new THREE.MeshStandardMaterial({
    color: 0x5c636b,
    roughness: 0.55,
    metalness: 0.4
  });
  var matPlanter = new THREE.MeshStandardMaterial({
    color: 0x8f887d,
    roughness: 0.88,
    metalness: 0.02
  });
  var matFoliage = new THREE.MeshStandardMaterial({
    color: 0x487342,
    roughness: 0.85,
    metalness: 0.0
  });

  // ---------- 5. 基地台座与主体外壳 ----------
  // 5.1 门前及建筑底盘铺装 (严格在 X:[-4.98,+4.98], Z:[-halfL+0.02,+halfL-0.02])
  var apronMesh = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.04, 0.06, totalL - 0.04),
    matApron
  );
  apronMesh.name = 'shops-apron';
  apronMesh.position.set(0, 0.03, 0);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // 5.2 勒脚台基
  var plinthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyDepth + 0.08, plinthH, bodyL + 0.04),
    matPlinth
  );
  plinthMesh.name = 'shops-plinth';
  plinthMesh.position.set(bodyCenterX, plinthH * 0.5, 0);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 5.3 主建筑体块 (一层内退核心 + 二层主墙体)
  var mainBodyH = floor2Top - plinthH;
  var mainBodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyDepth, mainBodyH, bodyL),
    matWall
  );
  mainBodyMesh.name = 'shops-main-body';
  mainBodyMesh.position.set(bodyCenterX, plinthH + mainBodyH * 0.5, 0);
  mainBodyMesh.castShadow = true;
  mainBodyMesh.receiveShadow = true;
  group.add(mainBodyMesh);

  // 5.4 一层/二层腰线与顶檐口 (严格不超 X∈[-5,5])
  var beltCourse = new THREE.Mesh(
    new THREE.BoxGeometry(bodyDepth + 0.28, beltH, bodyL + 0.08),
    matTrimWhite
  );
  beltCourse.name = 'shops-belt-course';
  beltCourse.position.set(bodyCenterX - 0.06, floor1H + beltH * 0.5, 0);
  beltCourse.castShadow = true;
  beltCourse.receiveShadow = true;
  group.add(beltCourse);

  var eaveCornice = new THREE.Mesh(
    new THREE.BoxGeometry(bodyDepth + 0.42, 0.26, bodyL + 0.12),
    matTrimWhite
  );
  eaveCornice.name = 'shops-eave-cornice';
  eaveCornice.position.set(bodyCenterX - 0.08, floor2Top + 0.13, 0);
  eaveCornice.castShadow = true;
  eaveCornice.receiveShadow = true;
  group.add(eaveCornice);

  // ---------- 6. InstancedMesh 收集矩阵 ----------
  var pilasterMats = [];
  var interiorMats = [];
  var glassShopMats = [];
  var glassUpperMats = [];
  var frameMats = [];
  var handleMats = [];
  var awningMats = [];
  var awningColors = [];
  var awningFasciaMats = [];
  var bracketMats = [];
  var signBoxMats = [];
  var acMats = [];
  var acFanMats = [];
  var pipeMats = [];
  var planterMats = [];
  var foliageMats = [];
  var sillMats = [];

  // 6.1 沿 Z 轴每跨店铺生成构件
  var zStart = -bodyL * 0.5;
  var signH = 0.88;
  var signY = 3.46;
  var awningY = 2.94;
  var awningReach = 1.12;
  var awningPitch = 0.21; // ~12 度向下倾斜 (朝西 -X)

  // 前后立柱 (bayCount + 1 根)
  for (var p = 0; p <= bayCount; p++) {
    var pz = zStart + p * bayW;
    if (p === 0) pz += 0.14;
    if (p === bayCount) pz -= 0.14;
    // 西立面主壁柱
    pilasterMats.push({
      px: wallFrontX - 0.08,
      py: plinthH + (floor2Top - plinthH) * 0.5,
      pz: pz,
      sx: 0.28,
      sy: floor2Top - plinthH,
      sz: 0.30
    });
    // 东背立面辅助壁柱
    pilasterMats.push({
      px: wallBackX + 0.04,
      py: plinthH + (floor2Top - plinthH) * 0.5,
      pz: pz,
      sx: 0.16,
      sy: floor2Top - plinthH,
      sz: 0.26
    });
    // 雨水管 (每隔 2 跨在背面加一根，严格 < +4.95)
    if (p % 2 === 0) {
      pipeMats.push({
        px: wallBackX + 0.12,
        py: plinthH + (floor2Top - plinthH) * 0.5,
        pz: pz + (p === bayCount ? -0.18 : 0.18),
        sx: 1,
        sy: floor2Top - plinthH,
        sz: 1
      });
    }
  }

  // 每间店铺细部
  for (var i = 0; i < bayCount; i++) {
    var shopIdx = shopAt(i);
    var shop = SHOPS[shopIdx];
    var bz = zStart + (i + 0.5) * bayW;
    var openW = Math.max(2.2, bayW - 0.52);

    // 1) 一层暖色室内衬底 (玻璃门后景深)
    interiorMats.push({
      px: wallFrontX - 0.01,
      py: plinthH + 1.38,
      pz: bz,
      sx: 0.04,
      sy: 2.68,
      sz: openW - 0.08
    });

    // 2) 一层玻璃门与橱窗
    var paneH = 2.62;
    var paneY = plinthH + paneH * 0.5 + 0.02;
    glassShopMats.push({
      px: wallFrontX - 0.055,
      py: paneY,
      pz: bz,
      sx: 0.03,
      sy: paneH,
      sz: openW - 0.12
    });

    // 3) 玻璃门窗铝框 (上/下/左/右 + 中间门扇竖梃)
    frameMats.push({ px: wallFrontX - 0.075, py: plinthH + 0.06, pz: bz, sx: 0.09, sy: 0.12, sz: openW }); // 下框
    frameMats.push({ px: wallFrontX - 0.075, py: plinthH + paneH + 0.04, pz: bz, sx: 0.09, sy: 0.09, sz: openW }); // 上框
    frameMats.push({ px: wallFrontX - 0.075, py: paneY, pz: bz - openW * 0.5 + 0.04, sx: 0.09, sy: paneH, sz: 0.08 }); // 左
    frameMats.push({ px: wallFrontX - 0.075, py: paneY, pz: bz + openW * 0.5 - 0.04, sx: 0.09, sy: paneH, sz: 0.08 }); // 右
    // 双开玻璃门中框及两侧竖梃
    var doorHalf = Math.min(0.85, openW * 0.22);
    frameMats.push({ px: wallFrontX - 0.08, py: paneY, pz: bz - doorHalf, sx: 0.09, sy: paneH, sz: 0.07 });
    frameMats.push({ px: wallFrontX - 0.08, py: paneY, pz: bz + doorHalf, sx: 0.09, sy: paneH, sz: 0.07 });
    frameMats.push({ px: wallFrontX - 0.08, py: paneY, pz: bz, sx: 0.08, sy: paneH, sz: 0.05 });
    // 门横梁
    frameMats.push({ px: wallFrontX - 0.08, py: plinthH + 2.15, pz: bz, sx: 0.08, sy: 0.06, sz: doorHalf * 2 });
    // 不锈钢双门拉手
    handleMats.push({ px: wallFrontX - 0.145, py: plinthH + 1.08, pz: bz - 0.11, sx: 1, sy: 1, sz: 1 });
    handleMats.push({ px: wallFrontX - 0.145, py: plinthH + 1.08, pz: bz + 0.11, sx: 1, sy: 1, sz: 1 });

    // 4) 门头招牌背箱 (严格在 X: -3.96 ~ -3.70)
    var signW = Math.max(2.0, bayW - 0.42);
    signBoxMats.push({
      px: wallFrontX - 0.13,
      py: signY,
      pz: bz,
      sx: 0.24,
      sy: signH,
      sz: signW
    });

    // 5) 雨棚 (西向挑出，最西端约 X = -4.87, 严格 > -5.00)
    var awningW = Math.max(2.2, bayW - 0.38);
    var awningCenterX = wallFrontX - 0.06 - Math.cos(awningPitch) * awningReach * 0.5;
    var awningCenterY = awningY - Math.sin(awningPitch) * awningReach * 0.5;
    awningMats.push({
      px: awningCenterX,
      py: awningCenterY,
      pz: bz,
      rx: 0,
      ry: 0,
      rz: awningPitch,
      sx: awningReach,
      sy: 0.055,
      sz: awningW
    });
    awningColors.push(shop.awning);

    // 雨棚前缘封边条
    var edgeX = wallFrontX - 0.06 - Math.cos(awningPitch) * awningReach;
    var edgeY = awningY - Math.sin(awningPitch) * awningReach;
    awningFasciaMats.push({
      px: edgeX - 0.015,
      py: edgeY - 0.04,
      pz: bz,
      sx: 0.045,
      sy: 0.11,
      sz: awningW
    });

    // 雨棚斜撑三角托架 (每跨 2 根)
    var brOffsets = [-awningW * 0.36, awningW * 0.36];
    for (var b = 0; b < brOffsets.length; b++) {
      bracketMats.push({
        px: wallFrontX - 0.42,
        py: awningY - 0.24,
        pz: bz + brOffsets[b],
        rx: 0,
        ry: 0,
        rz: 0.44,
        sx: 0.80,
        sy: 0.045,
        sz: 0.045
      });
    }

    // 6) 二层西立面双扇窗户
    var winW = Math.min(2.65, bayW - 1.35);
    var winH = 1.62;
    var winY = 5.66;
    glassUpperMats.push({
      px: wallFrontX - 0.035,
      py: winY,
      pz: bz,
      sx: 0.03,
      sy: winH,
      sz: winW
    });
    // 窗框
    frameMats.push({ px: wallFrontX - 0.055, py: winY + winH * 0.5, pz: bz, sx: 0.07, sy: 0.07, sz: winW + 0.08 });
    frameMats.push({ px: wallFrontX - 0.055, py: winY - winH * 0.5, pz: bz, sx: 0.07, sy: 0.07, sz: winW + 0.08 });
    frameMats.push({ px: wallFrontX - 0.055, py: winY, pz: bz - winW * 0.5, sx: 0.07, sy: winH, sz: 0.07 });
    frameMats.push({ px: wallFrontX - 0.055, py: winY, pz: bz + winW * 0.5, sx: 0.07, sy: winH, sz: 0.07 });
    frameMats.push({ px: wallFrontX - 0.055, py: winY, pz: bz, sx: 0.06, sy: winH, sz: 0.055 });
    frameMats.push({ px: wallFrontX - 0.055, py: winY + 0.28, pz: bz, sx: 0.06, sy: 0.045, sz: winW });
    // 窗台石
    sillMats.push({
      px: wallFrontX - 0.08,
      py: winY - winH * 0.5 - 0.055,
      pz: bz,
      sx: 0.14,
      sy: 0.07,
      sz: winW + 0.22
    });

    // 7) 东背立面二层窗 & 一层高窗 (保证航拍 360° 完整度)
    var rWinW = Math.min(2.1, bayW - 1.8);
    glassUpperMats.push({
      px: wallBackX + 0.025,
      py: 5.72,
      pz: bz,
      sx: 0.03,
      sy: 1.38,
      sz: rWinW
    });
    frameMats.push({ px: wallBackX + 0.04, py: 5.72, pz: bz, sx: 0.05, sy: 1.44, sz: 0.06 });
    sillMats.push({ px: wallBackX + 0.06, py: 4.99, pz: bz, sx: 0.12, sy: 0.06, sz: rWinW + 0.16 });
    if (i % 2 === 1) {
      // 背面一层辅助小窗
      glassUpperMats.push({
        px: wallBackX + 0.025,
        py: 2.35,
        pz: bz,
        sx: 0.03,
        sy: 0.95,
        sz: Math.min(1.5, rWinW * 0.8)
      });
    }

    // 8) 空调外机 (隔间布置，西侧外墙 + 少量东侧)
    if (i % 2 === 0) {
      acMats.push({
        px: wallFrontX - 0.18,
        py: 4.82,
        pz: bz + winW * 0.5 + 0.42,
        sx: 0.30,
        sy: 0.52,
        sz: 0.72
      });
      acFanMats.push({
        px: wallFrontX - 0.335,
        py: 4.82,
        pz: bz + winW * 0.5 + 0.30,
        rx: 0,
        ry: 0,
        rz: Math.PI * 0.5,
        sx: 1,
        sy: 1,
        sz: 1
      });
    } else if (i % 3 === 1) {
      acMats.push({
        px: wallBackX + 0.11,
        py: 4.78,
        pz: bz + rWinW * 0.5 + 0.36,
        sx: 0.20,
        sy: 0.48,
        sz: 0.68
      });
    }

    // 9) 门前花箱 (隔间靠柱摆放，X 中心 -4.28 -> 最西 -4.48, 严格 > -5.00)
    if (i % 2 === 0 && i < bayCount - 1) {
      var boxZ = bz + bayW * 0.5 - 0.32;
      planterMats.push({ px: -4.26, py: 0.27, pz: boxZ, sx: 0.38, sy: 0.42, sz: 0.54 });
      foliageMats.push({ px: -4.26, py: 0.60, pz: boxZ, sx: 0.30, sy: 0.32, sz: 0.44 });
    }
  }

  // 批量创建 InstancedMesh
  makeInstanced('shops-pilasters', new THREE.BoxGeometry(1, 1, 1), matPilaster, pilasterMats, null, true, true);
  makeInstanced('shops-interior-warm', new THREE.BoxGeometry(1, 1, 1), matInteriorWarm, interiorMats, null, false, false);
  makeInstanced('shops-glass-ground', new THREE.BoxGeometry(1, 1, 1), matGlassShop, glassShopMats, null, false, false);
  makeInstanced('shops-glass-upper', new THREE.BoxGeometry(1, 1, 1), matGlassUpper, glassUpperMats, null, false, true);
  makeInstanced('shops-frames', new THREE.BoxGeometry(1, 1, 1), matDarkFrame, frameMats, null, false, false);
  makeInstanced('shops-handles', new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8), matChrome, handleMats, null, false, false);
  makeInstanced('shops-awnings', new THREE.BoxGeometry(1, 1, 1), matAwning, awningMats, awningColors, true, true);
  makeInstanced('shops-awning-fascia', new THREE.BoxGeometry(1, 1, 1), matDarkFrame, awningFasciaMats, null, true, false);
  makeInstanced('shops-awning-brackets', new THREE.BoxGeometry(1, 1, 1), matDarkFrame, bracketMats, null, false, false);
  makeInstanced('shops-sign-boxes', new THREE.BoxGeometry(1, 1, 1), matSignBox, signBoxMats, null, true, true);
  makeInstanced('shops-sills', new THREE.BoxGeometry(1, 1, 1), matTrimWhite, sillMats, null, false, true);
  makeInstanced('shops-ac-units', new THREE.BoxGeometry(1, 1, 1), matAcUnit, acMats, null, true, true);
  makeInstanced('shops-ac-fans', new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), matDarkFrame, acFanMats, null, false, false);
  makeInstanced('shops-downspouts', new THREE.CylinderGeometry(0.05, 0.05, 1, 8), matPipe, pipeMats, null, false, false);
  makeInstanced('shops-planters', new THREE.BoxGeometry(1, 1, 1), matPlanter, planterMats, null, true, true);
  makeInstanced('shops-foliage', new THREE.DodecahedronGeometry(0.5, 0), matFoliage, foliageMats, null, true, true);

  // ---------- 7. 中文招牌面板 (共享单张 CanvasTexture 图集) ----------
  var signGroup = new THREE.Group();
  signGroup.name = 'shops-chinese-signs';
  for (var s = 0; s < bayCount; s++) {
    var sIdx = shopAt(s);
    var sCol = sIdx % ATLAS_COLS;
    var sRow = Math.floor(sIdx / ATLAS_COLS);
    var sz = zStart + (s + 0.5) * bayW;
    var sW = Math.max(2.0, bayW - 0.42);

    var pGeo = new THREE.PlaneGeometry(sW - 0.06, signH - 0.06);
    var uv = pGeo.attributes.uv;
    var u0 = sCol / ATLAS_COLS;
    var u1 = (sCol + 1) / ATLAS_COLS;
    var vTop = 1 - sRow / ATLAS_ROWS;
    var vBot = 1 - (sRow + 1) / ATLAS_ROWS;
    // PlaneGeometry UV: (0,1), (1,1), (0,0), (1,0)
    uv.setXY(0, u0, vTop);
    uv.setXY(1, u1, vTop);
    uv.setXY(2, u0, vBot);
    uv.setXY(3, u1, vBot);
    uv.needsUpdate = true;

    var signMesh = new THREE.Mesh(pGeo, matSignFace);
    signMesh.position.set(wallFrontX - 0.256, signY, sz);
    signMesh.rotation.y = -Math.PI * 0.5; // 朝西 -X
    signGroup.add(signMesh);
  }
  group.add(signGroup);

  // ---------- 8. 屋顶细节 (参考航拍 h02 / h25 的折坡深蓝灰金属屋面 + 局部平屋面红边设备段) ----------
  var roofBaseY = floor2Top + 0.26; // 7.51m
  var roofDepth = bodyDepth + 0.56; // 8.98m -> X: -4.18 ~ +4.80 (严格在 [-5, +5])
  var roofCenterX = bodyCenterX - 0.08; // +0.43m -> 西 -4.06, 东 +4.92
  var roofL = bodyL + 0.04;
  var roofZStart = -roofL * 0.5;

  // 底层防水屋面板
  var flatDeck = new THREE.Mesh(
    new THREE.BoxGeometry(roofDepth - 0.08, 0.14, roofL - 0.08),
    matRoofFlat
  );
  flatDeck.name = 'shops-roof-deck';
  flatDeck.position.set(roofCenterX, roofBaseY + 0.07, 0);
  flatDeck.castShadow = true;
  flatDeck.receiveShadow = true;
  group.add(flatDeck);

  // 计算折坡屋顶模块 (参考 h02: 一串连续深蓝 /\ 折坡屋顶，中间穿插平顶红色压边连接段)
  var moduleCount = Math.max(2, Math.round(roofL / 7.5));
  var moduleL = roofL / moduleCount;
  var gableRise = 1.02; // 屋脊最高约 7.51 + 0.14 + 1.02 = 8.67m (~2层约8米)
  var flatIdx = moduleCount >= 5 ? Math.floor(moduleCount * 0.5) : -1;

  var ridgeMats = [];
  var gableSlopeMats = [];
  var roofVentMats = [];
  var roofAcMats = [];

  for (var m = 0; m < moduleCount; m++) {
    var mz = roofZStart + (m + 0.5) * moduleL;

    if (m === flatIdx) {
      // 平屋面过渡段 (呼应 h02 中部红边平顶连廊)
      var parapetFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.42, moduleL),
        matRoofAccentRed
      );
      parapetFront.position.set(roofCenterX - roofDepth * 0.5 + 0.10, roofBaseY + 0.35, mz);
      parapetFront.castShadow = true;
      group.add(parapetFront);

      var parapetBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.42, moduleL),
        matRoofAccentRed
      );
      parapetBack.position.set(roofCenterX + roofDepth * 0.5 - 0.10, roofBaseY + 0.35, mz);
      parapetBack.castShadow = true;
      group.add(parapetBack);

      // 平顶设备组 (HVAC 主机 + 通风帽)
      roofAcMats.push({ px: roofCenterX - 1.2, py: roofBaseY + 0.46, pz: mz - moduleL * 0.18, sx: 1.4, sy: 0.68, sz: 1.0 });
      roofAcMats.push({ px: roofCenterX + 1.3, py: roofBaseY + 0.42, pz: mz + moduleL * 0.16, sx: 1.2, sy: 0.60, sz: 0.9 });
      roofVentMats.push({ px: roofCenterX + 0.1, py: roofBaseY + 0.38, pz: mz, sx: 1, sy: 1, sz: 1 });
      continue;
    }

    // 折坡双坡屋顶 (坡脊沿东西 X 方向，两侧斜面向南北 Z 方向下坡)
    var halfMod = moduleL * 0.5;
    var slopeLen = Math.sqrt(halfMod * halfMod + gableRise * gableRise);
    var slopeAng = Math.atan2(gableRise, halfMod);

    // 北坡 (-Z)
    gableSlopeMats.push({
      px: roofCenterX,
      py: roofBaseY + 0.14 + gableRise * 0.5,
      pz: mz - halfMod * 0.5,
      rx: -slopeAng,
      ry: 0,
      rz: 0,
      sx: roofDepth,
      sy: 0.08,
      sz: slopeLen + 0.06
    });
    // 南坡 (+Z)
    gableSlopeMats.push({
      px: roofCenterX,
      py: roofBaseY + 0.14 + gableRise * 0.5,
      pz: mz + halfMod * 0.5,
      rx: slopeAng,
      ry: 0,
      rz: 0,
      sx: roofDepth,
      sy: 0.08,
      sz: slopeLen + 0.06
    });

    // 白色屋脊压帽 (沿 X 方向)
    ridgeMats.push({
      px: roofCenterX,
      py: roofBaseY + 0.14 + gableRise + 0.03,
      pz: mz,
      sx: roofDepth + 0.04,
      sy: 0.09,
      sz: 0.18
    });

    // 三角山墙封板 (东西两端各一块，简洁闭合避免漏空)
    var triShape = new THREE.Shape();
    triShape.moveTo(-halfMod + 0.02, 0);
    triShape.lineTo(halfMod - 0.02, 0);
    triShape.lineTo(0, gableRise - 0.02);
    triShape.closePath();
    var triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.14, bevelEnabled: false });
    triGeo.rotateY(Math.PI * 0.5);

    var westGable = new THREE.Mesh(triGeo, matTrimWhite);
    westGable.position.set(roofCenterX - roofDepth * 0.5 + 0.04, roofBaseY + 0.13, mz);
    westGable.castShadow = true;
    group.add(westGable);

    var eastGable = new THREE.Mesh(triGeo, matTrimWhite);
    eastGable.position.set(roofCenterX + roofDepth * 0.5 - 0.18, roofBaseY + 0.13, mz);
    eastGable.castShadow = true;
    group.add(eastGable);
  }

  makeInstanced('shops-roof-gables', new THREE.BoxGeometry(1, 1, 1), matRoofBlue, gableSlopeMats, null, true, true);
  makeInstanced('shops-roof-ridges', new THREE.BoxGeometry(1, 1, 1), matTrimWhite, ridgeMats, null, true, false);
  makeInstanced('shops-roof-hvac', new THREE.BoxGeometry(1, 1, 1), matAcUnit, roofAcMats, null, true, true);
  makeInstanced('shops-roof-vents', new THREE.CylinderGeometry(0.22, 0.28, 0.42, 10), matPipe, roofVentMats, null, true, false);

  // ---------- 9. 加入 parent 并返回 ----------
  if (parent && typeof parent.add === 'function') {
    parent.add(group);
  }
  return group;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = westShops;
}
