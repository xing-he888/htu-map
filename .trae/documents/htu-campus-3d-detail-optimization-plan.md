# 平原湖校区 3D 场景「画面粗糙」优化执行方案

## Context

`htu-pingyuanhu-campus-3d.html`（717 KB / 约 2740 行）已经完成整体建模、夜晚模式、第一人称步行、GLB 导出，并推到 `xing-he888/htu-map`（HEAD `02b5da8`）。但用户反馈**渲染画面粗糙**：立面发虚、细构件有锯齿、屋顶与树木是纯色块、层次分不清。

已确认的三个前提：

1. 「题图」= **3D 场景渲染画面**（鸟瞰 + 第一人称），不是 2D 图纸。
2. 优先级 = **先攻全局性系统**（一次改动全场景受益），再补具体区域。
3. **允许拆分多文件 + 使用本地贴图**（`materials/` 下的卫星图与实景照片已就位）。

目标产出：线条清晰无毛刺、元素比例符合实际、层级关系明确、标注完整准确，且每阶段都有可量化的验收与校验节点。

***

## 一、现状问题诊断（四个核心维度）

> 行号均指 `htu-pingyuanhu-campus-3d.html`。第 123 行是内联的 three.min.js r128（603 KB 单行），项目代码从第 124 行起。

### 1. 线条精度

| 问题                                                                                  | 位置                                                                      | 根因                                                                                               | 严重度   |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----- |
| 地面分层仅差 5–20 mm：`y = 0.01 / 0.03 / 0.035 / 0.05 / 0.06 / 0.07 / 0.08 / 0.085 / 0.09` | L793、L798、L922–928、L1018、L1034、L1348、L1396、L1670、L1788、L1933、L1985–1990 | 鸟瞰 `near=0.8, far=4000`（L2414）在 720 m 处深度分辨率 ≈ z²/(near·2²⁴) ≈ **3.9 cm**，远大于层间距 → z-fighting 闪烁 | **高** |
| 栏杆柱 0.1 m / 围网柱 0.14 m                                                              | `railing()` L1155–1164、`fenceRect()` L1167–1203                         | 鸟瞰 dist=720、fov=45、1000×625 视口下约 **0.95 m/px**，构件仅 0.15 px → 亚像素闪烁毛刺                             | **高** |
| 围网是 `opacity 0.26` 的纯色透明面，无网格纹理                                                     | L1194–1201                                                              | 没有 alphaTest 网格贴图                                                                                | 高     |
| 立面画布固定 **128×128**（= 1 开间 × 1 层），窗框线宽仅 2 px                                         | `facadeCanvas()` L215–274                                               | 分辨率按「远看能认」定；第一人称近看每像素 ≈ 3 mm 时窗框糊成 6 cm                                                          | **高** |
| 夜间立面 `T=64` px/层                                                                    | `facadeNightCanvas()` L277–314                                          | 同上                                                                                               | 中     |
| `hipRoofMesh()` 只写 position，**无 UV**                                                | L473–507                                                                | 手写 BufferGeometry 漏了 uv → 坡顶无法贴瓦垄，GLB 也缺 `TEXCOORD_0`                                            | **高** |
| 树冠 `SphereGeometry(2.9, 7, 6)`、树干 6 段                                               | `trees()` L1995–1996                                                    | 极低面数，轮廓呈多边形                                                                                      | 中     |

### 2. 元素比例

| 问题                                                | 位置                                       | 严重度   |
| ------------------------------------------------- | ---------------------------------------- | ----- |
| 窗洞 / 檐口 / 勒脚 / 窗台**全是贴图**，无真实几何；檐口只有 0.45 m 厚 box | `block()` L600–627、`building()` L654–657 | **高** |
| `tower()` 是纯白盒 + 檐口 + 两片菱形玻璃，**无窗、无分格、无楼层**       | L1310–1329（图书馆双塔，最显眼）                    | **高** |
| 平屋顶女儿墙 `pr.visible = false` —— 死代码                | L663–666                                 | 中     |
| 门廊柱半径 0.5–0.55 m（直径 1.1 m）、台阶 0.45 m × 2.6 m      | `portal()` L589、`building()` L686        | 中     |
| 模型按 0.5 m/px 标定，真实 0.4874 m/px → 整体偏大 2.6%        | `calibration.json`                       | 中     |

