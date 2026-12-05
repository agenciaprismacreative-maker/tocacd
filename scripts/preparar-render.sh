#!/usr/bin/env bash
# Converte os renders mais recentes em loops de fundo (mp4 leve, sem áudio) e capas webp.
set -u
SRC="H:/Meu Drive/Backup - Lairton Junior/PROJETOS 3D/render"
OUT="C:/Users/Lairton Junior/Documents/Player - Jr3D/midia-render"
VIDEOS=("penetrasOK.mp4" "charles.mp4" "paredao cid (1).mp4" "rack LDS (1).mp4" "paredinha LK (1).mp4" "uno transform (1).mp4" "bob pers 0 (1).mp4" "maguila paredinha (1).mp4")
IMAGENS=("penetras.png" "penetras (8).png" "chefao 1.png" "chefao 3.png" "charl1.png" "charl2.png" "f250 cesinha.png" "f250 cesinha (3).png" "paredao cid (1).png" "paredao cid (4).png" "rack LDS (1).png" "rack LDS (3).png" "paredinha LK (1).png" "paredinha LK (4).png" "uno transform (1).png" "uno transform (3).png" "bob pers 0 (1).png" "bob pers 0 (4).png" "maguila paredinha (1).png" "BOB DouradosSOM (9).png")
slug() { echo "$1" | sed -E 's/\.[a-z0-9]+$//I; s/[^A-Za-z0-9]+/-/g; s/^-|-$//g' | tr 'A-Z' 'a-z'; }
for v in "${VIDEOS[@]}"; do
  s=$(slug "$v"); [ -f "$OUT/fundos/$s.mp4" ] && continue
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC/$v" | cut -d. -f1)
  ini=$(( dur > 40 ? dur / 3 : 0 ))
  ffmpeg -v error -y -ss "$ini" -t 20 -i "$SRC/$v" -an -vf "scale=-2:720,fps=24" -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -movflags +faststart "$OUT/fundos/$s.mp4" \
    && ffmpeg -v error -y -ss 1 -i "$OUT/fundos/$s.mp4" -frames:v 1 -vf "scale=-2:360" -q:v 6 "$OUT/fundos/$s.jpg" \
    && echo "video ok $s $(du -k "$OUT/fundos/$s.mp4" | cut -f1)KB" || echo "video FALHOU $v"
done
for i in "${IMAGENS[@]}"; do
  s=$(slug "$i"); [ -f "$OUT/capas/$s.webp" ] && continue
  ffmpeg -v error -y -i "$SRC/$i" -vf "scale=640:640:force_original_aspect_ratio=increase,crop=640:640" -c:v libwebp -quality 78 "$OUT/capas/$s.webp" && echo "capa ok $s" || echo "capa FALHOU $i"
done
echo FIM
