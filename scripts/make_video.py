"""Genera el video promocional de AENZORIA con capturas reales de la app.

Uso:
    python scripts/make_video.py

Salida:
    docs/assets/aenzoria-demo.mp4

Capturas: scripts/demo-shots (paginas de la app) y docs/assets/novedades (Ajustes v1.5.2).
Requiere Pillow, numpy, ffmpeg en PATH y edge-tts para la voz neuronal.
Si edge-tts no está disponible usa la voz Helena de Windows vía SAPI (pywin32).
"""

from __future__ import annotations

import math
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "assets" / "aenzoria-demo.mp4"
SHOTS = ROOT / "scripts" / "demo-shots"
SETTINGS = ROOT / "docs" / "assets" / "novedades"
MASCOTS = ROOT / "public" / "assets" / "mascots" / "poses"
ICONO = ROOT / "public" / "assets" / "aenzoria_icono.png"

W, H = 1280, 720
FPS = 30
XFADE = 0.6
SR = 44100

VOICE = "es-CL-CatalinaNeural"
RATE = "+10%"

FONT_REG = next(p for p in ("C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf") if Path(p).exists())
FONT_BOLD = next(p for p in ("C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf") if Path(p).exists())

SCENES = [
    {
        "kind": "title",
        "min_dur": 3.4,
        "narr": "AENZORIA. Tu escritorio, con vida propia.",
    },
    {
        "img": SHOTS / "notch.webp",
        "kicker": "NOTCH COMPACTO",
        "title": "Vive en tu muesca",
        "sub": "Reloj, mascota y progreso de un vistazo.",
        "narr": "Vive en la muesca.",
        "bias": 0.5,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "widgets.webp",
        "kicker": "WIDGETS",
        "title": "Tu día, en vivo",
        "sub": "Batería, clima, enfoque y agenda sin abrir nada.",
        "narr": "Widgets en vivo: batería, clima y agenda.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "chat.webp",
        "kicker": "ASK AENZORIA",
        "title": "Habla. Pide. Listo.",
        "sub": "Gemini entiende y actúa en Windows.",
        "narr": "Pregunta y Gemini actúa en Windows.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "pomodoro.webp",
        "kicker": "POMODORO",
        "title": "Enfoque profundo",
        "sub": "Ciclos, descansos y auto-inicio.",
        "narr": "Pomodoro con foco profundo.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "agua.webp",
        "kicker": "AGUA",
        "title": "Hidratación al día",
        "sub": "Meta diaria y recordatorios.",
        "narr": "Hidratación al día.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "estante.webp",
        "kicker": "ESTANTE",
        "title": "Archivos y portapapeles",
        "sub": "Arrastra, guarda y recupera al instante.",
        "narr": "Tu estante de archivos y portapapeles.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "tareas.webp",
        "kicker": "TAREAS",
        "title": "Nada se te olvida",
        "sub": "Recordatorios y Google Calendar.",
        "narr": "Tareas y Google Calendar, en un solo lugar.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SHOTS / "agenda.webp",
        "kicker": "AGENDA",
        "title": "Todo tu día, ordenado",
        "sub": "Calendario, avisos y tarjetas de hoy.",
        "narr": "Tu agenda y tarjetas de hoy.",
        "bias": 0.0,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-general.webp",
        "new": True,
        "kicker": "AJUSTES · GENERAL",
        "title": "A tu manera",
        "sub": "Escala, inicio con Windows y nombre del asistente.",
        "narr": "Nuevos Ajustes estilo iOS 27 Glass.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-apariencia.webp",
        "new": True,
        "kicker": "AJUSTES · APARIENCIA",
        "title": "Estilo iOS 27 Glass",
        "sub": "Notch Classic o Floating, con acentos neón.",
        "narr": "Notch Classic o Floating, a tu gusto.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-mascota.webp",
        "new": True,
        "kicker": "AJUSTES · MASCOTA",
        "title": "Un gatito con personalidad",
        "sub": "Modo automático, pose fija y reacciones.",
        "narr": "Personaliza a tu mascota.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-musica-letras.webp",
        "new": True,
        "kicker": "AJUSTES · MÚSICA Y LETRAS",
        "title": "Letras al ritmo",
        "sub": "Sincronización con Spotify y Windows Media.",
        "narr": "Letras sincronizadas con Spotify.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-hud.webp",
        "new": True,
        "kicker": "AJUSTES · HUD Y AVISOS",
        "title": "Todo bajo control",
        "sub": "Volumen, brillo, batería e idioma.",
        "narr": "Volumen, brillo y batería bajo control.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "img": SETTINGS / "ajustes-actualizaciones.webp",
        "new": True,
        "kicker": "AJUSTES · ACTUALIZACIONES",
        "title": "Siempre al día",
        "sub": "Canal oficial y búsqueda de updates.",
        "narr": "Actualizaciones automáticas.",
        "bias": 0.35,
        "min_dur": 2.6,
    },
    {
        "kind": "mascots",
        "min_dur": 2.8,
        "narr": "Once poses, mil reacciones.",
    },
    {
        "kind": "cta",
        "min_dur": 3.4,
        "narr": "Gratis, de código abierto y para Windows.",
    },
    {
        "kind": "logo",
        "min_dur": 3.0,
        "narr": "AENZORIA. Descárgala ahora.",
    },
]


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def fit_font(text: str, size: int, bold: bool, max_width: int) -> ImageFont.FreeTypeFont:
    f = font(size, bold)
    while size > 18:
        bbox = f.getbbox(text)
        if bbox[2] - bbox[0] <= max_width:
            break
        size -= 1
        f = font(size, bold)
    return f


