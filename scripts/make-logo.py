"""
Готовит логотип Safia из исходной картинки (девочка + надпись на белом фоне):
  public/brand/safia-logo.png        — прозрачный фон, тёмная надпись (для светлых фонов)
  public/brand/safia-logo-light.png  — прозрачный фон, кремовая надпись (для тёмных фонов)
  public/brand/safia-girl.png        — только девочка (иконка/аватар)

Фон убирается заливкой от краёв (а не глобальным порогом), чтобы не съесть белую футболку.
Запуск: python scripts/make-logo.py <исходник.png>
"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public" / "brand"
OUT.mkdir(parents=True, exist_ok=True)

im = Image.open(SRC).convert("RGB")
W, H = im.size
px = im.load()

WHITE_MIN = 236  # пиксель считается фоном, если все каналы >= этого значения


def is_bg(c):
    return min(c) >= WHITE_MIN and max(c) - min(c) <= 14


# 1. Заливка фона от краёв
bg = bytearray(W * H)
q = deque()
for x in range(W):
    q.extend([(x, 0), (x, H - 1)])
for y in range(H):
    q.extend([(0, y), (W - 1, y)])
while q:
    x, y = q.popleft()
    i = y * W + x
    if bg[i] or not is_bg(px[x, y]):
        continue
    bg[i] = 1
    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if 0 <= nx < W and 0 <= ny < H and not bg[ny * W + nx]:
            q.append((nx, ny))


# 1b. Внутренние «дырки» букв (a, f, e, b…): замкнутые белые области в зоне надписи.
#     Футболка девочки — тоже белая, но это одна большая область, её не трогаем.
TEXT_TOP = int(H * 0.50)
HOLE_MAX_AREA = 2500
seen = bytearray(W * H)
for sy in range(TEXT_TOP, H):
    for sx in range(W):
        i0 = sy * W + sx
        if bg[i0] or seen[i0] or not is_bg(px[sx, sy]):
            continue
        comp, q2 = [], deque([(sx, sy)])
        seen[i0] = 1
        while q2:
            x, y = q2.popleft()
            comp.append((x, y))
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H:
                    j = ny * W + nx
                    if not seen[j] and not bg[j] and is_bg(px[nx, ny]):
                        seen[j] = 1
                        q2.append((nx, ny))
        if len(comp) <= HOLE_MAX_AREA and min(y for _, y in comp) >= TEXT_TOP + 10:
            for x, y in comp:
                bg[y * W + x] = 1


def near_bg(x, y, r=2):
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and bg[ny * W + nx]:
                return True
    return False


# 2. Альфа: фон прозрачный; на кромке — мягкий переход по «белизне» с удалением белой каймы
rgba = Image.new("RGBA", (W, H))
out = rgba.load()
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        if bg[y * W + x]:
            out[x, y] = (r, g, b, 0)
            continue
        a = 255
        if near_bg(x, y):
            d = 255 - min(r, g, b)
            a = max(0, min(255, int(d * 255 / 60)))
            if 0 < a < 255:
                k = a / 255
                r, g, b = (max(0, min(255, int((c - (1 - k) * 255) / k))) for c in (r, g, b))
        out[x, y] = (r, g, b, a)

# 3. Надпись: тёмные малонасыщенные пиксели ниже волос → чистая заливка с альфой по яркости.


def is_text_pixel(r, g, b, y):
    return y >= TEXT_TOP and max(r, g, b) - min(r, g, b) < 28 and min(r, g, b) < 215


def recolor(target_rgb):
    img = rgba.copy()
    p = img.load()
    for y in range(TEXT_TOP, H):
        for x in range(W):
            r, g, b, a = p[x, y]
            if a == 0:
                continue
            if is_text_pixel(r, g, b, y):
                lum = (r + g + b) / 3
                ink = max(0.0, min(1.0, (215 - lum) / (215 - 70)))
                p[x, y] = (*target_rgb, int(a * ink))
    return img


dark = recolor((51, 51, 51))
light = recolor((247, 241, 232))


def crop(img, box=None):
    bbox = box or img.getbbox()
    pad = 8
    return img.crop((max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(W, bbox[2] + pad), min(H, bbox[3] + pad)))


bbox = rgba.getbbox()
crop(dark, bbox).save(OUT / "safia-logo.png", optimize=True)
crop(light, bbox).save(OUT / "safia-logo-light.png", optimize=True)

# Девочка отдельно (без надписи): обрезаем над буквой «S» и мягко растворяем низ футболки
GIRL_BOTTOM = TEXT_TOP + 8
FADE = 46
girl = rgba.copy().crop((0, 0, W, GIRL_BOTTOM))
gp = girl.load()
for y in range(GIRL_BOTTOM - FADE, GIRL_BOTTOM):
    k = (GIRL_BOTTOM - y) / FADE
    for x in range(W):
        r, g, b, a = gp[x, y]
        if a:
            gp[x, y] = (r, g, b, int(a * k * k))
crop(girl).save(OUT / "safia-girl.png", optimize=True)

print("bbox", bbox, "text_top", TEXT_TOP, "->", OUT)
