#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""图片对比工具：用于阶段间 A/B 对比与闪烁检测。

用法:
  python3 tools/diff.py A.png B.png                 # 打印差异统计
  python3 tools/diff.py A.png B.png --out diff.png  # 输出高亮差异图
  python3 tools/diff.py A.png B.png --th 12         # 判定阈值（0-255，默认 12）
"""
import sys
from PIL import Image, ImageChops


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        print(__doc__)
        sys.exit(1)
    a_path, b_path = args[0], args[1]
    th = 12
    out = None
    i = 2
    while i < len(args):
        if args[i] == '--th':
            th = int(args[i + 1]); i += 2
        elif args[i] == '--out':
            out = args[i + 1]; i += 2
        else:
            i += 1

    a = Image.open(a_path).convert('RGB')
    b = Image.open(b_path).convert('RGB')
    if a.size != b.size:
        print('尺寸不同: %s vs %s' % (a.size, b.size))
        sys.exit(1)

    diff = ImageChops.difference(a, b)
    w, h = a.size
    px = diff.load()
    changed = 0
    total = w * h
    maxd = 0
    sumd = 0
    for y in range(h):
        for x in range(w):
            r, g, bl = px[x, y]
            d = max(r, g, bl)
            if d > maxd:
                maxd = d
            sumd += d
            if d > th:
                changed += 1
    pct = changed * 100.0 / total
    print('尺寸 %dx%d  阈值 %d' % (w, h, th))
    print('变化像素 %d / %d = %.3f%%' % (changed, total, pct))
    print('最大通道差 %d  平均通道差 %.3f' % (maxd, sumd / float(total)))

    if out:
        # 高亮：原图压暗 + 变化处标红
        base = a.point(lambda v: v // 3)
        hl = base.copy()
        hp = hl.load()
        for y in range(h):
            for x in range(w):
                r, g, bl = px[x, y]
                if max(r, g, bl) > th:
                    hp[x, y] = (255, 60, 40)
        hl.save(out)
        print('差异图已写入 %s' % out)


if __name__ == '__main__':
    main()
