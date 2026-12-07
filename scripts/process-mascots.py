#!/usr/bin/env python3
"""
AENZORIA 1.5.2 — Script oficial de recorte 5x4, limpieza alpha sin recuadros
y calibracion de coordenadas de parpadeo para los sprites de la Mascota.

Uso:
  1) Normalizar y limpiar los sprites existentes en public/assets/mascots/poses:
       python3 scripts/process-mascots.py --normalize

  2) Recortar dos hojas oficiales 5x4 (20 poses c/u) con transparencia PNG real:
       python3 scripts/process-mascots.py --sheet1 hoja1.png --sheet2 hoja2.png

Requiere ImageMagick (`convert`) o Pillow (`PIL`). Usa unicamente stdlib + `convert`
cuando PIL no esta instalado para garantizar compatibilidad en cualquier entorno.
"""

from __future__ import annotations

import argparse
import glob
import json
import math
import os
import struct
import subprocess
import sys
import zlib
from collections import deque
from typing import Dict, List, Optional, Tuple

TARGET_SIZE = 360
SAFE_CONTENT_BOX = 286  # ~10.3% de margen transparente por lado para evitar recorte al animar

SET1_IDS = [
    "idle", "wave", "sleep", "heart", "proud",
    "music", "peek", "stretch", "gaming", "controller",
    "surprised", "playful", "butterfly", "celebrate", "box",
    "blanket", "run", "laptop", "crown", "sad",
]

SET2_IDS = [
    "pawsup", "wink_heart", "deep_sleep", "dj", "box_surprise",
    "crown_glow", "starhug", "scarf", "puppy_hearts", "hoodie_wave",
    "cool", "cup", "curious", "sleep_heart", "read_idea",
    "celebrate_stars", "astronaut", "hacker", "backpack", "moon",
]

# 4 hojas oficiales adicionales: 5x4 (20) + 6x4 (24) + 5x5 (25) + 6x5 (30) = 99 poses
SET3_IDS = [
    "s3_sit", "s3_wave", "s3_hoodie_blue", "s3_cloud_sleep", "s3_star_hug",
    "s3_music", "s3_vr_holo", "s3_peek", "s3_crown_happy", "s3_box_uwu",
    "s3_astronaut", "s3_heart", "s3_read_book", "s3_yawn_stretch", "s3_butterfly",
    "s3_gamer_pro", "s3_raincoat", "s3_run_fast", "s3_happy_hearts", "s3_night_moon",
]

SET4_IDS = [
    "s4_king_cyan", "s4_music_side", "s4_cup", "s4_hoodie_dark", "s4_curious", "s4_wink_patita",
    "s4_cloud_nap", "s4_belly_sleep", "s4_pixel_glasses", "s4_bright_star", "s4_astronaut_planets", "s4_moon_crescent",
    "s4_laptop_idea", "s4_angel_halo", "s4_box_surprise", "s4_vr_holo", "s4_pink_bow", "s4_cute_eyes",
    "s4_black_cap", "s4_purple_hoodie", "s4_big_heart", "s4_sunset_city", "s4_peek_edge", "s4_dash_fast",
]

SET5_IDS = [
    "s5_emperor", "s5_astronaut_wave", "s5_cup_heart", "s5_dj", "s5_cloud_kitten",
    "s5_angel_star", "s5_cool_pixels", "s5_hoodie_think", "s5_wink_z", "s5_box_hearts",
    "s5_gamer_focus", "s5_nap_kitten", "s5_bow_heart", "s5_bat_devil", "s5_ninja_blue",
    "s5_wizard", "s5_angel_float", "s5_mecha", "s5_bubble", "s5_penguin_hug",
    "s5_peek_cute", "s5_read_idea", "s5_yarn", "s5_winter_beanie", "s5_night_moon",
]

SET6_IDS = [
    "s6_king_cushion", "s6_music", "s6_box", "s6_dino_pajama", "s6_cloud_sleep", "s6_cool_gold",
    "s6_angel_star", "s6_ninja_katana", "s6_astronaut_rocket", "s6_witch_broom", "s6_penguin_hug", "s6_mermaid",
    "s6_magic_book", "s6_bubble_tea", "s6_vr_holo", "s6_bow_heart", "s6_blanket_kitten", "s6_dj_sit",
    "s6_christmas", "s6_rain_boba", "s6_bat_heart", "s6_jar_lights", "s6_superhero", "s6_flower_crown",
    "s6_soccer", "s6_lying_happy", "s6_tablet", "s6_winter_scarf", "s6_glasses_backpack", "s6_moon_sleep",
]

