#!/bin/bash
# 无头 Chrome 出图工具（校验用）
# 用法: tools/shot.sh <view> <day|night> <labels 0|1> <out.png> [width] [height]
#   view  : bird | south | lib | track | dorm | west
#   例    : tools/shot.sh bird day 1 /tmp/htu_shots/bird_day.png
# 第一人称定点出图（距墙近距离检查立面精度）:
#   tools/shot.sh walk day 0 out.png 1000 625 "wx=317&wz=430&wyaw=0&wpitch=0"
set -euo pipefail

VIEW="${1:-bird}"
MODE="${2:-day}"
LABELS="${3:-1}"
OUT="${4:-/tmp/htu_shots/${VIEW}_${MODE}.png}"
W="${5:-1000}"
H="${6:-625}"
EXTRA="${7:-}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PAGE="${HTU_PAGE:-$ROOT/htu-pingyuanhu-campus-3d.html}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ ! -x "$CHROME" ]; then
  echo "找不到 Chrome: $CHROME" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"

if [ "$VIEW" = "walk" ]; then
  URL="file://$PAGE?walk=1&mode=${MODE}&labels=${LABELS}&shot=1${EXTRA:+&$EXTRA}"
else
  URL="file://$PAGE?view=${VIEW}&mode=${MODE}&labels=${LABELS}&shot=1${EXTRA:+&$EXTRA}"
fi
PROFILE="$(mktemp -d /tmp/htu_chrome_XXXXXX)"

"$CHROME" \
  --headless=new \
  --disable-gpu \
  --enable-unsafe-swiftshader \
  --disable-background-networking \
  --hide-scrollbars \
  --no-first-run \
  --no-default-browser-check \
  --user-data-dir="$PROFILE" \
  --window-size="${W},${H}" \
  --screenshot="$OUT" \
  "$URL" >/dev/null 2>&1 || true

rm -rf "$PROFILE"

if [ -s "$OUT" ]; then
  echo "OK  $OUT  ($(du -h "$OUT" | cut -f1))"
else
  echo "FAIL $OUT" >&2
  exit 1
fi
