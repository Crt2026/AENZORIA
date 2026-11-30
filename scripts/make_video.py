"""Genera un video corto de demostración de AENZORIA con Pillow + ffmpeg.

Uso:
    python scripts/make_video.py

Salida:
    docs/assets/aenzoria-demo.mp4
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "assets" / "aenzoria-demo.mp4"
MASCOTS = ROOT / "public" / "assets" / "mascots" / "poses"
ICONO = ROOT / "public" / "assets" / "aenzoria_icono.png"

W, H = 1280, 720
FPS = 30
SCENE_SEC = 3.0
TRANSITION = 0.5

FONT_REG = "C:/Windows/Fonts/arial.ttf"
FONT_BOLD = "C:/Windows/Fonts/arialbd.ttf"


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def gradient_bg() -> Image.Image:
    img = Image.new("RGBA", (W, H), (7, 7, 11, 255))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    d.ellipse((-260, -420, 900, 480), fill=(124, 92, 255, 105))
    d.ellipse((760, -260, 1560, 520), fill=(56, 189, 248, 80))
    d.ellipse((-200, 420, 700, 980), fill=(124, 92, 255, 45))
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    for y in range(H):
        a = int(18 * (y / H))
        d.line((0, y, W, y), fill=(0, 0, 0, a))
    return img


def center_text(d: ImageDraw.ImageDraw, y: int, text: str, f, fill, spacing=0):
    box = d.textbbox((0, 0), text, font=f)
    x = (W - (box[2] - box[0])) // 2
    d.text((x, y), text, font=f, fill=fill, spacing=spacing)


def paste_logo(img: Image.Image, size: int, xy: tuple[int, int]):
    if not ICONO.exists():
        return
    logo = Image.open(ICONO).convert("RGBA")
    logo.thumbnail((size, size), Image.Resampling.LANCZOS)
    img.alpha_composite(logo, xy)


def paste_mascot(img: Image.Image, name: str, size: int, xy: tuple[int, int]):
    p = MASCOTS / f"{name}.png"
    if not p.exists():
        return
    m = Image.open(p).convert("RGBA")
    m.thumbnail((size, size), Image.Resampling.LANCZOS)
    img.alpha_composite(m, xy)


def ring(d: ImageDraw.ImageDraw, cx: int, cy: int, r: int, pct: float, color):
    d.arc((cx - r, cy - r, cx + r, cy + r), 0, 360, fill=(255, 255, 255, 38), width=5)
    d.arc((cx - r, cy - r, cx + r, cy + r), -90, -90 + 360 * pct, fill=color, width=5)


def notch(img: Image.Image, expanded: bool = False):
    d = ImageDraw.Draw(img)
    if expanded:
        box = (300, 44, 980, 400)
        d.rounded_rectangle(box, radius=34, fill=(17, 18, 26, 250), outline=(124, 92, 255, 150), width=2)
        d.rounded_rectangle((306, 50, 974, 394), radius=30, outline=(56, 189, 248, 70), width=1)
    else:
        box = (470, 28, 810, 108)
        d.rounded_rectangle(box, radius=40, fill=(11, 11, 15, 255), outline=(255, 255, 255, 22), width=1)
    paste_mascot(img, "idle", 52, (box[0] + 14, box[1] + (10 if not expanded else 14)))
    d.text((box[0] + 78, box[1] + 22), "14:32", font=font(30, True), fill=(255, 255, 255, 255))
    d.text((box[0] + 80, box[1] + 56), "AENZORIA", font=font(12), fill=(139, 143, 152, 255))
    ring(d, box[2] - 42, box[1] + 40, 20, 0.72, (124, 92, 255, 255))


def scene_title() -> Image.Image:
    img = gradient_bg()
    paste_mascot(img, "wave", 360, (820, 180))
    d = ImageDraw.Draw(img)
    d.text((120, 210), "AENZORIA", font=font(88, True), fill=(255, 255, 255, 255))
    d.text((126, 318), "Tu asistente flotante para Windows", font=font(30), fill=(196, 181, 253, 255))
    d.text((126, 372), "Dynamic Island · Música real · Productividad · Gemini", font=font(20), fill=(148, 163, 184, 255))
    d.rounded_rectangle((126, 440, 430, 494), radius=18, fill=(124, 92, 255, 60), outline=(124, 92, 255, 170), width=2)
    center_rect_text(d, (126, 440, 430, 494), "v1.5.2  ·  Windows 10/11", font(18, True), (255, 255, 255, 255))
    return img


def center_rect_text(d, box, text, f, fill):
    bb = d.textbbox((0, 0), text, font=f)
    x = box[0] + (box[2] - box[0] - (bb[2] - bb[0])) // 2
    y = box[1] + (box[3] - box[1] - (bb[3] - bb[1])) // 2 - bb[1]
    d.text((x, y), text, font=f, fill=fill)


def scene_compact() -> Image.Image:
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((40, 150, 1240, 660), radius=30, fill=(255, 255, 255, 6), outline=(255, 255, 255, 16), width=1)
    d.text((70, 178), "ESCRITORIO", font=font(14, True), fill=(113, 113, 122, 255))
    for i, (x, y, c) in enumerate([(90, 240, (124, 92, 255)), (190, 240, (56, 189, 248)), (290, 240, (245, 166, 35))]):
        d.rounded_rectangle((x, y, x + 62, y + 62), radius=16, fill=(*c, 70), outline=(*c, 180), width=2)
    notch(img)
    center_text(d, 500, "Píldora compacta", font(36, True), (255, 255, 255, 255))
    center_text(d, 556, "Gatito · reloj HH:MM · anillo de progreso", font(20), (167, 139, 250, 255))
    center_text(d, 596, "Pasa el mouse o haz clic para expandir", font(16), (113, 113, 122, 255))
    return img


def scene_music() -> Image.Image:
    img = gradient_bg()
    notch(img, expanded=True)
    d = ImageDraw.Draw(img)
    # album art
    d.rounded_rectangle((330, 128, 470, 268), radius=18, fill=(124, 92, 255, 200))
    d.rounded_rectangle((344, 142, 456, 254), radius=12, fill=(56, 189, 248, 150))
    d.ellipse((376, 174, 424, 222), fill=(11, 11, 15, 255))
    d.text((492, 140), "Midnight City", font=font(28, True), fill=(255, 255, 255, 255))
    d.text((492, 180), "M83 · Hurry Up, We're Dreaming", font=font(17), fill=(161, 161, 170, 255))
    # progress
    d.rounded_rectangle((492, 226, 920, 234), radius=4, fill=(255, 255, 255, 30))
    d.rounded_rectangle((492, 226, 745, 234), radius=4, fill=(124, 92, 255, 255))
    d.ellipse((739, 222, 751, 238), fill=(255, 255, 255, 255))
    d.text((492, 248), "2:14", font=font(13), fill=(139, 143, 152, 255))
    d.text((888, 248), "4:03", font=font(13), fill=(139, 143, 152, 255))
    # controls
    for cx, label in [(560, "|<"), (650, "||"), (740, ">|")]:
        d.ellipse((cx - 26, 300, cx + 26, 352), fill=(255, 255, 255, 18))
        d.text((cx - 12, 311), label, font=font(20, True), fill=(255, 255, 255, 255))
    # lyrics
    d.text((492, 286), "The city lights are calling", font=font(15), fill=(125, 211, 252, 255))
    d.text((330, 320), "Letras sincronizadas LRCLIB", font=font(14), fill=(113, 113, 122, 255))
    center_text(d, 560, "Música real: SMTC + Spotify Web API", font(30, True), (255, 255, 255, 255))
    center_text(d, 612, "Carátula, artista, progreso en vivo y controles", font(18), (167, 139, 250, 255))
    return img


def scene_productivity() -> Image.Image:
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    cards = [
        (150, "TO-DO", "3 tareas", "Completar diseño\nEnviar correo\nLlamar a mamá", (124, 92, 255)),
        (480, "POMODORO", "25:00", "Enfoque profundo\nSesión 2 de 4", (245, 166, 35)),
        (810, "AGUA", "1.5 / 2.0 L", "6 de 8 vasos\nTe faltan 2", (56, 189, 248)),
    ]
    for x, title, big, body, c in cards:
        d.rounded_rectangle((x, 170, x + 320, 480), radius=26, fill=(20, 21, 30, 245), outline=(*c, 140), width=2)
        d.text((x + 24, 196), title, font=font(16, True), fill=(*c, 255))
        d.text((x + 24, 236), big, font=font(40, True), fill=(255, 255, 255, 255))
        d.multiline_text((x + 24, 310), body, font=font(16), fill=(161, 161, 170, 255), spacing=10)
    center_text(d, 540, "Productividad integrada", font(34, True), (255, 255, 255, 255))
    center_text(d, 600, "Tareas · Pomodoro · Hidratación · Shelf de archivos", font(18), (167, 139, 250, 255))
    return img


def scene_chat() -> Image.Image:
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((250, 140, 1030, 500), radius=30, fill=(17, 18, 26, 245), outline=(124, 92, 255, 120), width=2)
    d.text((290, 168), "ASK AENZORIA", font=font(15, True), fill=(125, 211, 252, 255))
    # user bubble
    d.rounded_rectangle((430, 220, 990, 288), radius=18, fill=(43, 34, 87, 255))
    d.text((458, 238), "Abre Spotify y pon música para concentrarme", font=font(18), fill=(201, 184, 255, 255))
    # ai bubble
    d.rounded_rectangle((290, 310, 880, 420), radius=18, fill=(27, 27, 36, 255))
    d.text((318, 328), "AENZORIA", font=font(14, True), fill=(124, 92, 255, 255))
    d.multiline_text((318, 356), "Listo. Reproduciendo tu playlist de enfoque.\nTambién puedes pedirme clima, tareas o abrir apps.", font=font(17), fill=(228, 228, 231, 255), spacing=6)
    center_text(d, 550, "Gemini + comandos reales de Windows", font(32, True), (255, 255, 255, 255))
    center_text(d, 606, "Escribe o habla: calculadora, navegador, Google, YouTube, Spotify", font(17), (167, 139, 250, 255))
    return img


def scene_cta() -> Image.Image:
    img = gradient_bg()
    paste_mascot(img, "heart", 300, (140, 210))
    d = ImageDraw.Draw(img)
    d.text((470, 232), "Descarga AENZORIA", font=font(52, True), fill=(255, 255, 255, 255))
    d.text((474, 310), "Gratis · Windows 10/11 (64-bit)", font=font(22), fill=(196, 181, 253, 255))
    d.rounded_rectangle((474, 380, 1080, 446), radius=20, fill=(124, 92, 255, 70), outline=(56, 189, 248, 170), width=2)
    d.text((500, 398), "crt2026.github.io/AENZORIA", font=font(24, True), fill=(255, 255, 255, 255))
    d.text((474, 476), "Código abierto: github.com/Crt2026/AENZORIA", font=font(18), fill=(148, 163, 184, 255))
    return img


def main():
    scenes = [scene_title(), scene_compact(), scene_music(), scene_productivity(), scene_chat(), scene_cta()]
    tmp = Path(tempfile.mkdtemp(prefix="aenzoria_video_"))
    try:
        frames = []
        for i, im in enumerate(scenes):
            p = tmp / f"scene{i}.png"
            im.convert("RGB").save(p, quality=95)
            frames.append(p)

        OUT.parent.mkdir(parents=True, exist_ok=True)
        cmd = ["ffmpeg", "-y"]
        for p in frames:
            cmd += ["-loop", "1", "-t", str(SCENE_SEC), "-i", str(p)]
        filters = []
        n = len(frames)
        for i in range(n):
            filters.append(
                f"[{i}:v]scale={W}:{H},setsar=1,fps={FPS},format=yuv420p,trim=duration={SCENE_SEC},setpts=PTS-STARTPTS[s{i}]"
            )
        prev = "s0"
        for i in range(1, n):
            out = f"x{i}"
            offset = round(i * (SCENE_SEC - TRANSITION), 3)
            filters.append(f"[{prev}][s{i}]xfade=transition=fade:duration={TRANSITION}:offset={offset}[{out}]")
            prev = out
        cmd += [
            "-filter_complex", ";".join(filters),
            "-map", f"[{prev}]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(OUT),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
        print(f"OK: {OUT} ({OUT.stat().st_size / 1024 / 1024:.1f} MB)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