ROUNDED_SCENE_IDS = {
    "moon",
    "s3_night_moon",
    "s4_sunset_city",
    "s5_night_moon",
    "s6_moon_sleep",
}

SINGLE_OPEN_EYE_POSES = {
    "wave", "wink_heart", "hoodie_wave", "idea",
    "s3_wave", "s4_black_cap",
}
TWO_OPEN_EYE_POSES = {
    "idle", "peek", "surprised", "box", "laptop", "butterfly", "sad",
    "pawsup", "box_surprise", "curious", "puppy_hearts", "read_idea",
    "astronaut", "hacker",
    "s3_sit", "s3_peek", "s3_astronaut", "s3_read_book", "s3_gamer_pro",
    "s4_curious", "s4_astronaut_planets", "s4_laptop_idea", "s4_cute_eyes", "s4_peek_edge",
    "s5_gamer_focus", "s5_ninja_blue", "s5_wizard", "s5_bubble", "s5_peek_cute", "s5_read_idea",
    "s6_king_cushion", "s6_magic_book", "s6_jar_lights", "s6_flower_crown", "s6_soccer", "s6_glasses_backpack",
}


def read_rgba_via_convert(path: str) -> Tuple[int, int, bytearray]:
    wh = subprocess.check_output(
        ["identify", "-format", "%w %h", path]
    ).decode().strip().split()
    w, h = int(wh[0]), int(wh[1])
    raw = subprocess.check_output(
        ["convert", path, "-alpha", "on", "-depth", "8", "rgba:-"]
    )
    return w, h, bytearray(raw)


def write_rgba_png(path: str, w: int, h: int, rgba: bytes) -> None:
    """Write an 8-bit RGBA PNG directly with stdlib zlib (zero dependencies)."""
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", crc)

    raw_rows = bytearray()
    stride = w * 4
    for y in range(h):
        raw_rows.append(0)  # Filter type 0
        raw_rows.extend(rgba[y * stride:(y + 1) * stride])

    ihdr = struct.pack("!IIBBBBB", w, h, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), 9)
    png_bytes = b"".join([
        b"\x89PNG\r\n\x1a\n",
        chunk(b"IHDR", ihdr),
        chunk(b"IDAT", idat),
        chunk(b"IEND", b""),
    ])
    with open(path, "wb") as fh:
        fh.write(png_bytes)


