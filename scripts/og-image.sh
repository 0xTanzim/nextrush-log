#!/usr/bin/env bash
set -euo pipefail

out="${1:-docs/public/og.png}"
grid=""
for x in $(seq 0 48 1200); do grid+="line $x,0 $x,630 "; done
for y in $(seq 0 48 630); do grid+="line 0,$y 1200,$y "; done

magick -size 1200x630 xc:'#08090c' \
  -stroke 'rgba(255,255,255,0.028)' -strokewidth 1 -fill none -draw "$grid" \
  -stroke none -fill '#0b0d14' -draw 'roundrectangle 700,170 1150,500 16,16' \
  -stroke '#232938' -strokewidth 1 -fill none -draw 'roundrectangle 700,170 1150,500 16,16' \
  -stroke none -fill '#11141b' -draw 'roundrectangle 701,171 1149,212 15,15' \
  -fill '#f87171' -draw 'circle 722,192 728,192' \
  -fill '#fbbf24' -draw 'circle 742,192 748,192' \
  -fill '#34d399' -draw 'circle 762,192 768,192' \
  -font 'JetBrains-Mono' -pointsize 15 -fill '#5b6478' -gravity NorthWest -annotate +908+185 'api - production' \
  -font 'DejaVu-Sans-Bold' -pointsize 24 -fill '#4f46e5' -draw 'roundrectangle 64,56 104,96 10,10' \
  -fill '#ffffff' -pointsize 24 -annotate +76+80 'N' \
  -font 'JetBrains-Mono' -pointsize 22 -fill '#9aa3b2' -annotate +120+85 '@nextrush/log' \
  -font 'DejaVu-Sans-Bold' -pointsize 68 -fill '#e6e8ee' -annotate +64+240 'One logger.' \
  -fill '#818cf8' -annotate +64+320 'Every runtime.' \
  -font 'DejaVu-Sans' -pointsize 22 -fill '#9aa3b2' -annotate +64+415 'Zero dependencies. ESM + CJS. One global config.' \
  -font 'JetBrains-Mono' -pointsize 17 -fill '#34d399' -annotate +64+458 'v1.0.0  stable public API' \
  -font 'JetBrains-Mono' -pointsize 17 -fill '#5b6478' -annotate +722+252 '12:37:09' \
  -fill '#34d399' -annotate +832+252 'INFO ' \
  -fill '#e6e8ee' -annotate +912+252 'Server started' \
  -fill '#5b6478' -annotate +722+292 '12:37:10' \
  -fill '#fbbf24' -annotate +832+292 'WARN ' \
  -fill '#e6e8ee' -annotate +912+292 'Slow query 240ms' \
  -fill '#5b6478' -annotate +722+332 '12:37:10' \
  -fill '#f87171' -annotate +832+332 'ERROR' \
  -fill '#e6e8ee' -annotate +912+332 'Payment failed' \
  -fill '#5b6478' -annotate +722+372 '12:37:11' \
  -fill '#34d399' -annotate +832+372 'INFO ' \
  -fill '#9aa3b2' -annotate +912+372 'password: "REDACTED"' \
  -fill '#5b6478' -annotate +722+412 '12:37:11' \
  -fill '#60a5fa' -annotate +832+412 'DEBUG' \
  -fill '#e6e8ee' -annotate +912+412 'Connection pool ready' \
  -stroke 'rgba(255,255,255,0.1)' -strokewidth 1 -draw 'line 64,566 1136,566' \
  -stroke none -font 'JetBrains-Mono' -pointsize 17 -fill '#9aa3b2' -annotate +64+602 '\$ npm i @nextrush/log' \
  -fill '#5b6478' -annotate +864+602 'node / bun / deno / edge' \
  -depth 8 "$out"

magick "$out" -strip -depth 8 -quality 92 "$out"
echo "wrote $out"
