"""Genera el video promocional de AENZORIA (con movimiento, voz y música).

Uso:
    python scripts/make_video.py

Salida:
    docs/assets/aenzoria-demo.mp4

Requiere: Pillow, pywin32 (voz Helena de Windows vía SAPI) y ffmpeg en PATH.
"""
from __future__ import annotations

import math
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "assets" / "aenzoria-demo.mp4"
MASCOTS = ROOT / "public" / "assets" / "mascots" / "poses"
ICONO = ROOT / "public" / "assets" / "aenzoria_icono.png"

W, H = 1280, 720
FPS = 30
TRANSITION = 0.5
DURATIONS = [3.0, 2.5, 2.5, 3.2, 3.0, 3.0, 2.5, 3.5, 2.5]
N_SCENES = len(DURATIONS)
TOTAL_SEC = sum(DURATIONS) - (N_SCENES - 1) * TRANSITION  # ~21.7 s
STARTS = [sum(DURATIONS[:i]) - i * TRANSITION for i in range(N_SCENES)]

FONT_REG = "C:/Windows/Fonts/arial.ttf"
FONT_BOLD = "C:/Windows/Fonts/arialbd.ttf"

NARRATION = [
    "AENZORIA. Tu escritorio, con vida propia.",
    "Una píldora negra con reloj y anillo de progreso.",
    "Un toque y se abre en cristal y neón.",
    "Tu música real, con letras que siguen cada palabra.",
    "Tareas, Pomodoro y agua sin salir de la muesca.",
    "Pregunta a Gemini o controla Windows con tu voz.",
    "Once poses de un gatito que te acompaña.",
    "Gratis, de código abierto y hecho para ti.",
    "AENZORIA. Descárgala ahora.",
]


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def center_text(d, y, text, f, fill):
    bb = d.textbbox((0, 0), text, font=f)
    d.text(((W - (bb[2] - bb[0])) // 2, y), text, font=f, fill=fill)


def gradient_bg(tint: str = "purple") -> Image.Image:
    img = Image.new("RGBA", (W, H), (7, 7, 11, 255))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    if tint == "cyan":
        a, b = (56, 189, 248, 110), (124, 92, 255, 70)
    elif tint == "amber":
        a, b = (245, 166, 35, 100), (124, 92, 255, 75)
    else:
        a, b = (124, 92, 255, 110), (56, 189, 248, 85)
    d.ellipse((-260, -420, 900, 480), fill=a)
    d.ellipse((760, -260, 1560, 520), fill=b)
    d.ellipse((-200, 420, 700, 980), fill=(124, 92, 255, 45))
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    img = Image.alpha_composite(img, glow)
    # subtle dot grid
    d = ImageDraw.Draw(img)
    for x in range(0, W, 46):
        for y in range(0, H, 46):
            d.ellipse((x, y, x + 2, y + 2), fill=(255, 255, 255, 9))
    return img


def paste_mascot(img, name, size, xy):
    p = MASCOTS / f"{name}.png"
    if not p.exists():
        return
    m = Image.open(p).convert("RGBA")
    m.thumbnail((size, size), Image.Resampling.LANCZOS)
    img.alpha_composite(m, xy)


def paste_logo(img, size, xy):
    if not ICONO.exists():
        return
    m = Image.open(ICONO).convert("RGBA")
    m.thumbnail((size, size), Image.Resampling.LANCZOS)
    img.alpha_composite(m, xy)


def ring(d, cx, cy, r, pct, color, width=5):
    d.arc((cx-r, cy-r, cx+r, cy+r), 0, 360, fill=(255, 255, 255, 35), width=width)
    d.arc((cx-r, cy-r, cx+r, cy+r), -90, -90 + 360*pct, fill=color, width=width)


def notch(img, expanded=False, pct=0.72):
    d = ImageDraw.Draw(img)
    if expanded:
        box = (300, 40, 980, 394)
        d.rounded_rectangle(box, radius=34, fill=(17, 18, 26, 252), outline=(124, 92, 255, 160), width=2)
        d.rounded_rectangle((306, 46, 974, 388), radius=30, outline=(56, 189, 248, 80), width=1)
    else:
        box = (470, 26, 810, 106)
        d.rounded_rectangle(box, radius=40, fill=(11, 11, 15, 255), outline=(255, 255, 255, 24), width=1)
    paste_mascot(img, "idle", 52, (box[0]+14, box[1]+(10 if not expanded else 14)))
    d.text((box[0]+78, box[1]+20), "14:32", font=font(30, True), fill=(255, 255, 255, 255))
    d.text((box[0]+80, box[1]+54), "AENZORIA", font=font(12), fill=(139, 143, 152, 255))
    ring(d, box[2]-42, box[1]+40, 20, pct, (124, 92, 255, 255))


def scene_title():
    img = gradient_bg()
    # floating particles
    d = ImageDraw.Draw(img)
    for x, y, r in [(180,140,3),(260,560,2),(1120,130,3),(1050,620,2),(700,80,2),(940,540,3)]:
        d.ellipse((x-r,y-r,x+r,y+r), fill=(200,190,255,120))
    paste_mascot(img, "wave", 380, (790, 170))
    d = ImageDraw.Draw(img)
    d.text((110, 200), "AENZORIA", font=font(92, True), fill=(255,255,255,255))
    d.text((116, 316), "Tu asistente flotante para Windows", font=font(30), fill=(201,184,255,255))
    d.text((118, 368), "Dynamic Island · Música real · Productividad · Gemini", font=font(19), fill=(148,163,184,255))
    d.rounded_rectangle((118, 436, 442, 492), radius=18, fill=(124,92,255,60), outline=(124,92,255,180), width=2)
    bb = d.textbbox((0,0), "v1.5.2  ·  Windows 10/11", font=font(18, True))
    d.text((118 + (324-(bb[2]-bb[0]))//2, 452), "v1.5.2  ·  Windows 10/11", font=font(18, True), fill=(255,255,255,255))
    return img


def scene_compact():
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((40, 150, 1240, 660), radius=30, fill=(255,255,255,5), outline=(255,255,255,16), width=1)
    d.text((70, 176), "ESCRITORIO", font=font(14, True), fill=(113,113,122,255))
    for x, c in [(90,(124,92,255)),(190,(56,189,248)),(290,(245,166,35)),(390,(52,211,153))]:
        d.rounded_rectangle((x, 240, x+62, 302), radius=16, fill=(*c,70), outline=(*c,180), width=2)
    notch(img, pct=0.72)
    center_text(d, 500, "Píldora compacta", font(38, True), (255,255,255,255))
    center_text(d, 558, "Gatito · reloj HH:MM · anillo de progreso", font(20), (167,139,250,255))
    center_text(d, 600, "Hover o clic para expandir", font(16), (113,113,122,255))
    return img


def scene_expand():
    img = gradient_bg(tint="cyan")
    notch(img, expanded=True, pct=0.46)
    d = ImageDraw.Draw(img)
    # dock icons
    labels = ["M", "A", "T", "P", "A", "S", "A"]
    cols = [(124,92,255),(56,189,248),(245,166,35),(52,211,153),(56,189,248),(124,92,255),(244,114,182)]
    for i, (lab, c) in enumerate(zip(labels, cols)):
        x = 340 + i*86
        d.rounded_rectangle((x, 348, x+62, 410), radius=18, fill=(*c,55), outline=(*c,170), width=2)
        bb = d.textbbox((0,0), lab, font=font(22, True))
        d.text((x + (62-(bb[2]-bb[0]))//2, 362), lab, font=font(22, True), fill=(255,255,255,255))
    center_text(d, 470, "Se expande suavemente", font(34, True), (255,255,255,255))
    center_text(d, 526, "Tarjeta glassmorphism · borde neón morado/cian", font(18), (125,211,252,255))
    center_text(d, 568, "Dock clicable con 7 páginas", font(16), (113,113,122,255))
    return img


def scene_music():
    img = gradient_bg()
    notch(img, expanded=True, pct=0.55)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((330, 128, 470, 268), radius=18, fill=(124,92,255,210))
    d.rounded_rectangle((344, 142, 456, 254), radius=12, fill=(56,189,248,150))
    d.ellipse((376, 174, 424, 222), fill=(11,11,15,255))
    d.text((492, 138), "Midnight City", font=font(28, True), fill=(255,255,255,255))
    d.text((492, 178), "M83 · Hurry Up, We're Dreaming", font=font(16), fill=(161,161,170,255))
    d.rounded_rectangle((492, 226, 920, 234), radius=4, fill=(255,255,255,30))
    d.rounded_rectangle((492, 226, 745, 234), radius=4, fill=(124,92,255,255))
    d.ellipse((739, 222, 751, 238), fill=(255,255,255,255))
    d.text((492, 248), "2:14", font=font(13), fill=(139,143,152,255))
    d.text((888, 248), "4:03", font=font(13), fill=(139,143,152,255))
    for cx, lab in [(560,"|<"),(650,"||"),(740,">|")]:
        d.ellipse((cx-26,300,cx+26,352), fill=(255,255,255,18))
        bb = d.textbbox((0,0), lab, font=font(20, True))
        d.text((cx-(bb[2]-bb[0])//2, 311), lab, font=font(20, True), fill=(255,255,255,255))
    # waveform bars
    for i in range(18):
        h = 8 + int(16 * abs(math.sin(i*0.9)))
        x = 492 + i*24
        d.rounded_rectangle((x, 350-h, x+8, 350+h), radius=4, fill=(56,189,248,140))
    d.text((330, 320), "Letras LRCLIB sincronizadas", font=font(14), fill=(113,113,122,255))
    center_text(d, 560, "Música real: SMTC + Spotify Web API", font(30, True), (255,255,255,255))
    center_text(d, 612, "Carátula, progreso en vivo, controles y letras", font(18), (167,139,250,255))
    return img


def scene_productivity():
    img = gradient_bg(tint="amber")
    d = ImageDraw.Draw(img)
    cards = [
        (150,"TO-DO","3 tareas","[x] Diseño\n[ ] Correo\n[ ] Llamada",(124,92,255)),
        (480,"POMODORO","25:00","Enfoque profundo\nSesión 2 de 4",(245,166,35)),
        (810,"AGUA","1.5 / 2.0 L","6 de 8 vasos\nTe faltan 2",(56,189,248)),
    ]
    for x, title, big, body, c in cards:
        d.rounded_rectangle((x,170,x+320,480), radius=26, fill=(20,21,30,245), outline=(*c,150), width=2)
        d.text((x+24,196), title, font=font(16, True), fill=(*c,255))
        d.text((x+24,236), big, font=font(40, True), fill=(255,255,255,255))
        d.multiline_text((x+24,310), body, font=font(16), fill=(161,161,170,255), spacing=10)
        d.rounded_rectangle((x+24,440,x+296,448), radius=4, fill=(255,255,255,25))
        d.rounded_rectangle((x+24,440,x+24+int(272*{"TO-DO":.33,"POMODORO":.5,"AGUA":.75}[title]),448), radius=4, fill=(*c,255))
    center_text(d, 542, "Productividad integrada", font(34, True), (255,255,255,255))
    center_text(d, 600, "Tareas · Pomodoro · Hidratación · Shelf de archivos", font(18), (167,139,250,255))
    return img


def scene_chat():
    img = gradient_bg(tint="cyan")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((250,140,1030,500), radius=30, fill=(17,18,26,245), outline=(124,92,255,130), width=2)
    d.text((290,168), "ASK AENZORIA", font=font(15, True), fill=(125,211,252,255))
    d.rounded_rectangle((430,220,990,288), radius=18, fill=(43,34,87,255))
    d.text((458,238), "Abre Spotify y pon música para concentrarme", font=font(18), fill=(201,184,255,255))
    d.rounded_rectangle((290,310,880,424), radius=18, fill=(27,27,36,255))
    d.text((318,328), "AENZORIA", font=font(14, True), fill=(124,92,255,255))
    d.multiline_text((318,356), "Listo. Reproduciendo tu playlist de enfoque.\nTambién puedes pedirme clima, tareas o abrir apps.", font=font(17), fill=(228,228,231,255), spacing=6)
    # typing dots
    for i in range(3):
        d.ellipse((812+i*16, 396, 820+i*16, 404), fill=(125,211,252,200))
    center_text(d, 548, "Gemini + comandos reales de Windows", font(32, True), (255,255,255,255))
    center_text(d, 606, "Escribe o habla: calculadora, navegador, Google, YouTube", font(17), (167,139,250,255))
    return img


def scene_mascots():
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    names = ["idle","music","gaming","idea","heart","curious","laptop","playful","surprised","wave"]
    for i, name in enumerate(names):
        col, row = i % 5, i // 5
        x, y = 90 + col*224, 160 + row*220
        d.rounded_rectangle((x,y,x+196,y+190), radius=22, fill=(255,255,255,6), outline=(255,255,255,12), width=1)
        p = MASCOTS / f"{name}.png"
        if p.exists():
            m = Image.open(p).convert("RGBA")
            m.thumbnail((130,130), Image.Resampling.LANCZOS)
            img.alpha_composite(m, (x + (196-m.width)//2, y+14))
        d = ImageDraw.Draw(img)
        bb = d.textbbox((0,0), name, font=font(14))
        d.text((x + (196-(bb[2]-bb[0]))//2, y+158), name, font=font(14), fill=(139,143,152,255))
    d = ImageDraw.Draw(img)
    center_text(d, 626, "11 poses · reacciones en tiempo real", font(24, True), (255,255,255,255))
    return img


def scene_cta():
    img = gradient_bg()
    paste_mascot(img, "heart", 320, (120, 210))
    d = ImageDraw.Draw(img)
    d.text((460, 226), "Descarga AENZORIA", font=font(52, True), fill=(255,255,255,255))
    d.text((464, 306), "Gratis · Windows 10/11 (64-bit)", font=font(22), fill=(196,181,253,255))
    d.rounded_rectangle((464,380,1100,448), radius=20, fill=(124,92,255,70), outline=(56,189,248,180), width=2)
    d.text((490,398), "crt2026.github.io/AENZORIA", font=font(25, True), fill=(255,255,255,255))
    d.text((464,478), "Código abierto: github.com/Crt2026/AENZORIA", font=font(18), fill=(148,163,184,255))
    return img


def scene_logo():
    """Cierre con revelado de logo y anillos de neón."""
    img = gradient_bg()
    d = ImageDraw.Draw(img)
    cx, cy = W // 2, H // 2 - 30
    for r, a in [(150, 90), (210, 60), (270, 35)]:
        d.ellipse((cx-r, cy-r, cx+r, cy+r), outline=(124, 92, 255, a), width=2)
        d.ellipse((cx-r+3, cy-r+3, cx+r-3, cy+r-3), outline=(56, 189, 248, a//2), width=1)
    paste_logo(img, 250, (cx-125, cy-135))
    d = ImageDraw.Draw(img)
    center_text(d, cy+140, "AENZORIA", font(58, True), (255, 255, 255, 255))
    center_text(d, cy+214, "Tu asistente flotante para Windows", font(19), (201, 184, 255, 255))
    return img


def make_narration(tmp: Path) -> Path | None:
    """Genera narration.wav con las 8 frases ubicadas en sus tiempos (SAPI COM)."""
    try:
        import win32com.client
        voice = win32com.client.Dispatch("SAPI.SpVoice")
        for token in voice.GetVoices():
            desc = token.GetDescription()
            if "Spanish" in desc or "Helena" in desc:
                voice.Voice = token
                break
        voice.Rate = 3
        parts = []
        for i, text in enumerate(NARRATION):
            p = tmp / f"voice{i}.wav"
            stream = win32com.client.Dispatch("SAPI.SpFileStream")
            stream.Open(str(p), 3, False)  # SSFMCreateForWrite
            voice.AudioOutputStream = stream
            voice.Speak(text, 0)
            stream.Close()
            if p.exists():
                parts.append((i, p))
    except Exception as exc:
        print(f"[voz] No disponible: {exc}")
        return None
    if not parts:
        return None

    sr, sw = 22050, 2
    total = int(TOTAL_SEC * sr)
    buf = bytearray(b"\x00\x00" * total)
    for idx, p in parts:
        with wave.open(str(p), "rb") as w:
            raw = w.readframes(w.getnframes())
            rsr = w.getframerate()
        # convertir a 22050 Hz mono si hace falta
        samples = list(struct.unpack(f"<{len(raw)//2}h", raw))
        if rsr != sr:
            new_len = int(len(samples) * sr / rsr)
            samples = [samples[min(int(j*rsr/sr), len(samples)-1)] for j in range(new_len)]
        start = int(STARTS[idx] * sr)
        for j, s in enumerate(samples):
            pos = start + j
            if pos >= total:
                break
            # fade in/out corto para evitar clics
            env = min(1.0, j/300, (len(samples)-j)/300)
            val = max(-32768, min(32767, int(s * max(0.0, env) * 0.95)))
            struct.pack_into("<h", buf, pos*sw, val)
    out = tmp / "narration.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1); w.setsampwidth(sw); w.setframerate(sr)
        w.writeframes(bytes(buf))
    return out


def make_music(tmp: Path) -> Path:
    """Genera un pad ambiental suave con acordes."""
    sr, sw = 22050, 2
    total = int(TOTAL_SEC * sr)
    buf = bytearray(b"\x00\x00" * total)
    chords = [
        [220.0, 261.63, 329.63],   # Am
        [174.61, 220.0, 261.63],   # F
        [261.63, 329.63, 392.0],   # C
        [196.0, 246.94, 293.66],   # G
    ]
    bar = total / len(chords)
    for n in range(total):
        ci = min(int(n / bar), len(chords)-1)
        local = (n % int(bar)) / max(1, int(bar))
        env = min(1.0, local*8, (1-local)*8) * 0.16
        val = 0.0
        for f in chords[ci]:
            val += math.sin(2*math.pi*f*n/sr) + 0.25*math.sin(2*math.pi*2*f*n/sr)
        val = int(max(-1, min(1, val/3.4)) * env * 32767)
        struct.pack_into("<h", buf, n*sw, val)
    out = tmp / "music.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1); w.setsampwidth(sw); w.setframerate(sr)
        w.writeframes(bytes(buf))
    return out


def main():
    scenes = [scene_title(), scene_compact(), scene_expand(), scene_music(),
              scene_productivity(), scene_chat(), scene_mascots(), scene_cta(), scene_logo()]
    tmp = Path(tempfile.mkdtemp(prefix="aenzoria_video_"))
    try:
        frames = []
        for i, im in enumerate(scenes):
            p = tmp / f"scene{i}.png"
            im.convert("RGB").save(p)
            frames.append(p)

        narration = make_narration(tmp)
        music = make_music(tmp)

        OUT.parent.mkdir(parents=True, exist_ok=True)
        cmd = ["ffmpeg", "-y"]
        for p, dur in zip(frames, DURATIONS):
            cmd += ["-loop", "1", "-framerate", str(FPS), "-t", str(dur), "-i", str(p)]
        cmd += ["-i", str(music)]
        if narration:
            cmd += ["-i", str(narration)]

        filters = []
        for i in range(len(frames)):
            z = "1+0.0013*on" if i % 2 == 0 else "1.11-0.0013*on"
            filters.append(
                f"[{i}:v]scale=1536:864,zoompan=z='min(max({z},1),1.12)':"
                f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS},"
                f"trim=duration={DURATIONS[i]},setpts=PTS-STARTPTS[s{i}]"
            )
        transitions = ["fade", "slideleft", "fade", "wipeleft", "fade", "circleopen", "fade", "fade"]
        prev = "s0"
        for i in range(1, len(frames)):
            out = f"x{i}"
            offset = round(STARTS[i], 3)
            filters.append(
                f"[{prev}][s{i}]xfade=transition={transitions[i-1]}:"
                f"duration={TRANSITION}:offset={offset}[{out}]"
            )
            prev = out
        # audio: música + voz
        music_idx = len(frames)
        filters.append(f"[{music_idx}:a]atrim=0:{TOTAL_SEC},asetpts=PTS-STARTPTS[music]")
        if narration:
            nar_idx = music_idx + 1
            filters.append(f"[{nar_idx}:a]atrim=0:{TOTAL_SEC},asetpts=PTS-STARTPTS[voice]")
            filters.append("[music][voice]amix=inputs=2:duration=first:weights='0.35 1.0'[mixed]")
            amap = "[mixed]"
        else:
            amap = "[music]"

        cmd += ["-filter_complex", ";".join(filters), "-map", f"[{prev}]", "-map", amap]
        cmd += [
            "-c:v", "libx264", "-preset", "medium", "-crf", "19",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
            "-shortest", "-movflags", "+faststart", str(OUT),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
        print(f"OK: {OUT} ({OUT.stat().st_size/1024/1024:.1f} MB, {TOTAL_SEC}s)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