def flood_remove_exterior(w: int, h: int, buf: bytearray) -> None:
    """Flood-fill exterior white/dark background from all 4 edges."""
    n = w * h
    bg = bytearray(n)
    q = deque()

    # Sample border opaque pixels to decide dominant exterior tone
    border_vals: List[Tuple[int, int, int]] = []
    for x in range(0, w, max(1, w // 12)):
        for y in (0, h - 1):
            i = (y * w + x) * 4
            if buf[i + 3] > 30:
                border_vals.append((buf[i], buf[i + 1], buf[i + 2]))
    for y in range(0, h, max(1, h // 12)):
        for x in (0, w - 1):
            i = (y * w + x) * 4
            if buf[i + 3] > 30:
                border_vals.append((buf[i], buf[i + 1], buf[i + 2]))

    is_dark_bg = False
    if border_vals:
        avg_luma = sum(0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in border_vals) / len(border_vals)
        is_dark_bg = avg_luma < 68

    def is_bg_pixel(idx: int) -> bool:
        i = idx * 4
        a = buf[i + 3]
        if a < 22:
            return True
        r, g, b = buf[i], buf[i + 1], buf[i + 2]
        mn, mx = min(r, g, b), max(r, g, b)
        if is_dark_bg:
            return mx <= 46 and (mx - mn) <= 28
        return mn >= 224 and (mx - mn) <= 28

    def try_seed(idx: int) -> None:
        if not bg[idx] and is_bg_pixel(idx):
            bg[idx] = 1
            q.append(idx)

    for x in range(w):
        try_seed(x)
        try_seed((h - 1) * w + x)
    for y in range(h):
        try_seed(y * w)
        try_seed(y * w + w - 1)

    while q:
        idx = q.popleft()
        x, y = idx % w, idx // w
        if x > 0:
            try_seed(idx - 1)
        if x < w - 1:
            try_seed(idx + 1)
        if y > 0:
            try_seed(idx - w)
        if y < h - 1:
            try_seed(idx + w)

    for idx in range(n):
        if bg[idx]:
            buf[idx * 4 + 3] = 0


def decontaminate_edge_halo(w: int, h: int, buf: bytearray) -> None:
    """Strip white/gray anti-alias fringe & low-alpha ground haze so dark capsules look clean."""
    n = w * h
    for idx in range(n):
        i = idx * 4
        r, g, b, a = buf[i], buf[i + 1], buf[i + 2], buf[i + 3]
        if a == 0:
            continue
        mn, mx = min(r, g, b), max(r, g, b)
        # Drop near-invisible white ground shadow fuzz
        if a < 36 and mn > 205 and (mx - mn) < 35:
            buf[i + 3] = 0
            continue
        # Semi-transparent white edge pixels -> un-premultiply white (255,255,255) matte
        if a < 245:
            af = max(0.08, a / 255.0)
            nr = max(0, min(255, round((r - (1.0 - af) * 255.0) / af)))
            ng = max(0, min(255, round((g - (1.0 - af) * 255.0) / af)))
            nb = max(0, min(255, round((b - (1.0 - af) * 255.0) / af)))
            buf[i], buf[i + 1], buf[i + 2] = nr, ng, nb
            # Slightly tighten soft white outer halo near transparent edge
            if a < 110 and mn > 220 and (mx - mn) < 24:
                buf[i + 3] = max(0, int(a * 0.45))


def clean_stray_border_fragments(w: int, h: int, buf: bytearray, pid: str) -> None:
    """Remove clipped neighbor-cell slivers without removing real props (stars, hearts, Zzz)."""
    vis = bytearray(w * h)
    comps = []
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if vis[idx] or buf[idx * 4 + 3] <= 12:
                continue
            q = deque([idx])
            vis[idx] = 1
            pts = []
            x0 = x1 = x
            y0 = y1 = y
            while q:
                c = q.popleft()
                pts.append(c)
                cx, cy = c % w, c // w
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not vis[ni] and buf[ni * 4 + 3] > 12:
                            vis[ni] = 1
                            q.append(ni)
            comps.append((len(pts), x0, y0, x1, y1, pts))

    if len(comps) <= 1:
        return

    comps.sort(key=lambda item: item[0], reverse=True)
    main_area, main_x0, main_y0, main_x1, main_y1, _ = comps[0]

    for area, x0, y0, x1, y1, pts in comps[1:]:
        cw = x1 - x0 + 1
        ch = y1 - y0 + 1
        remove = False
        # Any disconnected neighbor fragment flush against the cell cut border
        touches_top = y0 <= 2 and y1 < main_y0 + 18
        touches_bottom = y1 >= h - 3 and y0 > main_y1 - 18
        touches_left = x0 <= 2 and x1 < main_x0 + 12
        touches_right = x1 >= w - 3 and x0 > main_x1 - 12
        if (touches_top or touches_bottom or touches_left or touches_right) and area < main_area * 0.45:
            remove = True
        # Clipped neighbor slice hugging outer edge (e.g. heart.png left sliver)
        if (x0 <= 18 or x1 >= w - 19) and ch > cw * 2.1 and x1 < main_x0:
            remove = True
        # Thin horizontal line streak above/below sprite (e.g. stretch.png top bar)
        if ch <= 8 and cw >= 36 and (y1 < main_y0 - 4 or y0 > main_y1 + 4):
            remove = True
        # Tiny single-pixel specks
        if area <= 6:
            remove = True
        if pid == "heart" and x0 <= 22 and x1 <= 45 and y0 >= 230:
            remove = True
        if remove:
            for c in pts:
                buf[c * 4 + 3] = 0


def clean_moon_scene(w: int, h: int, buf: bytearray) -> None:
    """Keep only the main rounded night/sunset scene while removing any stray neighbor edge sliver."""
    vis = bytearray(w * h)
    comps = []
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if vis[idx] or buf[idx * 4 + 3] <= 24:
                continue
            q = deque([idx])
            vis[idx] = 1
            pts = []
            while q:
                c = q.popleft()
                pts.append(c)
                cx, cy = c % w, c // w
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not vis[ni] and buf[ni * 4 + 3] > 24:
                            vis[ni] = 1
                            q.append(ni)
            comps.append((len(pts), pts))

    if len(comps) > 1:
        comps.sort(key=lambda item: item[0], reverse=True)
        main_area = comps[0][0]
        for area, pts in comps[1:]:
            if area < main_area * 0.35:
                for c in pts:
                    buf[c * 4 + 3] = 0

    xs = [x for y in range(h) for x in range(w) if buf[(y * w + x) * 4 + 3] > 24]
    ys = [y for y in range(h) for x in range(w) if buf[(y * w + x) * 4 + 3] > 24]
    if not xs or not ys:
        return
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    sw = max(1, x1 - x0 + 1)
    sh = max(1, y1 - y0 + 1)
    rad = min(sw, sh) * 0.16

    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = (y * w + x) * 4
            if buf[i + 3] == 0:
                continue
            dx = max(0.0, (x0 + rad) - x, x - (x1 - rad))
            dy = max(0.0, (y0 + rad) - y, y - (y1 - rad))
            dist = math.hypot(dx, dy)
            if dist > rad:
                fade = max(0.0, 1.0 - (dist - rad) / 2.2)
                buf[i + 3] = int(buf[i + 3] * fade)
            rel_y = (y - y0) / sh
            if rel_y > 0.87 and min(buf[i], buf[i + 1], buf[i + 2]) > 215:
                t = max(0.0, min(1.0, (0.98 - rel_y) / 0.11))
                buf[i + 3] = int(buf[i + 3] * t)


def reframe_centered_padded(src_path: str, tmp_out: str) -> None:
    """Trim transparent bounds and fit smoothly inside SAFE_CONTENT_BOX centered in TARGET_SIZE."""
    subprocess.check_call([
        "convert", src_path,
        "-trim", "+repage",
        "-resize", f"{SAFE_CONTENT_BOX}x{SAFE_CONTENT_BOX}>",
        "-background", "none",
        "-gravity", "center",
        "-extent", f"{TARGET_SIZE}x{TARGET_SIZE}",
        tmp_out,
    ])


def measure_open_eyes(pid: str, buf: bytearray, w: int = TARGET_SIZE, h: int = TARGET_SIZE) -> List[Dict[str, float]]:
    """Measure exact pixel bounding boxes of open cyan eyes inside the dark visor."""
    if pid not in SINGLE_OPEN_EYE_POSES and pid not in TWO_OPEN_EYE_POSES:
        return []

    visor = [[False] * w for _ in range(h)]
    for y in range(45, h - 35):
        for x in range(35, w - 35):
            i = (y * w + x) * 4
            r, g, b, a = buf[i], buf[i + 1], buf[i + 2], buf[i + 3]
            if a > 200 and max(r, g, b) < 52:
                visor[y][x] = True

    def surrounded_by_visor(x: int, y: int) -> bool:
        hits = 0
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            for d in range(2, 34, 2):
                nx, ny = x + dx * d, y + dy * d
                if 0 <= nx < w and 0 <= ny < h and visor[ny][nx]:
                    hits += 1
                    break
        return hits >= 3

    visited = [[False] * w for _ in range(h)]
    candidates: List[Tuple[int, int, int, int, int]] = []
    for y in range(60, h - 45):
        for x in range(45, w - 45):
            if visited[y][x]:
                continue
            i = (y * w + x) * 4
            r, g, b, a = buf[i], buf[i + 1], buf[i + 2], buf[i + 3]
            if a > 200 and b > 175 and g > 125 and (b - r > 35 or (g > 210 and b > 235)):
                if not surrounded_by_visor(x, y):
                    continue
                q = deque([(x, y)])
                visited[y][x] = True
                pts = []
                while q:
                    cx, cy = q.popleft()
                    pts.append((cx, cy))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 35 <= nx < w - 35 and 55 <= ny < h - 40 and not visited[ny][nx]:
                                j = (ny * w + nx) * 4
                                nr, ng, nb, na = buf[j], buf[j + 1], buf[j + 2], buf[j + 3]
                                if na > 200 and nb > 165 and ng > 115 and (nb - nr > 28 or (ng > 200 and nb > 225)):
                                    visited[ny][nx] = True
                                    q.append((nx, ny))
                if len(pts) >= 55:
                    xs = [p[0] for p in pts]
                    ys = [p[1] for p in pts]
                    minx, maxx = min(xs), max(xs)
                    miny, maxy = min(ys), max(ys)
                    wp = maxx - minx + 1
                    hp = maxy - miny + 1
                    if wp <= 68 and hp <= 74 and hp >= wp * 0.72:
                        candidates.append((len(pts), minx, miny, maxx, maxy))

    candidates.sort(key=lambda c: c[0], reverse=True)
    needed = 1 if pid in SINGLE_OPEN_EYE_POSES else 2
    picked: List[Tuple[int, int, int, int, int]] = []
    for cand in candidates:
        cx_c = (cand[1] + cand[3]) / 2.0
        if all(abs(cx_c - (p[1] + p[3]) / 2.0) > 26 for p in picked):
            picked.append(cand)
        if len(picked) == needed:
            break

    picked.sort(key=lambda c: c[1])
    out: List[Dict[str, float]] = []
    for _, x0, y0, x1, y1 in picked:
        out.append({
            "cx": round(((x0 + x1) / 2.0) / w * 100.0, 2),
            "cy": round(((y0 + y1) / 2.0) / h * 100.0, 2),
            "w": round((x1 - x0 + 1) / w * 100.0, 2),
            "h": round((y1 - y0 + 1) / h * 100.0, 2),
        })
    return out


def slice_grid_sheet_adaptive(
    sheet_path: str,
    ids: List[str],
    cols: int,
    rows: int,
    out_dir: str,
) -> None:
    """Slice a cols x rows sprite sheet by finding sheet-wide row/col valleys first, then refining per-cell."""
    sw, sh, buf = read_rgba_via_convert(sheet_path)
    os.makedirs(out_dir, exist_ok=True)

    global_row_ink = [0] * sh
    global_col_ink = [0] * sw
    for y in range(sh):
        base = y * sw * 4
        rc = 0
        for x in range(sw):
            i = base + x * 4
            if min(buf[i], buf[i + 1], buf[i + 2]) < 240 and buf[i + 3] > 20:
                global_col_ink[x] += 1
                rc += 1
        global_row_ink[y] = rc

    global_xs = [0]
    for c in range(1, cols):
        nom = int(round(sw * c / cols))
        lo = max(global_xs[-1] + 90, nom - 65)
        hi = min(sw - 90, nom + 66)
        best_x = min(range(lo, hi), key=lambda kx: sum(global_col_ink[max(0, kx - 2):min(sw, kx + 3)]))
        global_xs.append(best_x)
    global_xs.append(sw)

    global_ys = [0]
    for r in range(1, rows):
        nom = int(round(sh * r / rows))
        lo = max(global_ys[-1] + 90, nom - 80)
        hi = min(sh - 90, nom + 81)
        best_y = min(range(lo, hi), key=lambda ky: sum(global_row_ink[max(0, ky - 2):min(sh, ky + 3)]))
        global_ys.append(best_y)
    global_ys.append(sh)

    def col_ink_in_band(x: int, y0: int, y1: int) -> int:
        cnt = 0
        for y in range(max(0, y0), min(sh, y1)):
            i = (y * sw + x) * 4
            if min(buf[i], buf[i + 1], buf[i + 2]) < 242 and buf[i + 3] > 20:
                cnt += 1
        return cnt

    def row_ink_in_band(y: int, x0: int, x1: int) -> int:
        cnt = 0
        for x in range(max(0, x0), min(sw, x1)):
            i = (y * sw + x) * 4
            if min(buf[i], buf[i + 1], buf[i + 2]) < 242 and buf[i + 3] > 20:
                cnt += 1
        return cnt

    for idx, pid in enumerate(ids):
        r, c = divmod(idx, cols)
        base_x0, base_x1 = global_xs[c], global_xs[c + 1]
        base_y0, base_y1 = global_ys[r], global_ys[r + 1]

        x0 = 0 if c == 0 else min(
            range(max(0, base_x0 - 52), min(sw, base_x0 + 53)),
            key=lambda kx: col_ink_in_band(kx, base_y0 + 12, base_y1 - 12),
        )
        x1 = sw if c == cols - 1 else min(
            range(max(0, base_x1 - 52), min(sw, base_x1 + 53)),
            key=lambda kx: col_ink_in_band(kx, base_y0 + 12, base_y1 - 12),
        )
        y0 = 0 if r == 0 else min(
            range(max(0, base_y0 - 48), min(sh, base_y0 + 49)),
            key=lambda ky: row_ink_in_band(ky, x0 + 12, x1 - 12),
        )
        y1 = sh if r == rows - 1 else min(
            range(max(0, base_y1 - 48), min(sh, base_y1 + 49)),
            key=lambda ky: row_ink_in_band(ky, x0 + 12, x1 - 12),
        )
        if pid == "s5_penguin_hug":
            y1 = max(y1, min(sh, 874))
        elif pid == "s5_night_moon":
            y0 = max(y0, 876)

        cw = max(20, x1 - x0)
        ch = max(20, y1 - y0)
        dest = os.path.join(out_dir, f"{pid}.png")
        subprocess.check_call([
            "convert", sheet_path,
            "-crop", f"{cw}x{ch}+{x0}+{y0}", "+repage",
            dest,
        ])


def process_directory(poses_dir: str, only_ids: Optional[set] = None) -> Dict[str, List[Dict[str, float]]]:
    eye_map: Dict[str, List[Dict[str, float]]] = {}
    files = sorted(glob.glob(os.path.join(poses_dir, "*.png")))
    for path in files:
        pid = os.path.splitext(os.path.basename(path))[0]
        if only_ids is not None and pid not in only_ids:
            continue
        w, h, buf = read_rgba_via_convert(path)
        flood_remove_exterior(w, h, buf)
        if pid in ROUNDED_SCENE_IDS:
            clean_moon_scene(w, h, buf)
        else:
            clean_stray_border_fragments(w, h, buf, pid)
            decontaminate_edge_halo(w, h, buf)
        write_rgba_png(path, w, h, bytes(buf))
        reframe_centered_padded(path, path)
        _, _, final_buf = read_rgba_via_convert(path)
        eyes = measure_open_eyes(pid, final_buf, TARGET_SIZE, TARGET_SIZE)
        if eyes:
            eye_map[pid] = eyes
    return eye_map


def main() -> int:
    parser = argparse.ArgumentParser(description="Procesador transparente de sprites AENZORIA")
    parser.add_argument("--poses-dir", default="public/assets/mascots/poses")
    parser.add_argument("--sheet1", help="Hoja 5x4 Set 1 (20 poses)")
    parser.add_argument("--sheet2", help="Hoja 5x4 Set 2 (20 poses)")
    parser.add_argument("--official-4sheets", action="store_true", help="Extrae las 4 hojas oficiales (20+24+25+30 = 99 poses)")
    parser.add_argument("--normalize", action="store_true", help="Limpia y centra las poses existentes")
    parser.add_argument("--json-eyes", action="store_true", help="Imprime mapa JSON de parpadeo calibrado")
    args = parser.parse_args()

    only_ids: Optional[set] = None
    if args.sheet1:
        slice_grid_sheet_adaptive(args.sheet1, SET1_IDS, 5, 4, args.poses_dir)
    if args.sheet2:
        slice_grid_sheet_adaptive(args.sheet2, SET2_IDS, 5, 4, args.poses_dir)
    if args.official_4sheets:
        slice_grid_sheet_adaptive("public/assets/aistudio/image_32fbfed0.png", SET3_IDS, 5, 4, args.poses_dir)
        slice_grid_sheet_adaptive("public/assets/aistudio/image_b62b1b3b.png", SET4_IDS, 6, 4, args.poses_dir)
        slice_grid_sheet_adaptive("public/assets/aistudio/image_38ed46f9.png", SET5_IDS, 5, 5, args.poses_dir)
        slice_grid_sheet_adaptive("public/assets/aistudio/image_bab38793.png", SET6_IDS, 6, 5, args.poses_dir)
        only_ids = set(SET3_IDS + SET4_IDS + SET5_IDS + SET6_IDS)

    eye_map = process_directory(args.poses_dir, only_ids=only_ids)
    if args.json_eyes:
        print(json.dumps(eye_map, indent=2))
    else:
        print(f"Procesadas {len(only_ids) if only_ids else len(glob.glob(os.path.join(args.poses_dir, '*.png')))} poses limpias en {args.poses_dir}.")
        print(f"Ojos calibrados para {len(eye_map)} poses.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
