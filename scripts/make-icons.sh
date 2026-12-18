#!/bin/bash
# Draws every Feed icon from the pictures in docs/icon/. Needs magick (Homebrew).
# feed-tray-1024.png  the wooden file tray, transparent corners: 192 (About), 512, README
# feed-tray-16/32/64  the same tray drawn for small sizes: favicon.ico and the 32 px tab icon
# Solid tiles (apple touch icon, maskable) sit on the tray's own wood colour: iOS fills transparency with black,
# and Safari puts the maskable one in the Mac Dock under its own rounded mask.
set -euo pipefail
cd "$(dirname "$0")/.."
src=docs/icon out=public/icons wood='#8C4819'
big="$src/feed-tray-1024.png"
size(){ magick "$big" -filter Lanczos -resize "$1x$1" -strip "$2"; }
solid(){ magick "$big" -filter Lanczos -resize "$1x$1" -background "$wood" -alpha remove -alpha off -strip "PNG24:$2"; }

cp "$src/feed-tray-32.png" "$out/feed-v4-32.png"
for s in 192 512; do size "$s" "$out/feed-v4-$s.png"; done
solid 180 "$out/feed-v4-180.png"
solid 512 "$out/feed-v4-maskable-512.png"
magick "$src/feed-tray-16.png" "$src/feed-tray-32.png" \( "$src/feed-tray-64.png" -filter Lanczos -resize 48x48 \) public/favicon.ico

# The README's icon: margin and a soft shadow, like an app icon on a white page.
magick "$big" -filter Lanczos -resize 112x112 -background none -gravity center -extent 128x128 \
  \( +clone -background '#000000' -shadow 28x3+0+2 \) +swap -background none -layers merge +repage -gravity center -extent 128x128 -strip docs/icon.png
oxipng -q -o 4 --strip safe public/icons/*.png docs/icon.png
