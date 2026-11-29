#!/usr/bin/env bash
# 헤드리스 Chrome 으로 tests/*.test.js 를 번들 안에 주입해 실행합니다.
# 사용법: bash tests/run.sh   (필요: node, google-chrome)
set -u
cd "$(dirname "$0")/.."
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
CHROME=${CHROME:-google-chrome}
fail=0
for t in tests/*.test.js; do
  n=$(basename "$t" .test.js)
  node tools/build.js --out "$TMP/$n.html" --inject "$t" 2>/dev/null || { echo "BUILD FAIL $n"; fail=1; continue; }
  out=""
  for try in 1 2 3; do
    out=$(timeout 60 "$CHROME" --headless=new --no-sandbox --disable-gpu --virtual-time-budget=20000 --dump-dom "file://$TMP/$n.html" 2>/dev/null | python3 -c '
import sys,re,html
s=sys.stdin.read();m=re.search(r"<pre id=\"report\">(.*?)</pre>",s,re.S)
print(html.unescape(m.group(1)) if m else "NO REPORT")') && [ "$out" != "NO REPORT" ] && break
  done
  p=$(grep -c '^PASS' <<<"$out"); f=$(grep -c '^FAIL' <<<"$out"); errs=$(sed -n '/^--errors--$/,$p' <<<"$out" | tail -n +2 | grep -c .)
  echo "$n: PASS $p  FAIL $f  errors $errs"
  if [ "$f" != 0 ] || [ "$errs" != 0 ] || [ "$p" = 0 ]; then fail=1; grep '^FAIL' <<<"$out"; sed -n '/^--errors--$/,$p' <<<"$out"; fi
done
exit $fail
