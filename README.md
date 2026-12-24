# 河南师范大学 · 三维校园漫游

**[进入本部西区](https://xing-he888.github.io/htu-west-gate/)　·　[进入平原湖校区](https://xing-he888.github.io/yunshu-campus-map/)**

从建设东路的校门走到本部图书馆，再去平原湖校区看看雨夜的报告厅。

这个项目用 Three.js 搭建了两座可自由探索的三维校园。点击下方任意截图，直接进入对应场景。建议使用支持 WebGL 的浏览器。

| 本部西区 · 校门 | 平原湖校区 · 校园鸟瞰 |
| :--- | :--- |
| [![本部西区校门正面](docs/images/west-gate.jpg)](https://xing-he888.github.io/htu-west-gate/) | [![平原湖校区教学区、绿地和田径场鸟瞰](docs/images/lake-aerial.jpg)](https://xing-he888.github.io/yunshu-campus-map/?view=bird&labels=0) |
| [在线漫游 · 本部西区](https://xing-he888.github.io/htu-west-gate/) | [在线漫游 · 平原湖校区](https://xing-he888.github.io/yunshu-campus-map/) |

## 本部西区

试试从「正面全景」切到「毛主席像」，沿中轴望向图书馆。想回到生活区，可以直接跳到「学苑餐厅」，再切换「学苑俯瞰」，看看餐厅、宿舍和正学路的位置关系。

| 中轴广场与图书馆 | 学苑餐厅 |
| :--- | :--- |
| [![毛主席像和后方的本部图书馆](docs/images/west-axis.jpg)](https://xing-he888.github.io/htu-west-gate/?view=mao) | [![学苑餐厅金色门头和入口雨棚](docs/images/west-dining.jpg)](https://xing-he888.github.io/htu-west-gate/?view=canteen) |

选择「人物漫游」可跟随角色在校园中行走。晴日、黄昏和夜景可以随时切换。

## 平原湖校区

从「校园鸟瞰」找到南门，进入「第一人称步行」，沿主轴走向向真楼。楼内开放了中段五层示意空间，可以沿楼梯上楼。傍晚想换个视角，切到「报告厅」并开启「雨夜」，能看到玻璃幕墙和灯光在地面的倒影。

| 图书馆夜景 | 雨夜报告厅 |
| :--- | :--- |
| [![夜晚亮灯的平原湖校区图书馆](docs/images/lake-library.jpg)](https://xing-he888.github.io/yunshu-campus-map/?view=lib&mode=night&labels=0) | [![雨夜报告厅弧形幕墙与广场倒影](docs/images/lake-hall.jpg)](https://xing-he888.github.io/yunshu-campus-map/?view=hall&mode=rain&labels=0) |

## 操作指南

| 场景 | 操作 |
| :--- | :--- |
| 两校区 · 自由观察 | 左键拖动旋转，右键拖动平移，滚轮缩放 |
| 两校区 · 漫游 | **W A S D** 移动，**Shift** 加速，拖动鼠标转向 |
| 本部西区 · 人物漫游 | 也可用方向键移动，**空格** 跳跃 |
| 平原湖校区 · 第一人称 | **L** 锁定或释放鼠标，**Esc** 退出漫游 |
| 平原湖校区 · 拍照 | **P** 切换拍照模式，拍照模式下按 **空格** 保存照片 |

## 离线使用

下载 [本部西区 HTML](https://github.com/xing-he888/htu-map/raw/refs/heads/main/htu-main-campus-axis-3d.html) 或 [平原湖校区 HTML](https://github.com/xing-he888/htu-map/raw/refs/heads/main/htu-pingyuanhu-campus-3d.html)，双击文件即可打开，无需安装依赖或启动服务器。

## 关于模型

以上图片均为项目实际运行截图。本部西区参考了[学校发布的校园平面图](https://www.htu.edu.cn/meishu/2023/0920/c19997a284689/page.htm)和 [720 云校园全景](https://www.720yun.com/vr/b41jOgyu5O9)。部分楼层、尺寸、建筑用途和室内布局为示意，实际通行路线请以校内标识为准。

欢迎在 [Issues](https://github.com/xing-he888/htu-map/issues) 中纠错。请写明校区、楼名和观察方向，附上截图或实景照片，方便对照修改。