def draw_spaced(d, xy, text, f, fill, gap=2.0) -> float:
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=f, fill=fill)
        x += d.textlength(ch, font=f) + gap
    return x


def gradient_bg(tint: str = "purple") -> Image.Image:
    img = Image.new("RGBA", (W, H), (7, 7, 11, 255))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    if tint == "cyan":
        a, b = (56, 189, 248, 120), (124, 92, 255, 75)
    elif tint == "amber":
        a, b = (245, 166, 35, 105), (124, 92, 255, 80)
    else:
        a, b = (124, 92, 255, 120), (56, 189, 248, 90)
    d.ellipse((-300, -460, 940, 520), fill=a)
    d.ellipse((780, -280, 1600, 560), fill=b)
    d.ellipse((-220, 440, 760, 1020), fill=(124, 92, 255, 48))
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    for x in range(0, W, 46):
        for y in range(0, H, 46):
            d.ellipse((x, y, x + 2, y + 2), fill=(255, 255, 255, 9))
    return img


def particles(img: Image.Image, points):
    d = ImageDraw.Draw(img)
    for x, y, r in points:
        d.ellipse((x - r, y - r, x + r, y + r), fill=(200, 190, 255, 110))
    return img


def paste_rgba(img, source: Image.Image, size, xy):
    m = source.copy()
    m.thumbnail((size, size), Image.Resampling.LANCZOS)
    img.alpha_composite(m, xy)


def paste_mascot(img, name, size, xy):
    p = MASCOTS / f"{name}.png"
    if p.exists():
        paste_rgba(img, Image.open(p).convert("RGBA"), size, xy)


def paste_logo(img, size, xy):
    if ICONO.exists():
        paste_rgba(img, Image.open(ICONO).convert("RGBA"), size, xy)


def cover(im: Image.Image, bias: float = 0.5) -> Image.Image:
    """Escala y recorta la imagen para llenar 1280x720 (bias 0=arriba, 1=abajo)."""
    im = im.convert("RGB")
    scale = max(W / im.width, H / im.height)
    nw, nh = round(im.width * scale), round(im.height * scale)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - W) // 2
    top = round((nh - H) * min(1.0, max(0.0, bias)))
    return im.crop((left, top, left + W, top + H))


def brand(img: Image.Image, d: ImageDraw.ImageDraw):
    logo = Image.open(ICONO).convert("RGBA") if ICONO.exists() else None
    if logo is not None:
        logo.thumbnail((26, 26), Image.Resampling.LANCZOS)
        img.alpha_composite(logo, (64, 38))
    draw_spaced(d, (98, 42), "AENZORIA", font(13, True), (255, 255, 255, 200), 2.4)
    txt = "v1.5.2"
    f = font(13, True)
    bb = d.textbbox((0, 0), txt, font=f)
    d.text((W - 64 - (bb[2] - bb[0]), 42), txt, font=f, fill=(255, 255, 255, 120))