### 3. 层次区分

|                                                                                      | 问题                 | 位置                                                      | 严重度   |
| :----------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------- | ----- |
| `sun.shadow.normalBias = 1.0`                                                        | L191               | r128 中该值是**世界单位（米）**，等于把阴影采样点整体外推 1 m → 阴影与墙脚脱离、细构件完全无影 | **高** |
| 阴影相机 `S=420` 覆盖 840 m / 4096 px ≈ **0.2 m/texel**                                    | L184–189           | 阴影边缘发虚、细构件投影丢失                                          | 高     |
| `MAT` 全部纯色、无贴图、无 envMap；`roof 0x3a4550` / `roofTile 0x424a52` / `eave 0x4e4a43` 三色过近 | L341–360           | 鸟瞰下屋顶与檐口糊成一片                                            | **高** |
| 跑道线 / 停车线等标线用 `MeshBasicMaterial`                                                    | L1587 `paintMat` 等 | 不受光照影响，夜间过亮失真                                           | 中     |
| `tex()` 固定 `anisotropy = 4`                                                          | L209               | 斜视角地面贴图发糊                                               | 中     |

### 4. 标注规范

| 问题                                           | 位置                       | 严重度              |    |
| -------------------------------------------- | ------------------------ | ---------------- | :- |
| 仅 13 条建筑标注 + 8 条宿舍标注，无分级、无引线、无比例尺/指北针        | `LABELS` L2131–2151      | 中                |    |
| 标注 y 值手调（34 / 18 / 28 / 27…），与建筑实际高度无联动      | L2132–2144               | 中                |    |
| Sprite `depthTest: true` + `renderOrder: 20` | `makeLabel()` L2123–2127 | 与透明围网排序冲突，易被楼体遮挡 | 中  |

***

## 二、分阶段实施路线

每阶段结束打 tag（`p0-baseline`、`p1-render`…），验收不过即回退到上一 tag。

### P0 · 基线与校验脚手架

**目标**：先建立可量化的基线，否则无法证明「变好了」。