def caption_overlay(kicker: str, title: str, sub: str, new: bool = False) -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    scrim_h = 224
    scrim = Image.new("RGBA", (W, scrim_h), (0, 0, 0, 0))
    ds = ImageDraw.Draw(scrim)
    for y in range(scrim_h):
        alpha = int(240 * (y / (scrim_h - 1)) ** 1.45)
        ds.line([(0, y), (W, y)], fill=(4, 4, 9, alpha))
    ov.alpha_composite(scrim, (0, H - scrim_h))
    d = ImageDraw.Draw(ov)
    brand(ov, d)
    d.rounded_rectangle((64, H - 170, 64 + 48, H - 166), radius=2, fill=(56, 189, 248, 255))
    kx = draw_spaced(d, (64, H - 158), kicker.upper(), font(12, True), (125, 211, 252, 255), 2.2)
    if new:
        label = "NUEVO v1.5.2"
        f = font(11, True)
        tw = d.textlength(label, font=f)
        x0 = kx + 8
        d.rounded_rectangle((x0, H - 163, x0 + tw + 20, H - 145), radius=9,
                            fill=(56, 189, 248, 235))
        d.text((x0 + 10, H - 160), label, font=f, fill=(3, 11, 22, 255))
    tf = fit_font(title, 38, True, W - 128)
    d.text((64, H - 132), title, font=tf, fill=(255, 255, 255, 255))
    d.text((64, H - 78), sub, font=font(16), fill=(190, 191, 205, 255))
    return ov


def title_bg() -> Image.Image:
    img = gradient_bg()
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dg = ImageDraw.Draw(glow)
    dg.ellipse((820, 160, 1300, 660), fill=(124, 92, 255, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    img = Image.alpha_composite(img, glow)
    particles(img, [(180, 140, 3), (260, 560, 2), (1120, 120, 3), (1040, 620, 2), (700, 70, 2)])
    paste_mascot(img, "wave", 400, (800, 170))
    return img


def title_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    brand(ov, d)
    d.text((108, 196), "AENZORIA", font=font(94, True), fill=(255, 255, 255, 255))
    d.text((114, 318), "Tu escritorio, con vida propia.", font=font(30), fill=(201, 184, 255, 255))
    d.text((116, 372), "Dynamic Island · Música real · Productividad · Gemini",
           font=font(18), fill=(148, 163, 184, 255))
    pill = (116, 436, 480, 494)
    d.rounded_rectangle(pill, radius=18, fill=(124, 92, 255, 64), outline=(124, 92, 255, 190), width=2)
    label = "v1.5.2  ·  Windows 10/11"
    f = font(18, True)
    bb = d.textbbox((0, 0), label, font=f)
    d.text((116 + (pill[2] - 116 - (bb[2] - bb[0])) // 2, 452), label, font=f, fill=(255, 255, 255, 255))
    return ov


def mascots_bg() -> Image.Image:
    img = gradient_bg()
    names = ["idle", "music", "gaming", "idea", "heart", "curious", "laptop", "playful", "surprised", "wave"]
    d = ImageDraw.Draw(img)
    card_w, card_h = 200, 168
    gap = 22
    x0 = (W - (5 * card_w + 4 * gap)) // 2
    y0 = 126
    for i, name in enumerate(names):
        col, row = i % 5, i // 5
        x, y = x0 + col * (card_w + gap), y0 + row * (card_h + 18)
        d.rounded_rectangle((x, y, x + card_w, y + card_h), radius=22,
                            fill=(255, 255, 255, 7), outline=(255, 255, 255, 16), width=1)
        paste_mascot(img, name, 118, (x + (card_w - 118) // 2, y + 14))
        d = ImageDraw.Draw(img)
        bb = d.textbbox((0, 0), name, font=font(13))
        d.text((x + (card_w - (bb[2] - bb[0])) // 2, y + 138), name, font=font(13), fill=(139, 143, 152, 255))
    return img


def mascots_overlay() -> Image.Image:
    return caption_overlay("La mascota", "Once poses, mil reacciones",
                           "Reacciona a la música, el enfoque y tus conversaciones.")


def cta_bg() -> Image.Image:
    img = gradient_bg()
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dg = ImageDraw.Draw(glow)
    dg.ellipse((40, 180, 520, 700), fill=(124, 92, 255, 100))
    glow = glow.filter(ImageFilter.GaussianBlur(80))
    img = Image.alpha_composite(img, glow)
    paste_mascot(img, "heart", 300, (140, 260))
    return img


def cta_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    brand(ov, d)
    d.text((470, 214), "Descarga AENZORIA", font=font(52, True), fill=(255, 255, 255, 255))
    d.text((474, 296), "Gratis · Windows 10/11 (64-bit)", font=font(22), fill=(196, 181, 253, 255))
    d.rounded_rectangle((470, 368, 1104, 440), radius=20,
                        fill=(124, 92, 255, 70), outline=(56, 189, 248, 190), width=2)
    d.text((496, 386), "crt2026.github.io/AENZORIA", font=font(25, True), fill=(255, 255, 255, 255))
    d.text((474, 468), "Código abierto: github.com/Crt2026/AENZORIA", font=font(18), fill=(148, 163, 184, 255))
    return ov


def logo_bg() -> Image.Image:
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    cx, cy = W // 2, H // 2 - 40
    for r, a in [(150, 90), (212, 60), (274, 35)]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(124, 92, 255, a), width=2)
        d.ellipse((cx - r + 3, cy - r + 3, cx + r - 3, cy + r - 3), outline=(56, 189, 248, a // 2), width=1)
    paste_logo(img, 236, (cx - 118, cy - 128))
    return img


def logo_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    brand(ov, d)
    f = font(58, True)
    label = "AENZORIA"
    bb = d.textbbox((0, 0), label, font=f)
    d.text(((W - (bb[2] - bb[0])) // 2, H // 2 + 106), label, font=f, fill=(255, 255, 255, 255))
    f2 = font(19)
    sub = "Tu asistente flotante para Windows"
    bb2 = d.textbbox((0, 0), sub, font=f2)
    d.text(((W - (bb2[2] - bb2[0])) // 2, H // 2 + 182), sub, font=f2, fill=(201, 184, 255, 255))
    return ov


# ---------------------------------------------------------------------------
# Audio
# ---------------------------------------------------------------------------

def edge_tts_line(text: str, out_mp3: Path):
    subprocess.run(
        [sys.executable, "-m", "edge_tts", "--voice", VOICE, f"--rate={RATE}",
         "--text", text, "--write-media", str(out_mp3)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90,
    )


def decode_pcm(path: Path) -> np.ndarray:
    wav = path.with_suffix(".wav")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(path), "-ar", str(SR), "-ac", "1",
         "-c:a", "pcm_s16le", str(wav)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    with wave.open(str(wav), "rb") as w:
        raw = w.readframes(w.getnframes())
    return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0


def trim_silence(pcm: np.ndarray, keep: float = 0.05) -> np.ndarray:
    """Recorta el silencio inicial y final de una locucion."""
    if pcm.size == 0:
        return pcm
    idx = np.nonzero(np.abs(pcm) > 0.006)[0]
    if idx.size == 0:
        return pcm
    a = max(0, int(idx[0]) - int(keep * SR))
    b = min(int(pcm.size), int(idx[-1]) + int(keep * SR))
    return pcm[a:b]


def sapi_lines(tmp: Path, texts: list[str]) -> list[np.ndarray]:
    import win32com.client

    voice = win32com.client.Dispatch("SAPI.SpVoice")
    for token in voice.GetVoices():
        desc = token.GetDescription()
        if "Spanish" in desc or "Helena" in desc:
            voice.Voice = token
            break
    voice.Rate = 3

    lines = []
    for i, text in enumerate(texts):
        p = tmp / f"sapi{i}.wav"
        stream = win32com.client.Dispatch("SAPI.SpFileStream")
        stream.Open(str(p), 3, False)
        voice.AudioOutputStream = stream
        voice.Speak(text, 0)
        stream.Close()
        lines.append(decode_pcm(p))
    return lines


def make_lines(tmp: Path, texts: list[str]) -> list[np.ndarray]:
    try:
        lines = []
        for i, text in enumerate(texts):
            mp3 = tmp / f"tts{i}.mp3"
            edge_tts_line(text, mp3)
            pcm = trim_silence(decode_pcm(mp3))
            if len(pcm) < SR * 0.25:
                raise RuntimeError("audio vacio")
            lines.append(pcm)
        print(f"[voz] edge-tts ({VOICE})")
        return lines
    except Exception as exc:
        print(f"[voz] edge-tts no disponible ({exc}); usando SAPI")
        return sapi_lines(tmp, texts)


def make_music(duration: float) -> np.ndarray:
    """Pad ambiental + arpegio suave + bajo, sintetizado con numpy."""
    n = int(duration * SR)
    audio = np.zeros(n, dtype=np.float64)
    chords = [
        (220.00, [220.00, 261.63, 329.63]),  # Am
        (174.61, [174.61, 220.00, 261.63]),  # F
        (261.63, [261.63, 329.63, 392.00]),  # C
        (196.00, [196.00, 246.94, 293.66]),  # G
    ]
    bar = 4.0
    bars = int(math.ceil(duration / bar))

    for b in range(bars):
        start = b * bar
        length = min(bar, duration - start)
        if length <= 0:
            break
        count = int(length * SR)
        t = np.arange(count) / SR
        root, notes = chords[b % len(chords)]
        env = np.minimum(1.0, t / 1.1) * np.minimum(1.0, (length - t) / 1.1)
        env = np.clip(env, 0.0, 1.0)

        pad = np.zeros(count, dtype=np.float64)
        for f in notes:
            pad += np.sin(2 * np.pi * f * t)
            pad += 0.55 * np.sin(2 * np.pi * (f * 1.003) * t + 0.4)
            pad += 0.22 * np.sin(2 * np.pi * (f * 2) * t)
        pad *= 0.035 * env

        bass = 0.10 * np.sin(2 * np.pi * (root / 2) * t) * env

        seg = pad + bass
        # arpegio de corcheas con eco
        step = 0.25
        steps = int(length / step)
        for k in range(steps):
            f = notes[k % len(notes)] * 2
            dur = 0.55
            m = min(int(dur * SR), count - int(k * step * SR))
            if m <= 0:
                continue
            tt = np.arange(m) / SR
            tone = 0.045 * np.sin(2 * np.pi * f * tt) * np.exp(-tt * 7.5)
            pos = int(k * step * SR)
            seg[pos:pos + m] += tone
            echo = pos + int(0.27 * SR)
            if echo < count:
                m2 = min(m, count - echo)
                seg[echo:echo + m2] += 0.35 * tone[:m2]

        audio[int(start * SR):int(start * SR) + count] += seg

    audio = np.tanh(audio * 1.6) * 0.55
    fade = min(int(1.6 * SR), n // 4)
    if fade:
        audio[:fade] *= np.linspace(0, 1, fade)
        audio[-fade:] *= np.linspace(1, 0, fade)
    peak = float(np.abs(audio).max())
    if peak > 0:
        audio *= 0.55 / peak
    return audio.astype(np.float32)


def write_wav(path: Path, data: np.ndarray):
    data = np.clip(data, -1.0, 1.0)
    pcm = (data * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def build_voice(tmp: Path, lines: list[np.ndarray], starts: list[float], total: float) -> Path:
    track = np.zeros(int((total + 0.1) * SR), dtype=np.float32)
    for pcm, start in zip(lines, starts):
        peak = float(np.abs(pcm).max()) or 1.0
        pcm = (pcm / peak) * 0.82
        fade = min(int(0.012 * SR), len(pcm) // 2)
        if fade:
            pcm[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
            pcm[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
        pos = int(start * SR)
        end = min(len(track), pos + len(pcm))
        if end > pos:
            track[pos:end] += pcm[:end - pos]
    track = np.tanh(track * 1.05) * 0.95
    out = tmp / "voice.wav"
    write_wav(out, track)
    return out


# ---------------------------------------------------------------------------
# Render
# ---------------------------------------------------------------------------

def build_scene_images(tmp: Path):
    bgs, ovs = [], []
    for i, sc in enumerate(SCENES):
        kind = sc.get("kind", "shot")
        if kind == "title":
            bg, ov = title_bg(), title_overlay()
        elif kind == "mascots":
            bg, ov = mascots_bg(), mascots_overlay()
        elif kind == "cta":
            bg, ov = cta_bg(), cta_overlay()
        elif kind == "logo":
            bg, ov = logo_bg(), logo_overlay()
        else:
            im = Image.open(sc["img"]).convert("RGB")
            bg = cover(im, sc.get("bias", 0.5)).convert("RGBA")
            shade = Image.new("RGBA", (W, H), (4, 4, 10, 22))
            bg = Image.alpha_composite(bg, shade)
            ov = caption_overlay(sc["kicker"], sc["title"], sc["sub"], bool(sc.get("new")))

        bg_path = tmp / f"bg{i:02d}.png"
        ov_path = tmp / f"ov{i:02d}.png"
        bg.convert("RGB").save(bg_path)
        ov.save(ov_path)
        bgs.append(bg_path)
        ovs.append(ov_path)
    return bgs, ovs


def main():
    tmp = Path(tempfile.mkdtemp(prefix="aenzoria_video_"))
    try:
        print("[1/4] Generando voz...")
        lines = make_lines(tmp, [sc["narr"] for sc in SCENES])

        for sc, pcm in zip(SCENES, lines):
            speech = len(pcm) / SR
            sc["dur"] = round(max(sc["min_dur"], speech + 0.75), 2)
            print(f"      {sc.get('title') or sc.get('kind'):32} {sc['dur']:5.2f}s")

        starts = [0.0]
        for dur in [sc["dur"] for sc in SCENES[:-1]]:
            starts.append(round(starts[-1] + dur - XFADE, 3))
        total = round(starts[-1] + SCENES[-1]["dur"], 3)
        print(f"[2/4] Duracion: {total:.1f}s ({len(SCENES)} escenas)")

        bgs, ovs = build_scene_images(tmp)
        voice_wav = build_voice(tmp, lines, [s + 0.3 for s in starts], total)
        music_wav = tmp / "music.wav"
        write_wav(music_wav, make_music(total + 1.0))

        print("[3/4] Renderizando video...")
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
        for i, sc in enumerate(SCENES):
            dur = f"{sc['dur']:.3f}"
            cmd += ["-loop", "1", "-framerate", str(FPS), "-t", dur, "-i", str(bgs[i])]
            cmd += ["-loop", "1", "-framerate", str(FPS), "-t", dur, "-i", str(ovs[i])]

        music_idx = 2 * len(SCENES)
        voice_idx = music_idx + 1
        cmd += ["-i", str(music_wav), "-i", str(voice_wav)]

        filters = []
        for i, sc in enumerate(SCENES):
            frames = max(1, int(round(sc["dur"] * FPS)))
            if i % 2 == 0:
                z = f"1+0.05*on/{frames}"
            else:
                z = f"1.05-0.05*on/{frames}"
            filters.append(
                f"[{2*i}:v]scale=1920:1080:flags=lanczos,"
                f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                f"d=1:s={W}x{H}:fps={FPS},trim=duration={sc['dur']:.3f},setpts=PTS-STARTPTS[z{i}]"
            )
            filters.append(f"[z{i}][{2*i+1}:v]overlay=0:0:format=auto[s{i}]")

        prev = "s0"
        for i in range(1, len(SCENES)):
            nxt = f"x{i}"
            filters.append(
                f"[{prev}][s{i}]xfade=transition=fade:duration={XFADE}:"
                f"offset={starts[i]:.3f}[{nxt}]"
            )
            prev = nxt
        filters.append(f"[{prev}]fade=t=in:st=0:d=0.4,fade=t=out:st={total-0.7:.3f}:d=0.7[vout]")
        filters.append(
            f"[{music_idx}:a]atrim=0:{total:.3f},volume=0.24,"
            f"afade=t=in:st=0:d=1.5,afade=t=out:st={max(0.0, total-3.0):.3f}:d=3.0[mus]"
        )
        filters.append(f"[{voice_idx}:a]atrim=0:{total:.3f},volume=1.0[voice]")
        filters.append("[mus][voice]amix=inputs=2:duration=first:normalize=0[aout]")

        cmd += ["-filter_complex", ";".join(filters), "-map", "[vout]", "-map", "[aout]"]
        cmd += [
            "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "slow", "-crf", "22",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "144k",
            "-movflags", "+faststart", str(OUT),
        ]
        OUT.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(cmd, check=True)
        print(f"[4/4] OK: {OUT} ({OUT.stat().st_size / 1024 / 1024:.1f} MB, {total:.1f}s)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