* 备份单文件版为 `htu-pingyuanhu-campus-3d.p0.html`；`git tag p0-baseline`。
* 在 `setView()`（L2352）/ `applyMode()`（L2443）之后加 URL 参数钩子：`?view=bird&mode=night&labels=0&shot=1`，渲染一帧后置 `window.__ready = true`。
* 新增 `tools/shot.sh`：无头 Chrome 出图
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --enable-unsafe-swiftshader --disable-background-networking --window-size=1000,625 --screenshot=out.png "file://…/htu-pingyuanhu-campus-3d.html?view=bird&shot=1"`（沙箱内每张 2–5 分钟）。
* 新增 `tools/verify.js`：Node 桩环境（jsdom + canvas stub）跑场景构建，输出建筑包围盒表、总顶点数、`facadeMats.length`、`SOLIDS.length`、`RAISED.length`、`clickTargets.length`、`LABELS` 坐标表。

**验收**：6 视角（bird/south/lib/track/dorm/west）× 昼夜 = 12 张 1000 px 截图留档；桩环境输出的校园范围与 `CW=615 / CD=458` 一致。

### P1 · 渲染底层（全局收益，优先级最高）

**目标**：消灭 z-fighting 闪烁与阴影发虚——这是「毛刺」的主因。

* **深度精度**：鸟瞰 `camera.near` 0.8 → 2.0（L2414）、`far` 4000 → 3000；步行 `near` 0.15 → 0.3（L2398，`WALK_R=0.45` 不会穿模）。
* **地面分层**：统一为 0.05 m 步进——草地 0.05 / 铺装 0.10 / 道路 0.15 / 广场 0.20 / 球场 0.25 / 标线 0.30，改 L793、L798、L922–928、L1018、L1034、L1348、L1396、L1670、L1788、L1933、L1985–1990 的 y 实参；`ground()`（L446–452）内对地面材质加 `polygonOffset` 兜底。
* **阴影**：`normalBias` 1.0 → 0.3 → 0.08 逐档下调（每档截图防 shadow acne），`bias` -0.0012 → -0.0004；`mapSize` 4096 → 8192；阴影相机 `S` 随 `ctrl.dist` 插值（dist 720 → S=420，dist ≤260 → S=170）并调用 `updateProjectionMatrix()`。
* **贴图过滤**：`tex()` 的 `anisotropy` 4 → `renderer.capabilities.getMaxAnisotropy()`（L209）。

**验收**：同一鸟瞰视角连续 2 帧像素差 < 0.5%（无闪烁）；放大 400% 楼脚阴影与墙面贴合、无 1 m 脱离带；栏杆/围网/绿篱均有可见投影。
**校验**：12 张截图与 P0 逐张对比；桩环境断言所有 `ground()` 调用的 y 均为 0.05 的倍数。

### P2 · 立面与屋顶（最大粗糙源）

**目标**：立面从「贴图感」升级为「有构造」。

* `facadeCanvas()` 128 → **512×512**（约 0.8 cm/px），窗框线宽 2 → 6 px，增绘窗套、窗台、滴水线、层间线脚、勒脚；`facadeNightCanvas()` `T` 64 → 256（6 层 = 1536 px 高，内存可控）。
* `block()`（L600–627）增加**真实几何**：挑檐线脚（挑出 0.6 m + 压顶）、勒脚（0.9 m 高、外凸 0.12 m）；`building()` 启用 L663–666 的平屋顶女儿墙。
* `hipRoofMesh()`（L473–507）补 **UV**（u 沿檐口按瓦垄间距、v 沿坡面）+ 新增 `roofTileCanvas()` 瓦垄贴图；屋脊/戗脊 `ridgeLine()` 加粗到 0.6 m 并加端头。
* `tower()`（L1310–1329）改走 `block()` 贴图 + 顶部收分，补窗与楼层分格。
* 立面改造必须**同步重建 day / night / emis 三套贴图**，保持 `facadeMats`（L619）三元组结构与长度不变。

**验收**：1000 px 鸟瞰下窗框/腰线 ≥ 1.5 px 且连续无断点；第一人称距墙 3 m 截图窗框边缘清晰、线宽 ≤ 3 cm；坡屋顶瓦垄方向与屋脊平行。
**校验**：GLB 导出后用 Node 解析 JSON chunk，确认 `meshes[].primitives[].attributes.TEXCOORD_0` 覆盖率 100%、`materials` 数不减少、`textures` 数 ≤ 基线 ×2。

### P3 · 细构件与植被

**目标**：消除亚像素毛刺。

* `railing()` / `fenceRect()` 立柱加粗到 0.22 m 并改 `InstancedMesh`；围网改 64×64 网格贴图 + `alphaTest 0.5` + mipmap（替代 L1194 的 0.26 透明度纯色面）。
* 新增按 `ctrl.dist` 的 LOD：dist > 450 时隐藏栏杆/围网横杆，只留围网面。
* `trees()`（L1994–2092）：树冠 `SphereGeometry(2.9, 12, 10)` + 顶点扰动，3 种树型（圆冠/椭圆/锥形）随机，`setColorAt` 做色调变化；树干 8 段。
* 标线材质由 `MeshBasicMaterial` 改为受光照材质（L1587 等），夜间不再过亮。

**验收**：鸟瞰 1000 px 截图放大 300% 无单像素跳动（2 帧差 < 0.5%）；树冠轮廓无明显折线。
**校验**：GLB 导出后 `stats.nodes` 增长 ≤ 30%（`exportCampusGLB()` L2680–2686 会把 InstancedMesh 展开成每实例一个节点，需实测）；`clickTargets.length` 与基线一致。

### P4 · 比例校准与实景贴图

**目标**：比例合规 + 用上 `materials/` 里的实景素材。

* 按 `calibration.json`（`X=(px-525)*0.5`、`Z=(py-1945)*0.5`）复核每栋建筑占地，偏差 > 2 m 的修正；记录并更新 2.6% 的整体比例偏差说明。
* 门廊柱半径 0.5 → 0.35 m；台阶 0.45 m × 4 级 → 0.15 m × 12 级。
* 用 `materials/photos/` 的实景照片（首选 `02_向真楼.jpg`、`03_图书馆.jpg`、`06_回字型教学楼.jpg`）生成屋面/铺装贴图；`materials/satellite/campus_crop.jpg` 作为调试叠加层（`?sat=1`，默认关闭）。

**验收**：建筑占地与卫星叠加层偏差 ≤ 2 m；调试层开关不影响默认画面。
**校验**：叠加层截图逐栋比对。

### P5 · 标注体系

**目标**：标注完整、准确、分级。

* `LABELS`（L2131–2145）拆为三级：区域（怡馨苑/教学区/运动区）、建筑（现有 13 条）、设施（南门/西大门/田径场/球场区）；字体 52 → 64 px，y 值改为按 `g.userData.height` 自动计算（`h + 6`），scale 随高度联动。
* 加引线（细竖线 + 圆点）；`depthTest` 改 `false` 并加遮挡淡出；面板补 50 m 比例尺与指北针。

**验收**：13 + 8 条标注与对应建筑包围盒中心水平偏差 < 3 m、垂直位于屋顶上方；关闭标注后场景无残留。
**校验**：桩环境输出「标注坐标 vs 建筑包围盒」对照表，逐条通过。

### P6 · 文件拆分（可选，可延后）

**目标**：让后续维护与本地贴图引用更轻松。**若希望先看效果，可把本阶段推迟到 P5 之后**。

```
htu-pingyuanhu-campus-3d.html   # 只留 HTML/CSS/UI + 引导 <script>
vendor/three.min.js             # 原样抽出第 123 行（r128，603 KB）
src/00-config.js                # CW/CD/GF、坐标换算、calibration 常量
src/10-textures.js              # cnv/tex/facadeCanvas/facadeNightCanvas/pavement/grass/brick/roofTile
src/20-materials.js             # MAT 字典
src/30-primitives.js            # box/place/shadow/ground/hipRoofMesh/ridgeLine/steps/portal
src/40-buildings.js             # block/building/drum/dorm/tower/library/xiangzhen/trio
src/50-ground.js                # 地面/道路/广场/铺装/围墙/校门
src/60-facilities.js            # 栏杆/围网/球场/路灯/旗台/停车场/园林
src/70-trees.js  80-labels.js  90-interaction.js   # ctrl/pick/walk/applyMode
src/95-export-glb.js  99-main.js
assets/tex-data.js              # window.TEX_DATA = { roofTile:'data:image/jpeg;base64,…' }
```

**本地预览保证**：全部用经典 `<script src="src/xx.js">` 按序加载（**不能用 ES module**，file:// 下会被 CORS 拦），共享 `window.CAMPUS = {}` 命名空间；three 从 `vendor/` 本地加载，零外网请求。
**贴图引用**：优先走 `assets/tex-data.js` 里的 **data: URL**（`<img>` / `TextureLoader` 加载 data URL 不污染 canvas，双击 HTML 即可预览，且 `exportCampusGLB()` 的 `canvasPNG()` 不会抛 SecurityError）；`materials/` 原图仅在 P4 一次性转成 `tex-data.js`（脚本产物，可复跑）。若坚持直接引用 `materials/` 原图，则必须 `python3 -m http.server` 起静态服务（仍零构建）。

***

## 三、风险与保护措施

| 风险         | 触发点                                                                                | 保护措施                                                                  |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| GLB 导出崩溃   | 用 `TextureLoader` 加载 file:// 图片 → canvas 被污染 → `toDataURL` 抛异常（L2524–2535）         | 只用 data URL 或程序化 canvas 贴图；导出保留 try/catch 提示                          |
| GLB 材质丢失   | 导出器只写 `map` / `emissiveMap`（约 L2570–2573），normalMap / roughnessMap 被丢弃             | 瓦垄优先画进 `map`；导出后校验材质数不减少                                              |
| GLB 缺 UV   | `hipRoofMesh` 补 UV 前无 TEXCOORD\_0                                                  | 屋面 UV 直接烘进几何，`repeat` 保持 (1,1)，避免 `uvScaledAcc`（L2628）二次缩放            |
| GLB 节点暴涨   | InstancedMesh 被展开成每实例一个节点（L2680–2686）                                              | 每阶段导出后统计 `stats.nodes / bytes`，超基线 30% 即回退该批 InstancedMesh            |
| 夜晚模式失效     | `facadeMats` 依赖 `{mat, day, night, emis}` 三元组（L619、`applyMode` L2443+）             | 立面改造同步重建三套贴图并保持 `facadeMats.length` 不变；每阶段跑一次 `applyMode('night')` 截图 |
| 步行碰撞失效     | `SOLIDS` / `RAISED` 在 `building()` / `drum()` / `tower()` 内登记（L706 / L738 / L1327） | 桩环境断言 `SOLIDS.length`、`RAISED.length` 与基线完全一致；`canStand()` 抽样 200 点回归 |
| 点击拾取失效     | hit 盒是 `visible:false` 的 Mesh（L700–703），导出器靠 `visible===false` 跳过                  | hit 盒尺寸/位置不随立面改造改动；断言 `clickTargets.length` 不变                        |
| 阴影 acne 回归 | `normalBias` 从 1.0 降到 0.08（历史上为治「围栏条纹阴影」才调到 1.0）                                   | 逐档下调并每档截图；必要时同时把 `mapSize` 提到 8192                                    |
| 性能下降       | 512 px 立面 × 14 栋 + 8192 阴影图                                                        | night/emis 用 256 px 宽；阴影图按 dist 在 4096/8192 间切换                       |

***

## 四、最终验收清单

* [ ] 鸟瞰 1000 px 截图：地面无 z-fighting 闪烁（同视角 2 帧像素差 < 0.5%）
* [ ] 鸟瞰 1000 px 截图：最小可见构件 ≥ 1.5 px，放大 300% 无单像素跳动
* [ ] 第一人称 near=0.3、距墙 3 m：窗框/腰线/勒脚边缘清晰，窗框线宽 ≤ 3 cm
* [ ] 坡屋顶可见瓦垄且与屋脊平行；屋脊/戗脊连续无断口
* [ ] 楼脚阴影与墙面贴合（无 1 m 脱离带）；栏杆、围网、绿篱均有投影
* [ ] 屋顶 / 檐口 / 墙面 / 台基四层在鸟瞰下明度可区分（相邻层 ΔL ≥ 8）
* [ ] 建筑占地与卫星叠加层偏差 ≤ 2 m；2.6% 整体比例偏差说明已更新
* [ ] 13 + 8 条标注齐全、分三级、与建筑包围盒偏差 < 3 m；关标注后无残留
* [ ] `applyMode('night')` 后亮灯贴图与自发光正常，标线不刺眼
* [ ] 步行：`SOLIDS` / `RAISED` 数量与基线一致，200 点碰撞回归通过
* [ ] 点击拾取：`clickTargets.length` 不变，13 栋建筑均可点出信息
* [ ] GLB 导出成功；`TEXCOORD_0` 覆盖率 100%；materials 数不减少；体积增长 ≤ 30%
* [ ] 双击 `htu-pingyuanhu-campus-3d.html`（file://）可正常渲染，DevTools Network 零外部请求
* [ ] 6 视角 × 昼夜共 12 张截图与 P0 基线逐张留档

***

## 关键文件

* `htu-pingyuanhu-campus-3d.html`（唯一改动对象；第 123 行为内联 three.min.js）
* `materials/satellite/calibration.json`、`materials/satellite/campus_crop.jpg`（P4 比例校准）
* `materials/photos/02_向真楼.jpg`、`03_图书馆.jpg`、`06_回字型教学楼.jpg`（P4 贴图来源）
* `materials/birdeye/平原湖校区_官方鸟瞰图.png`（P4 屋顶/立面造型对照）
* `tools/shot.sh`、`tools/verify.js`（P0 新增，全流程校验工具）
