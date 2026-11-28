# AENZORIA - asistente de IA flotante para Windows (Python + PySide6)
import re, html as _html, sys, os, json, math, time, base64, threading, webbrowser, subprocess, ctypes, hashlib, secrets, urllib.request, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from datetime import datetime, timedelta, timezone
import ctypes.wintypes
from PySide6.QtCore import Qt, QTimer, QPointF, QRectF, QSize, Signal, QObject, QVariantAnimation, QPropertyAnimation, QEasingCurve, QAbstractAnimation, QAbstractNativeEventFilter, QMimeData, QUrl
from PySide6.QtGui import QPainter, QColor, QPen, QBrush, QPolygonF, QAction, QCursor, QIcon, QPixmap, QPainterPath, QImage, QLinearGradient, QKeySequence
from PySide6.QtWidgets import (QApplication, QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton,
    QTextBrowser, QDialog, QTabWidget, QComboBox, QCheckBox, QFormLayout, QPlainTextEdit, QSystemTrayIcon,
    QMenu, QFileDialog, QSpinBox, QColorDialog, QListWidget, QListWidgetItem, QStackedWidget, QMessageBox, QSlider, QProgressBar, QGraphicsOpacityEffect, QAbstractItemView, QKeySequenceEdit, QGridLayout, QScrollArea, QFrame, QSizePolicy)
try: import psutil
except Exception: psutil = None
try:
    from ctypes import cast, POINTER
    from comtypes import CLSCTX_ALL
    from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume
except Exception: AudioUtilities = None
try: from dotenv import load_dotenv
except Exception: load_dotenv = None
try: import requests
except Exception: requests = None

CFG_DIR = os.path.join(os.path.expanduser("~"), ".aenzoria"); CFG = os.path.join(CFG_DIR, "config.json")
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
for env_path in (os.path.join(BASE_DIR, ".env"), os.path.join(CFG_DIR, ".env")):
    try:
        if load_dotenv and os.path.exists(env_path): load_dotenv(env_path, override=False)
    except Exception: pass
DEFAULT = {"provider": "Gemini", "keys": {"Gemini": "", "Claude": "", "OpenAI": "", "Otra": ""},
  "models": {"Gemini": "gemini-2.5-flash", "Claude": "claude-sonnet-4-20250514", "OpenAI": "gpt-4o-mini", "Otra": ""},
  "base_url": "https://api.openai.com/v1", "name": "AENZORIA", "tone": "Amable", "extra": "", "speak": False,
  "accent": "#7c5cff", "spotify_id": "", "spotify_secret": "", "spotify_tok": {}, "spotify_user": "", "sleep_min": 3,
  "pages": [{"id": k, "on": True} for k in ("music", "pomo", "water", "shelf", "tasks", "chat", "status")],
  "last_page": "music", "hover_open": True, "auto_close": True, "close_ms": 900, "hotkey": True, "hotkey_seq": "Ctrl+Alt+Space",
  "style": "Classic", "glass": True, "glass_level": 55, "glass_tint": 35, "anim_speed": "Normal", "motion_blur": False, "open_mode": "Hover",
  "page_icons": True, "pomo_state": {}, "music_source": "Sistema",
  "idle_eyes": True, "eco": False, "animate": True, "show_sys": True, "hud_on": True, "hud_sec": 2, "hud_volume": True,
  "hud_battery": True, "hud_net": True, "hud_usb": True, "hud_brightness": True, "low_batt": 20, "sys_alerts": True, "taskbar": True,
  "google_id": "", "google_secret": "", "google_tok": {}, "google_email": "", "google_name": "", "google_picture": "", "mail_alerts": True,
  "notch_scale": "115%", "minimal": False, "show_mascot": True, "show_clock": True, "sounds": True, "hide_fs": True,
  "monitor": 0, "pos": "Centro", "top_margin": 0, "opacity": 96, "now_playing": True,
  "ring_mode": "Auto", "ring_preview": "Auto",
  "pomo_work": 25, "pomo_break": 5, "pomo_long": 15, "pomo_auto": False, "pomo_cycles": 0,
  "water_on": True, "water_min": 60, "water_goal_l": 2.0, "water_bottle_ml": 500, "water_start": "08:00", "water_end": "17:00", "water_day": "", "water_ml": 0,
  "rest_on": False, "rest_min": 20,
  "toasts": True, "toast_sec": 5, "tasks": [], "task_remind_start": True, "task_remind_end": True, "task_snooze": 10, "week_start": "Lunes", "task_view": "Mes", "task_calendar_sync": False,
  "shelf": [], "mascot_size": 56, "eyes_follow": True, "autostart": False,
  "lyrics_on": True, "lyrics_offset": 0.3, "lyrics_cache": {},
  "notch_notifications": True, "message_preview": True, "today_page": True,
  "widgets": {"week": True, "water": True, "worldclock": False, "battery": True, "weather": False},
  "gemini_key": ""}
TONES = {"Amable": "cálida y cercana", "Divertida": "bromista y entretenida", "Profesional": "formal y precisa",
         "Directa": "breve y al grano", "Chilena": "informal, con modismos chilenos suaves"}

def _env_first(*names):
    for n in names:
        v = os.environ.get(n, "").strip()
        if v: return v
    return ""

def apply_env_defaults(c):
    c["google_id"] = c.get("google_id") or _env_first("GOOGLE_CLIENT_ID", "GOOGLE_ID")
    c["google_secret"] = c.get("google_secret") or _env_first("GOOGLE_CLIENT_SECRET", "GOOGLE_SECRET")
    c["spotify_id"] = c.get("spotify_id") or _env_first("SPOTIFY_CLIENT_ID", "SPOTIFY_ID")
    c["spotify_secret"] = c.get("spotify_secret") or _env_first("SPOTIFY_CLIENT_SECRET", "SPOTIFY_SECRET")
    gk = _env_first("GEMINI_API_KEY", "GOOGLE_GEMINI_API_KEY")
    if gk and not c.get("keys",{}).get("Gemini"):
        c.setdefault("keys",{})["Gemini"] = gk
    if c.get("gemini_key") and not c.get("keys",{}).get("Gemini"):
        c.setdefault("keys",{})["Gemini"] = c["gemini_key"]
    if c.get("keys",{}).get("Gemini"): c["gemini_key"] = c["keys"]["Gemini"]
    # migrations
    if "water_goal_l" not in c and c.get("water_goal"): c["water_goal_l"] = max(0.5, round(int(c.get("water_goal",8))*0.25,1))
    if "water_ml" not in c and c.get("water_n") is not None: c["water_ml"] = int(c.get("water_n",0)) * int(c.get("water_bottle_ml",500))
    return c

def http_json(url, method="GET", headers=None, body=None, data=None, timeout=30):
    hdrs = dict(headers or {})
    payload = None
    if body is not None:
        payload = json.dumps(body).encode("utf-8"); hdrs.setdefault("Content-Type", "application/json")
    elif data is not None:
        if isinstance(data, (dict, list, tuple)):
            payload = urllib.parse.urlencode(data).encode("utf-8")
        elif isinstance(data, str):
            payload = data.encode("utf-8")
        else:
            payload = data
        hdrs.setdefault("Content-Type", "application/x-www-form-urlencoded")
    req = urllib.request.Request(url, payload, hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            ct = (r.headers.get("Content-Type") or "").lower()
            if "application/json" in ct or (raw[:1] in b"[{" and raw.strip()):
                return json.loads(raw.decode("utf-8", "ignore") or "null")
            return raw.decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "ignore")
        try: detail = json.loads(raw)
        except Exception: detail = raw
        raise RuntimeError(f"HTTP {e.code}: {detail}") from e

def clamp(v,a,b): return a if v<a else b if v>b else v

def fmt_mmss(ms):
    ms=max(0,int(ms)); s=ms//1000; m,s=divmod(s,60); return f"{m}:{s:02d}"

def fmt_neg_remaining(ms_left):
    ms_left=max(0,int(ms_left)); s=ms_left//1000; m,s=divmod(s,60); return f"-{m}:{s:02d}"

def load():
    try: c = json.load(open(CFG, encoding="utf-8"))
    except Exception: c = {}
    d = json.loads(json.dumps(DEFAULT))
    for k, v in c.items():
        if isinstance(v, dict) and isinstance(d.get(k), dict):
            dd = dict(d[k]); dd.update(v); d[k]=dd
        else: d[k] = v
    # ensure page ids exist
    have={p.get('id') for p in d.get('pages',[]) if isinstance(p,dict)}
    for pid in ('music','pomo','water','shelf','tasks','chat','status'):
        if pid not in have: d['pages'].append({'id':pid,'on':True})
    return apply_env_defaults(d)
def save(c):
    os.makedirs(CFG_DIR, exist_ok=True); json.dump(c, open(CFG, "w", encoding="utf-8"), indent=2, ensure_ascii=False)

# ---------- IA ----------
def system_prompt(c):
    return (f"Eres {c['name']}, una asistente de escritorio en el PC del usuario. Responde en español de Chile, "
            f"con personalidad {TONES.get(c['tone'], '')}. Ayudas con tareas, estudios, programación, documentos y organización. {c['extra']}")

def post(url, body, headers):
    req = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=90) as r: return json.loads(r.read())

def ask_ai(c, history, attach):
    """history: [(rol, texto)] rol=user|assistant. attach: {'text':str,'image':(mime,b64)|None} para el último mensaje."""
    p = c["provider"]; key = c["keys"].get(p, ""); model = c["models"].get(p, "")
    if not key: return f"Falta la API key de {p}. Agrégala en Ajustes > IA."
    sysm = system_prompt(c); last = history[-1][1] + (("\n\n[Archivo adjunto]\n" + attach["text"]) if attach and attach.get("text") else "")
    img = attach.get("image") if attach else None
    try:
        if p == "Gemini":
            cont = [{"role": "user" if r == "user" else "model", "parts": [{"text": t}]} for r, t in history[:-1]]
            parts = [{"text": last}] + ([{"inline_data": {"mime_type": img[0], "data": img[1]}}] if img else [])
            cont.append({"role": "user", "parts": parts})
            d = post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",
                     {"system_instruction": {"parts": [{"text": sysm}]}, "contents": cont}, {})
            return d["candidates"][0]["content"]["parts"][0]["text"]
        if p == "Claude":
            msgs = [{"role": r, "content": t} for r, t in history[:-1]]
            content = ([{"type": "image", "source": {"type": "base64", "media_type": img[0], "data": img[1]}}] if img else []) + [{"type": "text", "text": last}]
            msgs.append({"role": "user", "content": content})
            d = post("https://api.anthropic.com/v1/messages", {"model": model, "max_tokens": 2000, "system": sysm, "messages": msgs},
                     {"x-api-key": key, "anthropic-version": "2023-06-01"})
            return d["content"][0]["text"]
        base = c["base_url"].rstrip("/") if p == "Otra" else "https://api.openai.com/v1"
        msgs = [{"role": "system", "content": sysm}] + [{"role": r, "content": t} for r, t in history[:-1]]
        content = [{"type": "text", "text": last}] + ([{"type": "image_url", "image_url": {"url": f"data:{img[0]};base64,{img[1]}"}}] if img else [])
        msgs.append({"role": "user", "content": content})
        d = post(base + "/chat/completions", {"model": model, "messages": msgs}, {"Authorization": "Bearer " + key})
        return d["choices"][0]["message"]["content"]
    except urllib.error.HTTPError as e: return f"Error {e.code} de {p}: {e.read().decode(errors='ignore')[:300]}"
    except Exception as e: return f"No pude conectar con {p}: {e}"


# ---------- Spotify real (OAuth PKCE + Web API + control local por teclas multimedia) ----------
SP_REDIRECT = "http://127.0.0.1:8888/callback"; SP_SCOPE = "user-read-playback-state user-modify-playback-state user-read-currently-playing user-read-private user-read-email"
class Spotify:
    def __init__(self, cfg): self.cfg = cfg
    def connected(self): return bool(self.cfg.get("spotify_tok", {}).get("refresh_token"))
    def user(self): return self.cfg.get("spotify_user", "")
    def _auth_header(self):
        cid = self.cfg.get("spotify_id", "").strip(); sec = self.cfg.get("spotify_secret", "").strip()
        if sec:
            return {"Authorization": "Basic " + base64.b64encode(f"{cid}:{sec}".encode()).decode()}
        return {}
    def _tok(self, data):
        data = dict(data); data["client_id"] = self.cfg.get("spotify_id", "")
        hdrs = {"Content-Type": "application/x-www-form-urlencoded", **self._auth_header()}
        tkn = http_json("https://accounts.spotify.com/api/token", method="POST", headers=hdrs, data=data)
        old = self.cfg.get("spotify_tok", {})
        if tkn.get("refresh_token"): old["refresh_token"] = tkn["refresh_token"]
        old.update({k: tkn[k] for k in ("access_token","token_type","scope","expires_in") if k in tkn})
        old["exp"] = time.time() + int(tkn.get("expires_in", 3600)) - 30
        self.cfg["spotify_tok"] = old; save(self.cfg)
    def login(self):
        if not self.cfg.get("spotify_id"): return "Falta el Client ID de Spotify (Ajustes > Música/Spotify)."
        ver = secrets.token_urlsafe(64); ch = base64.urlsafe_b64encode(hashlib.sha256(ver.encode()).digest()).rstrip(b"=").decode(); got = {}
        class H(BaseHTTPRequestHandler):
            def do_GET(h):
                got.update(urllib.parse.parse_qs(urllib.parse.urlparse(h.path).query)); h.send_response(200); h.send_header("Content-Type", "text/html; charset=utf-8"); h.end_headers()
                h.wfile.write("<h2 style='font-family:sans-serif'>AENZORIA conectada con Spotify. Ya puedes cerrar esta pestaña.</h2>".encode("utf-8"))
            def log_message(h, *a): pass
        try: srv = HTTPServer(("127.0.0.1", 8888), H)
        except OSError: return "El puerto 8888 está ocupado. Ciérralo e intenta de nuevo."
        srv.timeout = 180
        params = {"client_id": self.cfg["spotify_id"], "response_type": "code", "redirect_uri": SP_REDIRECT, "scope": SP_SCOPE,
                  "code_challenge_method": "S256", "code_challenge": ch}
        webbrowser.open("https://accounts.spotify.com/authorize?" + urllib.parse.urlencode(params))
        srv.handle_request(); srv.server_close()
        if "code" not in got: return "No se completó el login de Spotify" + (f" ({got.get('error',[''])[0]})." if got.get("error") else ".")
        try:
            self._tok({"grant_type": "authorization_code", "code": got["code"][0], "redirect_uri": SP_REDIRECT, "code_verifier": ver})
            me = self.api("GET", "/me")
            self.cfg["spotify_user"] = me.get("display_name") or me.get("email") or me.get("id") or ""
            save(self.cfg)
        except Exception as e: return f"Error en el login de Spotify: {e}"
        return "Spotify conectado" + (f" como {self.cfg['spotify_user']}" if self.cfg.get("spotify_user") else "") + "."
    def ensure_token(self):
        tkn = self.cfg.get("spotify_tok", {})
        if not tkn.get("refresh_token"): raise RuntimeError("Spotify no conectado.")
        if time.time() > float(tkn.get("exp", 0)):
            self._tok({"grant_type": "refresh_token", "refresh_token": tkn["refresh_token"]})
        return self.cfg["spotify_tok"].get("access_token")
    def api(self, method, path, body=None, params=None):
        tok = self.ensure_token(); url = "https://api.spotify.com/v1" + path
        if params: url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
        try:
            return http_json(url, method=method, headers={"Authorization": "Bearer " + tok}, body=body)
        except RuntimeError as e:
            msg = str(e)
            if "404" in msg: raise RuntimeError("No hay un dispositivo de Spotify activo. Abre Spotify y vuelve a intentar.")
            if "403" in msg: raise RuntimeError("Spotify rechazó la acción (puede requerir Premium o permisos).")
            raise
    def current(self):
        try: d = self.api("GET", "/me/player/currently-playing")
        except Exception: return None
        i = (d or {}).get("item")
        if not i: return None
        im = i.get("album", {}).get("images", [])
        return {"title": i.get("name",""), "artist": ", ".join(a.get("name","") for a in i.get("artists", [])),
                "album": i.get("album",{}).get("name",""), "cover_url": (im[0]["url"] if im else ""),
                "dur": int(i.get("duration_ms",0)), "prog": int((d or {}).get("progress_ms",0)),
                "playing": bool((d or {}).get("is_playing")), "ts": time.time(), "source": "spotify"}
    def play_query(self, q):
        r = self.api("GET", "/search", params={"q": q, "type": "track", "limit": 1})
        items = (((r or {}).get("tracks") or {}).get("items") or [])
        if not items: return f"No encontré \"{q}\" en Spotify."
        tr = items[0]
        try:
            self.api("PUT", "/me/player/play", body={"uris": [tr["uri"]]})
        except Exception:
            webbrowser.open(tr.get("external_urls",{}).get("spotify", "spotify:")); return f"Abriendo en Spotify: {tr['name']}"
        return f"Reproduciendo {tr['name']} - {tr['artists'][0]['name']}"
    def cmd(self, cmd, q=""):
        try:
            if cmd == "play" and q: return self.play_query(q)
            if cmd == "play": self.api("PUT", "/me/player/play"); return "Reproduciendo."
            if cmd == "pause": self.api("PUT", "/me/player/pause"); return "Pausado."
            if cmd == "next": self.api("POST", "/me/player/next"); return "Siguiente."
            if cmd == "prev": self.api("POST", "/me/player/previous"); return "Anterior."
            if cmd == "seek": self.api("PUT", f"/me/player/seek?position_ms={int(q)}"); return "Listo."
        except Exception as e:
            return f"Spotify: {e}"
        return "Listo."

GOOGLE_REDIRECT = "http://127.0.0.1:8889/callback"
GOOGLE_SCOPE = ("openid email profile https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar "
                "https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/youtube.readonly")
GM = "https://gmail.googleapis.com/gmail/v1/users/me"

class Google:
    def __init__(self, cfg): self.cfg = cfg
    def connected(self): return bool(self.cfg.get("google_tok", {}).get("refresh_token"))
    def profile(self): return {"email": self.cfg.get("google_email",""), "name": self.cfg.get("google_name",""), "picture": self.cfg.get("google_picture","")}
    def _tok(self, data):
        data = dict(data); data.update(client_id=self.cfg.get("google_id",""), client_secret=self.cfg.get("google_secret",""))
        tkn = http_json("https://oauth2.googleapis.com/token", method="POST", data=data)
        old = self.cfg.get("google_tok", {})
        if tkn.get("refresh_token"): old["refresh_token"] = tkn["refresh_token"]
        old.update({k: tkn[k] for k in ("access_token","token_type","scope","expires_in","id_token") if k in tkn})
        old["exp"] = time.time() + int(tkn.get("expires_in", 3600)) - 30
        self.cfg["google_tok"] = old; save(self.cfg)
    def login(self):
        if not (self.cfg.get("google_id") and self.cfg.get("google_secret")): return "Faltan Client ID y Client Secret de Google (Ajustes > Google)."
        ver = secrets.token_urlsafe(64); ch = base64.urlsafe_b64encode(hashlib.sha256(ver.encode()).digest()).rstrip(b"=").decode(); got = {}
        class H(BaseHTTPRequestHandler):
            def do_GET(h):
                got.update(urllib.parse.parse_qs(urllib.parse.urlparse(h.path).query)); h.send_response(200); h.send_header("Content-Type","text/html; charset=utf-8"); h.end_headers()
                h.wfile.write("<h2 style='font-family:sans-serif'>AENZORIA conectada con Google. Ya puedes cerrar esta pestaña.</h2>".encode("utf-8"))
            def log_message(h, *a): pass
        try: srv = HTTPServer(("127.0.0.1", 8889), H)
        except OSError: return "El puerto 8889 está ocupado. Ciérralo e intenta de nuevo."
        srv.timeout = 180
        auth = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
            "client_id": self.cfg["google_id"], "redirect_uri": GOOGLE_REDIRECT, "response_type": "code",
            "scope": GOOGLE_SCOPE, "access_type": "offline", "prompt": "consent", "code_challenge": ch, "code_challenge_method": "S256"})
        webbrowser.open(auth); srv.handle_request(); srv.server_close()
        if "code" not in got: return "No se completó el login de Google" + (f" ({got.get('error',[''])[0]})." if got.get("error") else ".")
        try:
            self._tok({"grant_type":"authorization_code","code":got["code"][0],"redirect_uri":GOOGLE_REDIRECT,"code_verifier":ver})
            u = self.api("GET", "https://openidconnect.googleapis.com/v1/userinfo")
            self.cfg["google_email"] = u.get("email",""); self.cfg["google_name"] = u.get("name","") or u.get("email","")
            self.cfg["google_picture"] = u.get("picture",""); save(self.cfg)
        except Exception as e: return f"Error en el login de Google: {e}"
        return "Conectado como " + (self.cfg.get("google_email") or "Google") + "."
    def logout(self):
        self.cfg["google_tok"] = {}; self.cfg["google_email"] = ""; self.cfg["google_name"] = ""; self.cfg["google_picture"] = ""; save(self.cfg)
    def ensure_token(self):
        tkn = self.cfg.get("google_tok", {})
        if not tkn.get("refresh_token"): raise RuntimeError("Google no conectado.")
        if time.time() > float(tkn.get("exp", 0)):
            self._tok({"grant_type":"refresh_token","refresh_token":tkn["refresh_token"]})
        return self.cfg["google_tok"].get("access_token")
    def api(self, method, url, body=None, params=None):
        tok = self.ensure_token()
        if params: url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
        return http_json(url, method=method, headers={"Authorization": "Bearer " + tok}, body=body)
    def mails(self, q="is:unread in:inbox", n=8):
        out = []
        data = self.api("GET", f"{GM}/messages", params={"q": q, "maxResults": n})
        for m in (data or {}).get("messages", []):
            d = self.api("GET", f"{GM}/messages/{m['id']}", params={"format":"metadata","metadataHeaders":["From","Subject","Date"]})
            h = {x["name"]: x["value"] for x in ((d or {}).get("payload",{}).get("headers") or [])}
            out.append({"id": m["id"], "from": h.get("From",""), "subject": h.get("Subject","(sin asunto)"), "date": h.get("Date",""), "snip": (d or {}).get("snippet","")})
        return out
    def body(self, mid):
        d = self.api("GET", f"{GM}/messages/{mid}", params={"format":"full"})
        h = {x["name"]: x["value"] for x in ((d or {}).get("payload",{}).get("headers") or [])}
        def walk(p):
            if p.get("mimeType") == "text/plain" and p.get("body",{}).get("data"):
                return base64.urlsafe_b64decode(p["body"]["data"] + "==").decode("utf-8","ignore")
            for q in p.get("parts", []):
                r = walk(q)
                if r: return r
            return ""
        return h, (walk((d or {}).get("payload",{})) or (d or {}).get("snippet",""))
    def send(self, to, subject, text):
        from email.mime.text import MIMEText
        m = MIMEText(text, _charset="utf-8"); m["to"] = to; m["subject"] = subject
        raw = base64.urlsafe_b64encode(m.as_bytes()).decode()
        return self.api("POST", f"{GM}/messages/send", body={"raw": raw})
    def modify(self, mid, remove): return self.api("POST", f"{GM}/messages/{mid}/modify", body={"removeLabelIds": remove})
    def events(self, n=8, days=7):
        now = datetime.utcnow(); tmin = now.strftime("%Y-%m-%dT%H:%M:%SZ"); tmax = (now + timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
        data = self.api("GET", "https://www.googleapis.com/calendar/v3/calendars/primary/events", params={
            "timeMin": tmin, "timeMax": tmax, "singleEvents":"true", "orderBy":"startTime", "maxResults": n})
        return (data or {}).get("items", [])
    def quick_add(self, text): return self.api("POST", "https://www.googleapis.com/calendar/v3/calendars/primary/events/quickAdd", params={"text": text})
    def create_event(self, summary, start_iso, end_iso=None, desc=""):
        if not end_iso:
            try:
                st = datetime.fromisoformat(start_iso.replace("Z","+00:00")); end_iso = (st + timedelta(hours=1)).isoformat()
            except Exception: end_iso = start_iso
        body = {"summary": summary, "description": desc, "start": {"dateTime": start_iso}, "end": {"dateTime": end_iso}}
        return self.api("POST", "https://www.googleapis.com/calendar/v3/calendars/primary/events", body=body)
    def drive(self, n=8):
        data = self.api("GET", "https://www.googleapis.com/drive/v3/files", params={"pageSize": n, "orderBy":"modifiedTime desc", "fields":"files(name,webViewLink,modifiedTime)"})
        return (data or {}).get("files", [])
    def youtube_search(self, q, n=5):
        data = self.api("GET", "https://www.googleapis.com/youtube/v3/search", params={"part":"snippet","q":q,"maxResults":n,"type":"video"})
        return (data or {}).get("items", [])


# ---------- Volumen del sistema (Windows, pycaw) ----------
_VOL = {"i": None}
def _vol_if():
    if _VOL["i"] is None:
        d = AudioUtilities.GetSpeakers()
        _VOL["i"] = d.EndpointVolume if hasattr(d, "EndpointVolume") else cast(d.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None), POINTER(IAudioEndpointVolume))
    return _VOL["i"]
def get_vol():
    try: i = _vol_if(); return round(i.GetMasterVolumeLevelScalar() * 100), bool(i.GetMute())
    except Exception: _VOL["i"] = None; raise
def set_vol(p): _vol_if().SetMasterVolumeLevelScalar(max(0, min(100, p)) / 100, None)
def set_mute(m): _vol_if().SetMute(1 if m else 0, None)

# ---------- Modo ligero: prioridad baja y memoria recortada ----------
def lighten():
    try:
        if psutil: psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    except Exception: pass
def trim_memory():
    try:
        import gc; gc.collect(); k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; ps = ctypes.windll.psapi; ps.EmptyWorkingSet.argtypes = [ctypes.c_void_p]
        ps.EmptyWorkingSet(k.GetCurrentProcess())
    except Exception: pass

# ---------- Control del PC ----------
def media_key(vk):
    ctypes.windll.user32.keybd_event(vk, 0, 0, 0); ctypes.windll.user32.keybd_event(vk, 0, 2, 0)
APPS = {"calculadora": "calc", "bloc de notas": "notepad", "explorador": "explorer", "paint": "mspaint", "configuración": "ms-settings:",
        "administrador de tareas": "taskmgr", "spotify": "spotify:", "chrome": "chrome", "word": "winword", "excel": "excel"}
def set_autostart(on):
    import winreg
    k = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Run", 0, winreg.KEY_SET_VALUE)
    if on: winreg.SetValueEx(k, "AENZORIA", 0, winreg.REG_SZ, f'"{sys.executable}" "{os.path.abspath(__file__)}"')
    else:
        try: winreg.DeleteValue(k, "AENZORIA")
        except FileNotFoundError: pass

def asset(name):
    return os.path.join(getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__))), name)
_MASC = {"img": None}
def mascot_img():
    if _MASC["img"] is None:
        px = QPixmap(asset("aenzoria_mascota.png")); _MASC["img"] = px if not px.isNull() else False
    return _MASC["img"]
EYE_L = (0.2935, 0.5238, 0.0853, 0.1497); EYE_R = (0.607, 0.505, 0.0836, 0.1538); MOUTH = (0.4406, 0.6154, 0.1171, 0.0435)

# ---------- Ícono del gatito (se dibuja en código: bandeja, barra de tareas, ventana) ----------
def cat_pixmap(size=256, accent="#7c5cff"):
    px = QPixmap(size, size); px.fill(Qt.transparent); p = QPainter(px); p.setRenderHint(QPainter.Antialiasing); p.setPen(Qt.NoPen)
    p.setBrush(QColor("#0b0b14")); p.drawRoundedRect(QRectF(0, 0, size, size), size * .22, size * .22)
    p.translate(size * .1, size * .1); p.scale(.8, .8); s = size; acc = QColor(accent); p.setBrush(QColor("#e8e8ff"))
    for sx in (0.12, 0.88):
        x = sx * s; p.drawPolygon(QPolygonF([QPointF(x - s*.14, s*.40), QPointF(x + (s*.02 if sx < .5 else -s*.02), s*.08), QPointF(x + s*.14, s*.40)]))
    p.drawEllipse(QRectF(s*.05, s*.2, s*.9, s*.72)); p.setBrush(QColor("#0a0a14")); p.drawRoundedRect(QRectF(s*.14, s*.34, s*.72, s*.46), s*.2, s*.2)
    p.setBrush(QColor(acc.red(), acc.green(), acc.blue(), 90))
    for ex in (.30, .62): p.drawRoundedRect(QRectF(s*ex - 4, s*.46 - 4, s*.09 + 8, s*.20 + 8), s*.06, s*.06)
    p.setBrush(QColor("#c9f4ff"))
    for ex in (.30, .62): p.drawRoundedRect(QRectF(s*ex, s*.46, s*.09, s*.20), s*.045, s*.045)
    p.setPen(QPen(QColor("#c9f4ff"), max(1.5, s*.025), Qt.SolidLine, Qt.RoundCap)); p.setBrush(Qt.NoBrush); p.drawArc(QRectF(s*.43, s*.66, s*.14, s*.09), 180*16, 180*16)
    p.setPen(QPen(acc, max(2, s*.035), Qt.SolidLine, Qt.RoundCap)); p.drawArc(QRectF(-s*.02, s*.30, s*1.04, s*.5), 200*16, 200*16); p.end(); return px
def cat_icon(accent="#7c5cff"):
    px = QPixmap(asset("aenzoria_icono.png"))
    if not px.isNull():
        ic = QIcon()
        for n in (16, 24, 32, 48, 64, 128, 256): ic.addPixmap(px.scaled(n, n, Qt.KeepAspectRatio, Qt.SmoothTransformation))
        return ic
    ic = QIcon()
    for n in (16, 24, 32, 48, 64, 128, 256): ic.addPixmap(cat_pixmap(n, accent))
    return ic

# ---------- Mascota ----------
class Mascot(QWidget):
    def __init__(self, cfg):
        super().__init__(); self.cfg = cfg; self.blink = 0.0; self.happy = 0; self.last = time.time(); self.surprise = 0; self.sleeping = False; self.state = "idle"; self.t = 0
        self.setFixedSize(cfg["mascot_size"], cfg["mascot_size"]); self.next_blink = time.time() + 3
        self.step = 1.0; self.timer = QTimer(self, timeout=self.tick, interval=66); self.timer.start()
    def tick(self):
        if not self.isVisible() or not self.window().isVisible():
            if self.timer.interval() != 1000: self.timer.setInterval(1000); self.step = 30
            return
        c = self.cfg; st = self.step
        if c.get("animate", True): self.t += st
        was = (self.sleeping, getattr(self, "idle", False)); self.sleeping = time.time() - self.last > c.get("sleep_min", 3) * 60; self.idle = time.time() - self.last > 20
        if was != (self.sleeping, self.idle):
            if was[1] and not self.idle: self.happy = 60
            if hasattr(self.window(), "apply_cfg"): self.window().apply_cfg()
        if time.time() > self.next_blink: self.blink = 1.0; self.next_blink = time.time() + 2 + (int(self.t) % 40) / 10
        self.blink = max(0, self.blink - 0.15 * st); self.happy = max(0, self.happy - st); self.update()
        iv = self.rate()
        if iv != self.timer.interval(): self.timer.setInterval(iv); self.step = iv / 33
    def rate(self):
        c = self.cfg; eco = c.get("eco", True)
        if not c.get("animate", True): return 800
        if self.sleeping: return 250
        if self.happy > 0 or self.surprise or self.state != "idle": return 50 if eco else 33
        return 66 if eco else 40
    def mousePressEvent(self, e): self.last = time.time(); self.surprise = 20; self.happy = 30
    def paintEvent(self, _):
        img = mascot_img()
        if not img: return self.paint_vector(_)
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setRenderHint(QPainter.SmoothPixmapTransform); s = self.width(); c = self.cfg
        mp = self.mapFromGlobal(QCursor.pos()); cx, cy = mp.x() - s / 2, mp.y() - s / 2; d = max(1.0, math.hypot(cx, cy)); ux, uy = (cx / d, cy / d) if c["eyes_follow"] else (0.0, 0.0)
        w = s * 0.98; h = w * img.height() / img.width(); bob = math.sin(self.t / 15) * s * .015 if c.get("animate", True) else 0
        pulse = 1 + (0.05 * math.sin(self.happy * .35) if self.happy > 0 else 0) + (0.06 if self.surprise else 0)
        if self.surprise: self.surprise -= 1
        p.translate(s / 2, s / 2 + bob + s * .03); p.rotate(5 if self.sleeping else ux * 3.0); p.scale(pulse, pulse); ox, oy = -w / 2, -h / 2
        p.drawPixmap(QRectF(ox, oy, w, h), img, QRectF(img.rect()))
        e_open = 1 - (0.92 if self.sleeping else self.blink) + (0.15 if self.surprise else 0); jx = ux * w * .018; jy = uy * h * .014
        if self.state == "think": jx = math.sin(self.t / 6) * w * .018
        rc = lambda g: QRectF(ox + g[0] * w, oy + g[1] * h, g[2] * w, g[3] * h); p.setPen(Qt.NoPen)
        for g in (EYE_L, EYE_R):
            r = rc(g); hh = max(2.0, r.height() * min(1.15, e_open)); r2 = QRectF(r.x() + jx, r.center().y() - hh / 2 + jy, r.width(), hh); rad = min(r2.width(), r2.height()) * .5
            for k, a in ((w * .03, 26), (w * .017, 52)): p.setBrush(QColor(60, 120, 255, a)); p.drawRoundedRect(r2.adjusted(-k, -k, k, k), rad + k, rad + k)
            lg = QLinearGradient(r2.topLeft(), r2.bottomLeft()); lg.setColorAt(0, QColor("#f6fdff")); lg.setColorAt(1, QColor("#7fe0ff")); p.setBrush(lg); p.drawRoundedRect(r2, rad, rad)
        m = rc(MOUTH); talk = self.state == "talk"; wid = m.width() * (1.25 if (self.happy or talk) else 1); mx = m.center().x() + jx * .6; my = m.y() + jy * .6
        if self.sleeping: wid *= .7
        p.setPen(QPen(QColor("#ffffff"), max(1.3, w * .012), Qt.SolidLine, Qt.RoundCap)); p.setBrush(Qt.NoBrush)
        if talk:
            p.setBrush(QColor("#ffffff")); p.setPen(Qt.NoPen); p.drawEllipse(QPointF(mx, my + m.height() * .5), wid * .14, max(1.5, abs(math.sin(self.t / 2)) * m.height() * .9))
        else:
            x0 = mx - wid / 2; dy = m.height() * 1.1; pa = QPainterPath(); pa.moveTo(x0, my); pa.cubicTo(x0 + wid * .1, my + dy, x0 + wid * .4, my + dy, x0 + wid * .5, my); pa.cubicTo(x0 + wid * .6, my + dy, x0 + wid * .9, my + dy, x0 + wid, my); p.drawPath(pa)
        p.resetTransform()
        if self.sleeping:
            p.setPen(QColor("#c9f4ff")); f = p.font(); f.setPointSize(max(7, int(s * .16))); p.setFont(f)
            for i in range(3): p.drawText(QPointF(s * (.76 + i * .07), s * (.26 - i * .07 + math.sin((self.t + i * 10) / 10) * .02)), "z")
        if self.happy > 5:
            p.setPen(QColor("#ff6fb1")); f = p.font(); f.setPointSize(max(8, int(s * .2))); p.setFont(f); p.drawText(QPointF(s * .76, s * (.22 - (60 - min(self.happy, 60)) * .002)), "♥")
    def paint_vector(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); s = self.width(); acc = QColor(self.cfg["accent"])
        bob = math.sin(self.t / 15) * s * 0.02; p.translate(0, bob)
        ring = QColor(acc); ring.setAlpha(200); p.setBrush(Qt.NoBrush); p.setPen(QPen(ring, max(2, s*.03)))
        p.drawArc(QRectF(-s*.02, s*.30, s*1.04, s*.5), int((self.t * 4) % 360) * 16, 200 * 16)
        p.setPen(Qt.NoPen); p.setBrush(QColor("#e8e8ff"))
        tw = math.sin(self.t / 3) * s*.03 if (self.t % 200) < 12 else 0   # orejas se mueven de vez en cuando
        for sx in (0.12, 0.88):                                 # orejas
            x = sx * s + (tw if sx < .5 else -tw); p.drawPolygon(QPolygonF([QPointF(x - s*.14, s*.40), QPointF(x + (s*.02 if sx < .5 else -s*.02), s*.08), QPointF(x + s*.14, s*.40)]))
        p.drawEllipse(QRectF(s*.05, s*.2, s*.9, s*.72))         # cabeza
        p.setBrush(QColor("#0a0a14")); p.drawRoundedRect(QRectF(s*.14, s*.34, s*.72, s*.46), s*.2, s*.2)
        cx, cy = self.mapFromGlobal(QCursor.pos()).x() - s/2, self.mapFromGlobal(QCursor.pos()).y() - s/2
        d = max(1, math.hypot(cx, cy)); ox, oy = (cx/d*s*.04, cy/d*s*.03) if self.cfg["eyes_follow"] else (0, 0)
        if self.state == "think": ox = math.sin(self.t / 6) * s * .04
        if self.sleeping: self.blink = 0.9
        if self.surprise: self.surprise -= 1
        eh = s*.20*(1 - self.blink) + 1 + (s*.06 if self.surprise else 0); glow = QColor(acc); glow.setAlpha(90)
        for ex in (.30, .62):
            r = QRectF(s*ex + ox, s*.46 + oy + (s*.20 - eh)/2, s*.09, eh)
            p.setBrush(glow); p.drawRoundedRect(r.adjusted(-3, -3, 3, 3), 5, 5)
            p.setBrush(QColor("#c9f4ff")); p.drawRoundedRect(r, s*.045, s*.045)
        p.setPen(QPen(QColor("#c9f4ff"), max(1.5, s*.025), Qt.SolidLine, Qt.RoundCap)); p.setBrush(Qt.NoBrush)
        if self.sleeping:
            p.setPen(QColor("#c9f4ff")); f = p.font(); f.setPointSize(max(7, int(s*.16))); p.setFont(f)
            for i in range(3): p.drawText(QPointF(s*(.78 + i*.07), s*(.28 - i*.07 + math.sin((self.t + i*10)/10)*.02)), "z")
        if self.happy > 5:
            p.setPen(QColor("#ff6fb1")); f = p.font(); f.setPointSize(max(8, int(s*.2))); p.setFont(f)
            p.drawText(QPointF(s*.78, s*(.25 - (60 - min(self.happy, 60))*.002)), "♥")
        p.setPen(QPen(QColor("#c9f4ff"), max(1.5, s*.025), Qt.SolidLine, Qt.RoundCap)); p.setBrush(Qt.NoBrush)
        mw = s*.14 + (s*.04 if self.happy or self.state == "talk" else 0); mh = s*.05 + (math.sin(self.t/2)*s*.03 if self.state == "talk" else 0)
        p.drawArc(QRectF(s/2 - mw/2 + ox/2, s*.66, mw, abs(mh) + s*.04), 180*16, 180*16)

# ---------- HUD: aviso emergente bajo el notch (volumen, carga, internet, USB) ----------
class Hud(QWidget):
    def __init__(self, cfg):
        super().__init__(); self.cfg = cfg; self.text = ""; self.val = None; self.col = QColor(cfg["accent"])
        self.setWindowFlags(Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool | Qt.WindowTransparentForInput); self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.resize(300, 62); self.timer = QTimer(self, singleShot=True, timeout=self.hide)
    def show_hud(self, text, val=None, color=None):
        self.text = text; self.val = val; self.col = QColor(color or self.cfg["accent"]); g = QApplication.primaryScreen().geometry()
        self.move(g.center().x() - self.width() // 2, g.top() + self.cfg["top_margin"] + (10 if self.cfg.get("style") == "Flotante" else 0) + 96); self.update(); self.show(); self.raise_(); self.timer.start(int(self.cfg["hud_sec"] * 1000))
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setBrush(QColor(10, 10, 16, 235)); p.setPen(QPen(self.col, 1.5)); p.drawRoundedRect(self.rect().adjusted(1, 1, -1, -1), 22, 22)
        p.setPen(QColor("#ffffff")); f = p.font(); f.setPointSize(11); f.setBold(True); p.setFont(f)
        p.drawText(QRectF(18, 6, self.width() - 36, 30 if self.val is not None else 50), Qt.AlignVCenter | Qt.AlignLeft, self.text)
        if self.val is not None:
            w = self.width() - 36; p.setPen(Qt.NoPen); p.setBrush(QColor(60, 60, 72)); p.drawRoundedRect(QRectF(18, 42, w, 8), 4, 4)
            p.setBrush(self.col); p.drawRoundedRect(QRectF(18, 42, w * max(0, min(100, self.val)) / 100, 8), 4, 4)

# ---------- Iconos vectoriales, dock de páginas y widgets de cada página ----------
PAGES = {"music": ("Música", "#ff4d6d"), "pomo": ("Pomodoro", "#8a6cf0"), "water": ("Agua", "#2f9bff"), "shelf": ("Shelf", "#f5a623"),
         "tasks": ("To-Do", "#2fb457"), "chat": ("Ask AENZORIA", "#7c5cff"), "status": ("Widgets", "#34c759"), "settings": ("Ajustes", "#9aa0a6")}
ICONS = {"music": "music", "pomo": "timer", "water": "drop", "shelf": "tray", "tasks": "tasks", "rest": "moon", "chat": "chat", "status": "cpu", "settings": "settings"}

def lrclib_fetch(artist, title, album="", duration_ms=None):
    try:
        params = {"artist_name": artist or "", "track_name": title or ""}
        if album: params["album_name"] = album
        if duration_ms: params["duration"] = int(duration_ms/1000)
        url = "https://lrclib.net/api/get?" + urllib.parse.urlencode(params)
        d = http_json(url, headers={"User-Agent":"AENZORIA/1.3.1"})
        if isinstance(d, dict) and d.get("syncedLyrics"): return d.get("syncedLyrics")
    except Exception:
        pass
    try:
        q = f"{artist} {title}".strip()
        url = "https://lrclib.net/api/search?" + urllib.parse.urlencode({"q": q})
        arr = http_json(url, headers={"User-Agent":"AENZORIA/1.3.1"})
        if isinstance(arr, list):
            for it in arr:
                if it.get("syncedLyrics"): return it.get("syncedLyrics")
    except Exception:
        pass
    return ""

def parse_lrc(text):
    out=[]
    for line in (text or '').splitlines():
        m=re.match(r"\[(\d+):(\d+(?:\.\d+)?)\](.*)", line.strip())
        if not m: continue
        t=int(m.group(1))*60+float(m.group(2)); out.append((t, m.group(3).strip()))
    out.sort(key=lambda x:x[0]); return out

def lrc_line_at(lines, sec):
    cur=""; nxt=None
    for i,(t,txt) in enumerate(lines):
        if t<=sec: cur=txt
        if t>sec: nxt=t; break
    return cur, nxt

def _icon_pen(p, col, w=1.75):
    pen = QPen(col, w, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)
    p.setPen(pen); p.setBrush(Qt.NoBrush); return pen

def draw_icon(p, name, r, col, glow=False):
    p.save(); p.setRenderHint(QPainter.Antialiasing, True)
    if glow:
        gcol = QColor(col); gcol.setAlpha(70)
        gp = QPen(gcol, 4.0, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)
        p.setPen(gp); p.setBrush(Qt.NoBrush)
        # glow drawn by redrawing path strokes lightly via second pass below
    p.translate(r.topLeft()); p.scale(r.width(), r.height())
    def stroke(c=col, w=.11):
        p.setPen(QPen(c, w, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.setBrush(Qt.NoBrush)
    def fill(c=col):
        p.setPen(Qt.NoPen); p.setBrush(c)
    P = QPointF
    def path(fn, c=col, w=.11, g=False):
        pa = QPainterPath(); fn(pa)
        if g:
            gc=QColor(c); gc.setAlpha(55); p.setPen(QPen(gc, w+.08, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.setBrush(Qt.NoBrush); p.drawPath(pa)
        p.setPen(QPen(c, w, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.setBrush(Qt.NoBrush); p.drawPath(pa)
    stroke(col, .11)
    # normalized 0..1 box, Lucide/Phosphor-like simple strokes
    if name in ("music",):
        fill(col); p.drawEllipse(QRectF(.14,.60,.22,.18)); p.drawEllipse(QRectF(.58,.52,.22,.18))
        stroke(col,.11); p.drawLine(P(.36,.69),P(.36,.20)); p.drawLine(P(.80,.61),P(.80,.14))
        path(lambda pa:(pa.moveTo(.36,.20),pa.lineTo(.80,.14),pa.lineTo(.80,.28),pa.lineTo(.36,.34),pa.closeSubpath()), col, .11)
    elif name in ("timer","pomo"):
        stroke(col,.11); p.drawEllipse(QRectF(.20,.24,.60,.60)); p.drawLine(P(.42,.10),P(.58,.10)); p.drawLine(P(.50,.10),P(.50,.24))
        p.drawLine(P(.50,.54),P(.50,.38)); p.drawLine(P(.50,.54),P(.62,.62)); p.drawLine(P(.68,.22),P(.76,.14))
    elif name in ("drop","water"):
        path(lambda pa:(pa.moveTo(.50,.12),pa.cubicTo(.72,.36,.78,.52,.78,.66),pa.cubicTo(.78,.82,.66,.90,.50,.90),pa.cubicTo(.34,.90,.22,.82,.22,.66),pa.cubicTo(.22,.52,.28,.36,.50,.12),pa.closeSubpath()), col, .11, glow)
    elif name in ("tray","shelf","folder"):
        path(lambda pa:(pa.moveTo(.16,.30),pa.lineTo(.40,.30),pa.lineTo(.48,.38),pa.lineTo(.84,.38),pa.lineTo(.84,.76),pa.lineTo(.16,.76),pa.closeSubpath()), col, .11, glow)
    elif name in ("tasks","check"):
        p.drawRoundedRect(QRectF(.18,.18,.64,.64),.14,.14)
        path(lambda pa:(pa.moveTo(.32,.52),pa.lineTo(.44,.64),pa.lineTo(.68,.38)), col, .11, glow)
    elif name in ("moon","rest"):
        path(lambda pa:(pa.moveTo(.68,.20),pa.cubicTo(.56,.22,.46,.34,.46,.50),pa.cubicTo(.46,.66,.58,.78,.74,.80),pa.cubicTo(.66,.86,.56,.88,.48,.86),pa.cubicTo(.30,.82,.18,.66,.18,.48),pa.cubicTo(.18,.28,.34,.14,.54,.14),pa.cubicTo(.60,.14,.64,.16,.68,.20),pa.closeSubpath()), col, .11, glow)
    elif name in ("chat","pages"):
        path(lambda pa:(pa.moveTo(.18,.22),pa.lineTo(.82,.22),pa.lineTo(.82,.64),pa.lineTo(.38,.64),pa.lineTo(.24,.78),pa.lineTo(.24,.64),pa.lineTo(.18,.64),pa.closeSubpath()), col, .11, glow)
        p.drawLine(P(.30,.36),P(.70,.36)); p.drawLine(P(.30,.50),P(.58,.50))
    elif name in ("cpu","status","grid"):
        p.drawRoundedRect(QRectF(.28,.28,.44,.44),.08,.08); p.drawRoundedRect(QRectF(.40,.40,.20,.20),.04,.04)
        for x in (.36,.50,.64):
            p.drawLine(P(x,.18),P(x,.28)); p.drawLine(P(x,.72),P(x,.82))
        for y in (.36,.50,.64):
            p.drawLine(P(.18,y),P(.28,y)); p.drawLine(P(.72,y),P(.82,y))
    elif name in ("gear","settings"):
        p.drawEllipse(QRectF(.36,.36,.28,.28)); p.drawEllipse(QRectF(.24,.24,.52,.52))
        for k in range(8):
            a = k * math.pi / 4; p.drawLine(P(.5+.26*math.cos(a),.5+.26*math.sin(a)), P(.5+.39*math.cos(a),.5+.39*math.sin(a)))
    elif name == "close": p.drawLine(P(.28,.28),P(.72,.72)); p.drawLine(P(.72,.28),P(.28,.72))
    elif name == "plus": p.drawLine(P(.5,.22),P(.5,.78)); p.drawLine(P(.22,.5),P(.78,.5))
    elif name in ("mic",):
        p.drawRoundedRect(QRectF(.38,.14,.24,.38),.12,.12); path(lambda pa:(pa.moveTo(.28,.44),pa.arcTo(QRectF(.28,.30,.44,.42),180,180),pa.moveTo(.28,.44),pa.lineTo(.28,.44)), col, .11)
        p.drawArc(QRectF(.28,.30,.44,.42), 180*16, 180*16); p.drawLine(P(.50,.72),P(.50,.86)); p.drawLine(P(.36,.86),P(.64,.86))
    elif name == "send":
        path(lambda pa:(pa.moveTo(.18,.50),pa.lineTo(.82,.20),pa.lineTo(.64,.82),pa.lineTo(.50,.56),pa.closeSubpath()), col, .11, glow); p.drawLine(P(.50,.56),P(.82,.20))
    elif name == "chev":
        path(lambda pa:(pa.moveTo(.24,.40),pa.lineTo(.50,.64),pa.lineTo(.76,.40)), col, .12)
    elif name == "play":
        path(lambda pa:(pa.moveTo(.34,.24),pa.lineTo(.74,.50),pa.lineTo(.34,.76),pa.closeSubpath()), col, .11, glow)
    elif name == "pause":
        p.drawRoundedRect(QRectF(.30,.24,.14,.52),.04,.04); p.drawRoundedRect(QRectF(.56,.24,.14,.52),.04,.04)
    elif name in ("prev","next"):
        if name=="next": p.translate(1,0); p.scale(-1,1)
        p.drawLine(P(.24,.24),P(.24,.76)); path(lambda pa:(pa.moveTo(.76,.24),pa.lineTo(.38,.50),pa.lineTo(.76,.76),pa.closeSubpath()), col, .11)
    elif name == "shuffle":
        path(lambda pa:(pa.moveTo(.20,.30),pa.lineTo(.34,.30),pa.lineTo(.66,.70),pa.lineTo(.80,.70)), col,.11)
        path(lambda pa:(pa.moveTo(.20,.70),pa.lineTo(.34,.70),pa.lineTo(.46,.58)), col,.11)
        path(lambda pa:(pa.moveTo(.54,.42),pa.lineTo(.66,.30),pa.lineTo(.80,.30)), col,.11)
        path(lambda pa:(pa.moveTo(.72,.24),pa.lineTo(.80,.30),pa.lineTo(.72,.36)), col,.11)
        path(lambda pa:(pa.moveTo(.72,.64),pa.lineTo(.80,.70),pa.lineTo(.72,.76)), col,.11)
    elif name == "repeat":
        path(lambda pa:(pa.moveTo(.28,.34),pa.lineTo(.64,.34),pa.cubicTo(.74,.34,.78,.40,.78,.48),pa.lineTo(.78,.56)), col,.11)
        path(lambda pa:(pa.moveTo(.72,.66),pa.lineTo(.36,.66),pa.cubicTo(.26,.66,.22,.60,.22,.52),pa.lineTo(.22,.44)), col,.11)
        path(lambda pa:(pa.moveTo(.62,.26),pa.lineTo(.70,.34),pa.lineTo(.62,.42)), col,.11)
        path(lambda pa:(pa.moveTo(.38,.58),pa.lineTo(.30,.66),pa.lineTo(.38,.74)), col,.11)
    elif name == "spotify":
        p.drawEllipse(QRectF(.14,.14,.72,.72)); path(lambda pa:(pa.moveTo(.28,.38),pa.cubicTo(.44,.32,.62,.34,.74,.42)), col,.10); path(lambda pa:(pa.moveTo(.30,.50),pa.cubicTo(.44,.45,.58,.46,.70,.53)), col,.09); path(lambda pa:(pa.moveTo(.32,.62),pa.cubicTo(.42,.58,.54,.59,.64,.64)), col,.08)
    elif name == "google":
        path(lambda pa:(pa.moveTo(.76,.50),pa.cubicTo(.76,.46,.76,.43,.75,.40),pa.lineTo(.50,.40),pa.lineTo(.50,.56),pa.lineTo(.65,.56),pa.cubicTo(.64,.60,.62,.63,.58,.66),pa.lineTo(.58,.74),pa.lineTo(.69,.74),pa.cubicTo(.73,.70,.76,.61,.76,.50),pa.closeSubpath()), col,.10)
        p.drawEllipse(QRectF(.22,.22,.56,.56))
    elif name == "bell":
        path(lambda pa:(pa.moveTo(.32,.66),pa.lineTo(.32,.44),pa.cubicTo(.32,.34,.39,.26,.50,.24),pa.cubicTo(.61,.26,.68,.34,.68,.44),pa.lineTo(.68,.66),pa.lineTo(.74,.72),pa.lineTo(.26,.72),pa.closeSubpath()), col,.11); path(lambda pa:(pa.moveTo(.44,.74),pa.cubicTo(.45,.78,.47,.80,.50,.80),pa.cubicTo(.53,.80,.55,.78,.56,.74)), col,.11)
    else:
        p.drawRoundedRect(QRectF(.22,.22,.56,.56),.12,.12)
    p.restore()

def fade(w, ms=220):
    eff = QGraphicsOpacityEffect(w); w.setGraphicsEffect(eff); a = QPropertyAnimation(eff, b"opacity", w); a.setDuration(ms); a.setStartValue(0.0); a.setEndValue(1.0)
    a.setEasingCurve(QEasingCurve.OutCubic); a.finished.connect(lambda: w.setGraphicsEffect(None)); a.start(QAbstractAnimation.DeleteWhenStopped)

class IconButton(QWidget):
    def __init__(self, name, size, fn, accent=None, tip="", active=False):
        super().__init__(); self.name = name; self.fn = fn; self.acc = accent; self.rot = 0; self.hov = False; self.active = active
        self.setFixedSize(size, size); self.setCursor(Qt.PointingHandCursor); self.setToolTip(tip)
    def set_active(self, v): self.active = bool(v); self.update()
    def enterEvent(self, e): self.hov = True; self.update()
    def leaveEvent(self, e): self.hov = False; self.update()
    def mouseReleaseEvent(self, e):
        if e.button() == Qt.LeftButton and self.rect().contains(e.position().toPoint()): self.fn()
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); s = self.width(); p.setPen(Qt.NoPen)
        bg = QColor(self.acc) if self.acc else QColor("#2c2c36" if self.hov else "#1f1f27")
        if self.active and not self.acc:
            bg = QColor("#2a243d")
        p.setBrush(bg); p.drawEllipse(self.rect().adjusted(0, 0, -1, -1))
        p.translate(s / 2, s / 2); p.rotate(self.rot); p.translate(-s / 2, -s / 2)
        col = QColor("#ffffff" if self.acc else self.acc) if False else QColor("#ffffff" if self.acc else "#d8d8e6")
        if self.active and not self.acc:
            # accent glow handled by caller via accent color
            col = QColor("#ffffff")
        draw_icon(p, self.name, QRectF(s * .22, s * .22, s * .56, s * .56), col, glow=bool(self.active or self.acc))

class Dock(QWidget):
    changed = Signal(str); gear = Signal(); PAD = 10; W = 40
    def __init__(self, cfg):
        super().__init__(); self.cfg = cfg; self.ids = []; self.sel = ""; self.hov = -1; self.setMouseTracking(True); self.setFixedHeight(46); self.setCursor(Qt.PointingHandCursor)
    def set_pages(self, ids, sel): self.ids = ids; self.sel = sel; self.setFixedWidth(self.PAD * 2 + self.W * len(ids) + 22 + self.W); self.update()
    def idx(self, x):
        n = len(self.ids)
        if self.PAD <= x < self.PAD + self.W * n: return int((x - self.PAD) // self.W)
        gx = self.PAD + self.W * n + 22
        return n if gx <= x < gx + self.W else -1
    def mouseMoveEvent(self, e):
        i = self.idx(e.position().x())
        if i != self.hov: self.hov = i; self.setToolTip(("Ajustes" if i == len(self.ids) else PAGES[self.ids[i]][0]) if i >= 0 else ""); self.update()
    def leaveEvent(self, e): self.hov = -1; self.update()
    def mousePressEvent(self, e):
        i = self.idx(e.position().x())
        if 0 <= i < len(self.ids): self.sel = self.ids[i]; self.update(); self.changed.emit(self.sel)
        elif i == len(self.ids): self.gear.emit()
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setPen(Qt.NoPen)
        p.setBrush(QColor(18,18,22,235)); p.drawRoundedRect(self.rect(), 18, 18); n = len(self.ids)
        p.setPen(QPen(QColor(255,255,255,28), 1)); sx = self.PAD + self.W * n + 11; p.drawLine(sx, 12, sx, 34); p.setPen(Qt.NoPen)
        for i, pid in enumerate(self.ids + ["settings"]):
            x = self.PAD + self.W * i + (22 if i == n else 0); col = QColor(PAGES.get(pid, (0, None))[1] or self.cfg["accent"]); sel = pid == self.sel
            if sel:
                bg = QColor(col); bg.setAlpha(48); p.setBrush(bg); p.drawRoundedRect(QRectF(x + 3, 4, 34, 34), 10, 10)
            elif i == self.hov:
                p.setBrush(QColor(255,255,255,18)); p.drawRoundedRect(QRectF(x + 3, 4, 34, 34), 10, 10)
            ic = QColor(col) if sel else QColor('#ececf2' if i == self.hov else '#93959f')
            draw_icon(p, ICONS.get(pid, 'settings'), QRectF(x + 10, 13, 20, 20), ic, glow=sel)

class Ring(QWidget):
    def __init__(self, size=170, thick=10):
        super().__init__(); self.setFixedSize(size, size); self.v = 0.0; self.text = ""; self.sub = ""; self.col = QColor("#7c5cff"); self.thick=thick
    def set(self, v, text="", sub="", col=None):
        if col: self.col = QColor(col)
        v=max(0.0,min(1.0,float(v or 0.0)))
        if (v, text, sub, self.col.name()) != (self.v, self.text, self.sub, getattr(self,'_cn','')):
            self.v, self.text, self.sub, self._cn = v, text, sub, self.col.name(); self.update()
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing)
        pad=6 if self.width()<=44 else 12; t=self.thick if self.width()>44 else max(3,self.thick-5)
        r = QRectF(pad, pad, self.width()-2*pad, self.height()-2*pad)
        p.setPen(QPen(QColor(255,255,255,28), t, Qt.SolidLine, Qt.RoundCap)); p.drawArc(r, 0, 360*16)
        c=QColor(self.col); c.setAlpha(235)
        p.setPen(QPen(c, t, Qt.SolidLine, Qt.RoundCap)); p.drawArc(r, 90*16, -int(360*16*self.v))
        if self.text:
            p.setPen(QColor("#ffffff")); f=p.font(); f.setPointSize(18 if self.width()>100 else 8); f.setBold(True); p.setFont(f)
            p.drawText(QRectF(0, self.height()/2-(18 if self.width()>100 else 10), self.width(), 30), Qt.AlignCenter, self.text)
        if self.sub and self.width()>60:
            p.setPen(QColor("#9a9ab5")); f=p.font(); f.setPointSize(9 if self.width()>100 else 7); f.setBold(False); p.setFont(f)
            p.drawText(QRectF(0, self.height()/2+10, self.width(), 20), Qt.AlignCenter, self.sub)

class ShelfList(QListWidget):
    def __init__(self):
        super().__init__(); self.setDragEnabled(True); self.setDragDropMode(QAbstractItemView.DragOnly); self.setSelectionMode(QAbstractItemView.ExtendedSelection)
    def mimeData(self, items):
        m = QMimeData(); m.setUrls([QUrl.fromLocalFile(i.data(Qt.UserRole)) for i in items]); return m

class HotkeyFilter(QAbstractNativeEventFilter):
    def __init__(self, fn): super().__init__(); self.fn = fn
    def nativeEventFilter(self, eventType, message):
        try:
            if eventType == b"windows_generic_MSG":
                msg = ctypes.wintypes.MSG.from_address(int(message))
                if msg.message == 0x0312 and msg.wParam == 1: self.fn(); return True, 0
        except Exception: pass
        return False, 0

class Switch(QWidget):
    toggled = Signal(bool)
    def __init__(self, on=False, color="#7c5cff"):
        super().__init__(); self.on = bool(on); self.col = QColor(color); self.k = 1.0 if on else 0.0; self.setFixedSize(44, 24); self.setCursor(Qt.PointingHandCursor)
        self.an = QVariantAnimation(self); self.an.setDuration(140); self.an.valueChanged.connect(self._v)
    def _v(self, v): self.k = float(v); self.update()
    def isChecked(self): return self.on
    def setChecked(self, b): self.on = bool(b); self.k = 1.0 if self.on else 0.0; self.update()
    def mouseReleaseEvent(self, e):
        if e.button() == Qt.LeftButton:
            self.on = not self.on; self.an.stop(); self.an.setStartValue(float(self.k)); self.an.setEndValue(1.0 if self.on else 0.0); self.an.start(); self.toggled.emit(self.on)
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setPen(Qt.NoPen); o = QColor("#3a3a46"); k = self.k
        p.setBrush(QColor(int(o.red() + (self.col.red() - o.red()) * k), int(o.green() + (self.col.green() - o.green()) * k), int(o.blue() + (self.col.blue() - o.blue()) * k))); p.drawRoundedRect(self.rect(), 12, 12)
        p.setBrush(QColor("#ffffff")); p.drawEllipse(QRectF(3 + 20 * k, 3, 18, 18))

def apply_acrylic(hwnd, on, alpha=150, tint=(12, 9, 24)):
    """Desenfoque tipo vidrio de Windows (acrílico). Devuelve True si Windows lo aceptó."""
    try:
        class ACCENT(ctypes.Structure): _fields_ = [("AccentState", ctypes.c_int), ("AccentFlags", ctypes.c_int), ("GradientColor", ctypes.c_uint), ("AnimationId", ctypes.c_int)]
        class WCA(ctypes.Structure): _fields_ = [("Attribute", ctypes.c_int), ("Data", ctypes.c_void_p), ("SizeOfData", ctypes.c_size_t)]
        a = ACCENT(4 if on else 0, 2, (int(alpha) << 24) | (tint[2] << 16) | (tint[1] << 8) | tint[0], 0)
        d = WCA(19, ctypes.cast(ctypes.pointer(a), ctypes.c_void_p), ctypes.sizeof(a)); f = ctypes.windll.user32.SetWindowCompositionAttribute; f.argtypes = [ctypes.c_void_p, ctypes.POINTER(WCA)]
        return bool(f(hwnd, ctypes.byref(d)))
    except Exception: return False

# ---------- Control de medios de Windows (cualquier reproductor), vía winsdk
MEDIA = {"ok": None}
def media_available():
    if MEDIA["ok"] is None:
        try: import winsdk.windows.media.control; MEDIA["ok"] = os.name == "nt"
        except Exception: MEDIA["ok"] = False
    return MEDIA["ok"]
def media_run(fn):
    import asyncio
    try: return asyncio.run(fn())
    except Exception as e: print("media:", e); return None
async def _session():
    from winsdk.windows.media.control import GlobalSystemMediaTransportControlsSessionManager as M
    return (await M.request_async()).get_current_session()
async def media_state_async(known):
    s = await _session()
    if not s: return {}
    info = await s.try_get_media_properties_async(); pb = s.get_playback_info(); tl = s.get_timeline_properties()
    if not info.title: return {}
    st = {"title": info.title, "artist": info.artist or "", "dur": int(tl.end_time.total_seconds() * 1000), "prog": int(tl.position.total_seconds() * 1000),
          "playing": int(getattr(pb.playback_status, "value", pb.playback_status)) == 4, "ts": time.time(), "url": f"{info.title}|{info.artist}"}
    if info.thumbnail and st["url"] != known:
        try:
            from winsdk.windows.storage.streams import DataReader
            stm = await info.thumbnail.open_read_async(); n = int(stm.size); r = DataReader(stm); await r.load_async(n); buf = bytearray(n); r.read_bytes(buf); st["cover"] = bytes(buf)
        except Exception: pass
    return st
async def media_cmd_async(cmd, arg=0):
    s = await _session()
    if not s: return False
    if cmd == "toggle": return await s.try_toggle_play_pause_async()
    if cmd == "next": return await s.try_skip_next_async()
    if cmd == "prev": return await s.try_skip_previous_async()
    if cmd == "seek": return await s.try_change_playback_position_async(int(arg * 10000))
    return False

def _bar_style(acc): return "QProgressBar{background:#26262f;border:0;border-radius:3px;max-height:6px}QProgressBar::chunk{background:%s;border-radius:3px}" % acc
def _slider_style(acc): return ("QSlider::groove:horizontal{height:6px;background:#26262f;border-radius:3px}QSlider::sub-page:horizontal{background:%s;border-radius:3px}"
                                 "QSlider::handle:horizontal{background:#fff;width:14px;margin:-5px 0;border-radius:7px}" % acc)

class EqBars(QWidget):
    def __init__(self, color="#ff4d6d"):
        super().__init__(); self.color = QColor(color); self.phase=0.0; self.playing=False
        self.setFixedSize(96,96); self.t=QTimer(self, timeout=self._tick, interval=120)
    def set_playing(self, on):
        self.playing=bool(on); (self.t.start() if self.playing else self.t.stop()); self.update()
    def _tick(self): self.phase += 0.35; self.update()
    def paintEvent(self, _):
        p=QPainter(self); p.setRenderHint(QPainter.Antialiasing)
        p.setPen(Qt.NoPen); p.setBrush(QColor("#1b1b24")); p.drawRoundedRect(self.rect(),14,14)
        # music icon + bars
        c = QColor(self.color)
        draw_icon(p, "music", QRectF(28,18,40,40), QColor("#6a6a80"))
        bars=5; bw=8; gap=5; total=bars*bw+(bars-1)*gap; x0=(self.width()-total)/2; base=74
        for i in range(bars):
            h = 10 + 14*abs(math.sin(self.phase + i*0.7)) if self.playing else 8
            r=QRectF(x0+i*(bw+gap), base-h, bw, h)
            cc=QColor(c); cc.setAlpha(220 if self.playing else 110)
            p.setBrush(cc); p.drawRoundedRect(r,3,3)

class MusicPage(QWidget):
    def __init__(self, win):
        super().__init__(); self.w = win; self.st = {}; self._lyrics_key=""; self._lyrics=[]
        l = QVBoxLayout(self); l.setContentsMargins(18, 8, 18, 8); l.setSpacing(10)
        # progress
        prow = QHBoxLayout(); prow.setSpacing(10)
        self.t_left = QLabel("0:00"); self.t_left.setStyleSheet("color:#b8bac2;font:600 10pt 'Segoe UI'")
        self.t_right = QLabel("-0:00"); self.t_right.setStyleSheet("color:#b8bac2;font:600 10pt 'Segoe UI'")
        self.bar = QSlider(Qt.Horizontal); self.bar.setRange(0,1000); self.bar.setSingleStep(1)
        self.bar.setStyleSheet("QSlider::groove:horizontal{height:4px;background:#2b2b31;border-radius:2px}QSlider::sub-page:horizontal{background:#ffffff;border-radius:2px}QSlider::add-page:horizontal{background:#2b2b31;border-radius:2px}QSlider::handle:horizontal{background:#fff;width:10px;height:10px;margin:-3px 0;border-radius:5px}")
        self.bar.sliderReleased.connect(self.seek); self.bar.sliderPressed.connect(lambda: setattr(self,'_seeking',True))
        prow.addWidget(self.t_left); prow.addWidget(self.bar,1); prow.addWidget(self.t_right); l.addLayout(prow)
        # controls
        crow = QHBoxLayout(); crow.setSpacing(18)
        crow.addStretch()
        self.shuffle_on=False; self.repeat_on=False
        self.btn_shuffle = IconButton("shuffle", 30, self.toggle_shuffle, tip="Aleatorio")
        self.btn_prev = IconButton("prev", 34, lambda: win.music_cmd("prev"), tip="Anterior")
        self.btn_play = IconButton("play", 46, lambda: win.music_cmd("toggle"), accent="#ffffff", tip="Play/Pausa")
        self.btn_play.acc = QColor("#ffffff") # white circle
        self.btn_next = IconButton("next", 34, lambda: win.music_cmd("next"), tip="Siguiente")
        self.btn_repeat = IconButton("repeat", 30, self.toggle_repeat, tip="Repetir")
        for b in (self.btn_shuffle,self.btn_prev,self.btn_play,self.btn_next,self.btn_repeat): crow.addWidget(b,0,Qt.AlignVCenter)
        crow.addStretch(); l.addLayout(crow)
        # lyrics / status
        self.lyric_lbl = QLabel(""); self.lyric_lbl.setAlignment(Qt.AlignCenter); self.lyric_lbl.setWordWrap(True)
        self.lyric_lbl.setStyleSheet("color:#dfe1e7;font:500 11pt 'Segoe UI';padding-top:4px")
        self.msg = QLabel(""); self.msg.setAlignment(Qt.AlignCenter); self.msg.setStyleSheet("color:#7d7d96;font:9pt 'Segoe UI'")
        l.addWidget(self.lyric_lbl); l.addWidget(self.msg); l.addStretch()
        self.t = QTimer(self, timeout=self.tick, interval=400)
        self._seeking=False
        self.set_state({})
    def toggle_shuffle(self): self.shuffle_on=not self.shuffle_on; self.btn_shuffle.set_active(self.shuffle_on); self.btn_shuffle.update(); self.sync_spotify_modes()
    def toggle_repeat(self): self.repeat_on=not self.repeat_on; self.btn_repeat.set_active(self.repeat_on); self.btn_repeat.update(); self.sync_spotify_modes()
    def sync_spotify_modes(self):
        sp=Spotify(self.w.cfg)
        if not sp.connected(): return
        def run():
            try:
                sp.api("PUT", f"/me/player/shuffle?state={'true' if self.shuffle_on else 'false'}")
                sp.api("PUT", f"/me/player/repeat?state={'track' if self.repeat_on else 'off'}")
            except Exception: pass
        threading.Thread(target=run, daemon=True).start()
    def showEvent(self, e): self.t.start(); nt=getattr(self.w,'np_timer',None); 
    def hideEvent(self, e): self.t.stop()
    def set_state(self, st):
        self.st = st or {}
        if st:
            title=st.get('title') or 'Sin título'; artist=st.get('artist') or ''
            self.w.now_title.setText(title); self.w.now_artist.setText(artist or 'Reproducción local')
            self.btn_play.name = 'pause' if st.get('playing') else 'play'; self.btn_play.acc = QColor('#ffffff'); self.btn_play.update()
            self.msg.setText('') if st.get('title') else None
            self.ensure_lyrics(st)
        else:
            self.w.now_title.setText('Nada suena'); self.w.now_artist.setText('Conecta Spotify o reproduce algo')
            self.btn_play.name='play'; self.btn_play.acc=QColor('#ffffff'); self.btn_play.update()
            self.lyric_lbl.setText(''); self.msg.setText('Letras sincronizadas con LRCLIB cuando haya canción activa.')
        self.tick()
    def ensure_lyrics(self, st):
        if not self.w.cfg.get('lyrics_on',True): self.lyric_lbl.setText(''); return
        key=f"{st.get('artist','')}|{st.get('title','')}|{st.get('album','')}"
        if key==self._lyrics_key: return
        self._lyrics_key=key; self._lyrics=[]; self.lyric_lbl.setText('Buscando letra...')
        def run():
            txt = lrclib_fetch(st.get('artist',''), st.get('title',''), st.get('album',''), st.get('dur'))
            lines=parse_lrc(txt) if txt else []
            def apply():
                if self._lyrics_key==key: self._lyrics=lines; 
                if not lines: self.lyric_lbl.setText('')
            QTimer.singleShot(0, apply)
        threading.Thread(target=run, daemon=True).start()
    def tick(self):
        st=self.st or {}
        dur=max(1,int(st.get('dur',0))); pos=int(st.get('prog',0))
        if st.get('playing'): pos += int((time.time()-st.get('ts',time.time()))*1000)
        pos=clamp(pos,0,dur)
        if not getattr(self,'_seeking',False):
            self.bar.blockSignals(True); self.bar.setValue(int(1000*pos/dur)); self.bar.blockSignals(False)
        self.t_left.setText(fmt_mmss(pos)); self.t_right.setText(fmt_neg_remaining(max(0,dur-pos)))
        # header ring sync
        v,_,col=self.w.ring_state(); self.w.hdr_ring.set(v,"","",QColor(col)); self.w.compact_ring.set(v,"","",QColor(col))
        self.w.time_lbl_big.setText(datetime.now().strftime('%H:%M'))
        # lyrics
        if self.w.cfg.get('lyrics_on',True) and self._lyrics:
            off=float(self.w.cfg.get('lyrics_offset',0.3) or 0)
            line,_=lrc_line_at(self._lyrics, pos/1000.0 + off)
            if line != self.lyric_lbl.text(): self.lyric_lbl.setText(line)
        elif not st.get('title'): self.lyric_lbl.setText('')
    def seek(self):
        self._seeking=False
        st=self.st or {}; dur=int(st.get('dur',0) or 0)
        if dur<=0: return
        ms=int(dur*self.bar.value()/1000); st['prog']=ms; st['ts']=time.time(); self.w.music_seek(ms); self.tick()

class StatusPage(QWidget):
    def __init__(self, win):
        super().__init__(); self.w = win; self.rows = {}; acc = win.cfg["accent"]; self.bri_checked = False
        l = QVBoxLayout(self); l.setContentsMargins(16, 10, 16, 8); l.setSpacing(10)
        for key, name, slider in (("vol", "Volumen", 1), ("bri", "Brillo", 1), ("bat", "Batería", 0), ("cpu", "CPU", 0), ("ram", "Memoria", 0), ("dsk", "Disco", 0)):
            h = QHBoxLayout(); lab = QLabel(name); lab.setFixedWidth(76); lab.setStyleSheet("color:#bbb;font:10pt 'Segoe UI'")
            if slider: wd = QSlider(Qt.Horizontal); wd.setRange(0, 100); wd.setStyleSheet(_slider_style(acc))
            else: wd = QProgressBar(); wd.setRange(0, 100); wd.setTextVisible(False); wd.setStyleSheet(_bar_style(acc))
            val = QLabel("–"); val.setFixedWidth(120); val.setAlignment(Qt.AlignRight | Qt.AlignVCenter); val.setStyleSheet("color:#e8e8ff;font:10pt 'Segoe UI'")
            h.addWidget(lab); h.addWidget(wd, 1); h.addWidget(val); l.addLayout(h); self.rows[key] = (wd, val, lab)
        self.net = QLabel(); self.net.setStyleSheet("color:#9a9ab5;font:9.5pt 'Segoe UI'"); l.addWidget(self.net); l.addStretch()
        self.rows["vol"][0].valueChanged.connect(self.on_vol); self.rows["bri"][0].sliderReleased.connect(self.on_bri); self.t = QTimer(self, timeout=self.refresh, interval=2000)
    def showEvent(self, e):
        if not self.bri_checked:
            self.bri_checked = True
            try:
                import screen_brightness_control as sbc; v = sbc.get_brightness()[0]; self.rows["bri"][0].setValue(int(v)); self.rows["bri"][1].setText(f"{int(v)}%")
            except Exception:
                for x in self.rows["bri"]: x.hide()
        self.refresh(); self.t.start()
    def hideEvent(self, e): self.t.stop()
    def set(self, k, v, txt): self.rows[k][0].setValue(int(max(0, min(100, v)))); self.rows[k][1].setText(txt)
    def refresh(self):
        if psutil:
            try:
                b = psutil.sensors_battery(); self.set("bat", b.percent if b else 0, (f"{round(b.percent)}%" + (" ⚡" if b.power_plugged else "")) if b else "sin batería")
                vm = psutil.virtual_memory(); du = psutil.disk_usage(os.path.abspath(os.sep)); cpu = psutil.cpu_percent()
                self.set("cpu", cpu, f"{round(cpu)}%"); self.set("ram", vm.percent, f"{round(vm.percent)}% de {round(vm.total / 2**30)} GB"); self.set("dsk", du.percent, f"{round(du.free / 2**30)} GB libres")
            except Exception: pass
        if AudioUtilities and os.name == "nt":
            try:
                v, m = get_vol(); s = self.rows["vol"][0]; s.blockSignals(True); s.setValue(v); s.blockSignals(False); self.rows["vol"][1].setText("silencio" if m else f"{v}%")
            except Exception: pass
        n = getattr(self.w, "net_ok", None); self.net.setText("Internet: " + ("conectado" if n else "sin conexión" if n is False else "revisando…"))
    def on_vol(self, v):
        try: set_vol(v); self.rows["vol"][1].setText(f"{v}%")
        except Exception: pass
    def on_bri(self):
        v = self.rows["bri"][0].value(); self.rows["bri"][1].setText(f"{v}%")
        def run():
            try: import screen_brightness_control as sbc; sbc.set_brightness(v)
            except Exception: pass
        threading.Thread(target=run, daemon=True).start()

class RestPage(QWidget):
    def __init__(self, win):
        super().__init__(); self.w = win; self.t0 = time.time(); self.e = 0.0; self.ph = ""; self.sec = -1; l = QVBoxLayout(self); l.setContentsMargins(20, 8, 20, 8)
        self.msg = QLabel(""); self.msg.setAlignment(Qt.AlignCenter); self.msg.setStyleSheet("color:#cfeee9;font:600 14pt 'Segoe UI'")
        self.sub = QLabel(""); self.sub.setAlignment(Qt.AlignCenter); self.sub.setWordWrap(True); self.sub.setStyleSheet("color:#7d9d99;font:9.5pt 'Segoe UI'")
        l.addStretch(); l.addWidget(self.msg); l.addWidget(self.sub); self.tm = QTimer(self, timeout=self.tick, interval=50)
    def showEvent(self, e): self.t0 = time.time(); self.tm.start()
    def hideEvent(self, e): self.tm.stop()
    def tick(self):
        ph = ((time.time() - self.t0) % 8) / 4; k = ph if ph <= 1 else 2 - ph; self.e = 0.5 - 0.5 * math.cos(math.pi * k); name = "Inhala" if ph <= 1 else "Exhala"
        if name != self.msg.text(): self.msg.setText(name)
        s = int(time.time() // 1)
        if s != self.sec:
            self.sec = s; rt = self.w.rt
            self.sub.setText("Mira algo lejano por 20 segundos." + (f" Próximo aviso de descanso en {max(1, round(rt.remainingTime() / 60000))} min." if rt.isActive() else " Activa el aviso en Ajustes > Descanso."))
        self.update()
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setPen(Qt.NoPen); cx, cy = self.width() / 2, 92; r = 26 + 40 * self.e
        for i, a in ((3, 22), (2, 40), (1, 70)): c = QColor("#20b2a0"); c.setAlpha(a); p.setBrush(c); p.drawEllipse(QPointF(cx, cy), r + i * 9, r + i * 9)
        p.setBrush(QColor("#20b2a0")); p.drawEllipse(QPointF(cx, cy), r, r)

# ---------- Señales ----------
class Bus(QObject): reply = Signal(str); heard = Signal(str); notify = Signal(str); notify2 = Signal(str); now = Signal(str); net = Signal(bool); music = Signal(dict)


SCROLL_CSS = """
QScrollBar:vertical{background:transparent;width:6px;margin:2px;}
QScrollBar::handle:vertical{background:#3a3a46;min-height:24px;border-radius:3px;}
QScrollBar::handle:vertical:hover{background:#5a5a6a;}
QScrollBar::add-line:vertical,QScrollBar::sub-line:vertical{height:0;}
QScrollBar::add-page:vertical,QScrollBar::sub-page:vertical{background:none;}
QScrollBar:horizontal{background:transparent;height:6px;margin:2px;}
QScrollBar::handle:horizontal{background:#3a3a46;min-width:24px;border-radius:3px;}
QScrollBar::handle:horizontal:hover{background:#5a5a6a;}
QScrollBar::add-line:horizontal,QScrollBar::sub-line:horizontal{width:0;}
QScrollBar::add-page:horizontal,QScrollBar::sub-page:horizontal{background:none;}
"""
SET_STYLE = ("QDialog{background:transparent}QLabel{color:#e6e6ee}QLabel#h{font:600 16pt 'Segoe UI';margin-bottom:8px}QCheckBox{color:#e6e6ee;spacing:8px}"
  "QListWidget{background:#121216;color:#e6e6ee;border:0;border-radius:12px;font:10.5pt 'Segoe UI';padding:6px}QListWidget::item{padding:7px;border-radius:8px}"
  "QListWidget::item:selected{background:#2a2a33}QLineEdit,QSpinBox,QComboBox,QPlainTextEdit{background:#23232b;color:#fff;border:0;border-radius:8px;padding:6px}"
  "QPushButton{background:#7c5cff;color:white;border:0;border-radius:8px;padding:8px 14px}QPushButton:hover{background:#6a4bf0}" + SCROLL_CSS)
TABSTYLE = "QTabWidget::pane{border:0}QTabBar::tab{background:#1c1c24;color:#bbb;padding:6px 10px;border-radius:8px;margin-right:4px}QTabBar::tab:selected{background:#7c5cff;color:#fff}"
LISTST = "background:#111;color:#eee;border:0;border-radius:10px;font:10.5pt 'Segoe UI'" + SCROLL_CSS
BTN = "QPushButton{background:#2a2a36;color:#eee;border-radius:8px;padding:7px 12px}QPushButton:hover{background:#3a3a4a}"

# ---------- Ajustes (menú lateral con secciones) ----------

class SectionCard(QFrame):
    def __init__(self, title=""):
        super().__init__(); self.setStyleSheet("QFrame{background:#15161b;border:1px solid #25262d;border-radius:14px;} QLabel{color:#e7e7ec;font:10pt 'Segoe UI';}")
        self.l = QVBoxLayout(self); self.l.setContentsMargins(14,12,14,12); self.l.setSpacing(10)
        if title:
            lbl=QLabel(title); lbl.setStyleSheet("color:#ffffff;font:600 11pt 'Segoe UI'"); self.l.addWidget(lbl)
    def add_row(self, left, right=None):
        w=QWidget(); h=QHBoxLayout(w); h.setContentsMargins(0,0,0,0); h.setSpacing(10)
        if isinstance(left,str): left=QLabel(left)
        if isinstance(left,QWidget): left.setStyleSheet("color:#e7e7ec;font:10pt 'Segoe UI'")
        h.addWidget(left,1)
        if right is not None: h.addWidget(right,0,Qt.AlignRight|Qt.AlignVCenter)
        self.l.addWidget(w); return w

class Segmented(QWidget):
    changed = Signal(str)
    def __init__(self, options, value=None):
        super().__init__(); self.opts=list(options); self.val=value if value in self.opts else (self.opts[0] if self.opts else "")
        h=QHBoxLayout(self); h.setContentsMargins(0,0,0,0); h.setSpacing(6); self.btns={}
        for o in self.opts:
            b=QPushButton(o); b.setCheckable(True); b.setCursor(Qt.PointingHandCursor); b.clicked.connect(lambda _=False, k=o: self.set_value(k,True))
            h.addWidget(b); self.btns[o]=b
        self._sync()
    def _sync(self):
        for o,b in self.btns.items():
            on=o==self.val
            b.setChecked(on)
            b.setStyleSheet(f"QPushButton{{background:{'#7c5cff' if on else '#23242b'};color:{'white' if on else '#d7d7dc'};border:1px solid {'#7c5cff' if on else '#343640'};border-radius:8px;padding:6px 10px;font:600 9.5pt 'Segoe UI'}}")
    def set_value(self, v, emit=False):
        if v in self.opts: self.val=v; self._sync(); 
        if emit: self.changed.emit(self.val)
    def value(self): return self.val

class PreviewCard(QFrame):
    clicked = Signal()
    def __init__(self, title, subtitle="", selected=False):
        super().__init__(); self.selected=selected; self.setCursor(Qt.PointingHandCursor)
        self.setStyleSheet("QFrame{background:#14151a;border:1px solid #2a2c34;border-radius:12px;} QLabel{border:none;}")
        self.l=QVBoxLayout(self); self.l.setContentsMargins(10,10,10,10); self.l.setSpacing(6)
        self.preview=QLabel(); self.preview.setFixedHeight(74); self.preview.setAlignment(Qt.AlignCenter); self.preview.setStyleSheet("background:#0d0e12;border-radius:8px;")
        self.title=QLabel(title); self.title.setStyleSheet("color:#fff;font:600 10pt 'Segoe UI'")
        self.sub=QLabel(subtitle); self.sub.setStyleSheet("color:#9a9ab0;font:9pt 'Segoe UI'"); self.sub.setWordWrap(True)
        self.l.addWidget(self.preview); self.l.addWidget(self.title); self.l.addWidget(self.sub)
        self.set_selected(selected)
    def mousePressEvent(self,e):
        if e.button()==Qt.LeftButton: self.clicked.emit()
    def set_selected(self,on):
        self.selected=bool(on)
        self.setStyleSheet(f"QFrame{{background:#14151a;border:1px solid {'#7c5cff' if on else '#2a2c34'};border-radius:12px;}} QLabel{{border:none;}}")

class Settings(QDialog):
    def __init__(self, cfg, parent=None):
        super().__init__(parent); self.setWindowFlags(Qt.Window | Qt.FramelessWindowHint)
        self.setAttribute(Qt.WA_TranslucentBackground); self.cfg=cfg; self.w={}; self.accent=cfg.get("accent","#7c5cff"); self._drag=None
        self.resize(980, 720); self.setStyleSheet("QDialog{background:transparent} QLabel{color:#e7e7ec;font:10pt 'Segoe UI'}" + SCROLL_CSS)
        root=QVBoxLayout(self); root.setContentsMargins(16,14,16,16); root.setSpacing(10)
        hdr=QHBoxLayout(); title=QLabel("Ajustes"); title.setStyleSheet("color:#fff;font:700 20pt 'Segoe UI'"); hdr.addWidget(title); hdr.addStretch(); hdr.addWidget(IconButton("close",30,self.reject,tip="Cerrar")); root.addLayout(hdr)
        body=QHBoxLayout(); body.setSpacing(14)
        self.nav=QListWidget(); self.nav.setFixedWidth(230); self.nav.setIconSize(QSize(30,30))
        self.nav.setStyleSheet("QListWidget{background:#121318;border:1px solid #25262d;border-radius:14px;padding:8px;color:#e7e7ec;font:10.5pt 'Segoe UI'} QListWidget::item{padding:8px;border-radius:10px;margin:2px 0} QListWidget::item:selected{background:#23252d;color:#fff}"+SCROLL_CSS)
        self.stack=QStackedWidget()
        pages=[
            ("General","#7b8794","settings",self.p_general),
            ("Display","#5b8cff","grid",self.p_display),
            ("Pages","#34c759","pages",self.p_pages),
            ("Appearance","#a855f7","settings",self.p_appearance),
            ("Music and lyrics","#ff4d6d","music",self.p_music),
            ("Notifications & Widgets","#f59e0b","bell",self.p_notif_widgets),
            ("Ask AENZORIA","#7c5cff","chat",self.p_ask),
            ("To-do","#2fb457","tasks",self.p_todo),
            ("Pomodoro","#8a6cf0","timer",self.p_pomo),
            ("Water","#2f9bff","drop",self.p_water),
            ("Shelf & HUD","#f5a623","tray",self.p_shelf_hud),
            ("About","#8e8e93","settings",self.p_about),
        ]
        for name,col,icn,fn in pages:
            it=QListWidgetItem(QIcon(self.ico(col, name[:1], icn)), "  "+name); self.nav.addItem(it); self.stack.addWidget(self._wrap(fn()))
        self.nav.currentRowChanged.connect(self.stack.setCurrentIndex); self.nav.setCurrentRow(0)
        body.addWidget(self.nav); body.addWidget(self.stack,1); root.addLayout(body,1)
        foot=QHBoxLayout(); foot.addStretch(); cancel=QPushButton("Cancelar"); cancel.setStyleSheet(BTN); cancel.clicked.connect(self.reject); saveb=QPushButton("Guardar"); saveb.clicked.connect(self.ok); foot.addWidget(cancel); foot.addWidget(saveb); root.addLayout(foot)
    def _wrap(self,w):
        sc=QScrollArea(); sc.setWidgetResizable(True); sc.setFrameShape(QFrame.NoFrame); sc.setStyleSheet("QScrollArea{background:transparent;border:0}"+SCROLL_CSS); sc.setWidget(w); return sc
    def paintEvent(self,_):
        p=QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setBrush(QColor(18,19,24,245)); p.setPen(QPen(QColor(255,255,255,20),1)); p.drawRoundedRect(self.rect().adjusted(1,1,-1,-1),20,20)
    def mousePressEvent(self,e):
        if e.position().y()<56: self._drag=e.globalPosition().toPoint()-self.frameGeometry().topLeft()
    def mouseMoveEvent(self,e):
        if self._drag and e.buttons()&Qt.LeftButton: self.move(e.globalPosition().toPoint()-self._drag)
    def mouseReleaseEvent(self,e): self._drag=None
    def ico(self,c,g,name=None):
        px=QPixmap(30,30); px.fill(Qt.transparent); p=QPainter(px); p.setRenderHint(QPainter.Antialiasing)
        p.setBrush(QColor(c)); p.setPen(Qt.NoPen); p.drawRoundedRect(0,0,30,30,9,9)
        draw_icon(p, name or 'settings', QRectF(6,6,18,18), QColor('white'), glow=True); p.end(); return px
    def get(self,k):
        d=self.cfg
        for p in k.split('.'): d=d[p]
        return d
    def setv(self,k,v):
        d=self.cfg; ps=k.split('.')
        for p in ps[:-1]: d=d.setdefault(p,{})
        d[ps[-1]]=v
    def add_switch(self, card, label, key):
        sw=Switch(bool(self.get(key)) if '.' not in key else bool(self.get(key)), "#34c759"); card.add_row(label, sw); self.w[key]=('b',sw); return sw
    def add_combo(self, card, label, key, items):
        cb=QComboBox(); cb.addItems([str(x) for x in items]); cb.setCurrentText(str(self.get(key))); cb.setStyleSheet("QComboBox{background:#23242b;color:#fff;border:1px solid #343640;border-radius:8px;padding:6px 10px;min-width:140px}")
        card.add_row(label,cb); self.w[key]=('c',cb); return cb
    def add_seg(self, card, label, key, items):
        seg=Segmented(items, str(self.get(key))); card.add_row(label,seg); self.w[key]=('seg',seg); return seg
    def add_spin(self, card, label, key, lo, hi, suffix=""):
        sp=QSpinBox(); sp.setRange(lo,hi); sp.setValue(int(self.get(key))); sp.setSuffix(suffix); sp.setStyleSheet("QSpinBox{background:#23242b;color:#fff;border:1px solid #343640;border-radius:8px;padding:6px 10px;min-width:120px}")
        card.add_row(label,sp); self.w[key]=('i',sp); return sp
    def add_text(self, card, label, key, pw=False):
        e=QLineEdit(str(self.get(key) or "")); e.setEchoMode(QLineEdit.Password if pw else QLineEdit.Normal); e.setStyleSheet("QLineEdit{background:#23242b;color:#fff;border:1px solid #343640;border-radius:8px;padding:8px 10px;min-width:280px}")
        card.add_row(label,e); self.w[key]=('s',e); return e
    def page(self):
        w=QWidget(); l=QVBoxLayout(w); l.setContentsMargins(4,4,16,20); l.setSpacing(12); return w,l

    def p_general(self):
        w,l=self.page(); c=SectionCard("General")
        self.add_switch(c,"Iniciar con Windows","autostart")
        self.add_seg(c,"Tamaño del notch","notch_scale",["Auto","100%","115%","130%","150%"])
        self.add_switch(c,"Notch minimalista (ocultar cuando no suena nada)","minimal")
        self.add_switch(c,"Mascota del notch","show_mascot")
        self.add_switch(c,"Fecha y hora","show_clock")
        self.add_switch(c,"Sonidos de interfaz","sounds")
        self.add_switch(c,"Ocultar en pantalla completa (juegos/videos)","hide_fs")
        l.addWidget(c)
        g=SectionCard("Cuenta de Google")
        self.add_text(g,"Google Client ID","google_id")
        self.add_text(g,"Google Client Secret","google_secret",True)
        g.l.addWidget(QLabel(f"Redirect URI: <b>{GOOGLE_REDIRECT}</b><br>APIs: Gmail, Calendar, Drive, YouTube Data v3."))
        row=QHBoxLayout(); b=QPushButton("Conectar Google"); b.clicked.connect(self.google_login); b2=QPushButton("Desconectar"); b2.setStyleSheet(BTN); b2.clicked.connect(self.google_logout)
        row.addWidget(b); row.addWidget(b2); row.addStretch(); rw=QWidget(); rw.setLayout(row); g.l.addWidget(rw)
        self.gllbl=QLabel(("Conectado como "+self.cfg.get('google_email','')) if self.cfg.get('google_tok',{}).get('refresh_token') else "No conectado"); g.l.addWidget(self.gllbl)
        l.addWidget(g); l.addStretch(); return w

    def p_display(self):
        w,l=self.page(); c=SectionCard("Anillo junto al reloj")
        row=QWidget(); rh=QHBoxLayout(row); rh.setContentsMargins(0,0,0,0); rh.setSpacing(10)
        self.ring_cards={}
        for name,sub in [("Auto","Dinámico"),("Batería","Estado de batería"),("Agua","Progreso de agua"),("To-do","Tareas completadas"),("Off","Sin anillo")]:
            card=PreviewCard(name,sub, self.cfg.get('ring_mode')==name)
            card.clicked.connect(lambda n=name: self._set_ring(n))
            self.ring_cards[name]=card; rh.addWidget(card)
        c.l.addWidget(row); l.addWidget(c)
        m=SectionCard("Monitor")
        scrs=QApplication.screens(); idx=min(int(self.cfg.get('monitor',0)), max(0,len(scrs)-1))
        g=scrs[idx].geometry() if scrs else None
        box=QFrame(); box.setStyleSheet("QFrame{background:#101116;border:1px solid #2a2c34;border-radius:12px}")
        bl=QVBoxLayout(box); bl.setContentsMargins(16,16,16,16)
        mon=QLabel(); mon.setFixedSize(260,150); mon.setAlignment(Qt.AlignCenter)
        pm=QPixmap(260,150); pm.fill(Qt.transparent); qp=QPainter(pm); qp.setRenderHint(QPainter.Antialiasing)
        qp.setBrush(QColor('#1a1c22')); qp.setPen(QPen(QColor('#4a4d57'),2)); qp.drawRoundedRect(20,10,220,110,10,10)
        qp.setPen(QPen(QColor('#7c5cff'),3)); qp.drawLine(110,10,150,10)
        qp.setPen(QColor('#d7d7dc')); qp.setFont(QFont('Segoe UI',10)); qp.drawText(QRectF(20,122,220,20),Qt.AlignCenter, f"{g.width()} × {g.height()} - Main" if g else "1920 × 1080 - Main")
        qp.end(); mon.setPixmap(pm); bl.addWidget(mon,0,Qt.AlignHCenter)
        cb=QComboBox(); [cb.addItem(f"Monitor {i+1} ({s.geometry().width()}x{s.geometry().height()})", i) for i,s in enumerate(scrs or [])]
        cb.setCurrentIndex(idx); cb.setStyleSheet("QComboBox{background:#23242b;color:#fff;border:1px solid #343640;border-radius:8px;padding:6px 10px}")
        cb.currentIndexChanged.connect(lambda _ : self.setv('monitor', int(cb.currentData() or 0)))
        self.w['monitor']=('monitor_cb',cb); bl.addWidget(cb,0,Qt.AlignHCenter)
        m.l.addWidget(box); l.addWidget(m); l.addStretch(); self._set_ring(self.cfg.get('ring_mode','Auto'), False); return w
    def _set_ring(self,name,savev=True):
        self.cfg['ring_mode']=name
        for k,c in self.ring_cards.items(): c.set_selected(k==name)
        if savev: self.w['ring_mode']=('const','Auto')

    def p_pages(self):
        w,l=self.page(); c=SectionCard("Páginas del dock")
        self.pages_list=QListWidget(); self.pages_list.setDragDropMode(QAbstractItemView.InternalMove); self.pages_list.setDefaultDropAction(Qt.MoveAction)
        self.pages_list.setStyleSheet("QListWidget{background:#101116;border:1px solid #2a2c34;border-radius:12px;padding:8px;color:#fff} QListWidget::item{padding:10px;border-radius:8px;margin:2px;background:#17181d}"+SCROLL_CSS)
        labels={"music":"Música","pomo":"Pomodoro","water":"Agua","shelf":"Shelf","tasks":"To-Do","chat":"Ask AENZORIA","status":"Widgets"}
        order=[p for p in self.cfg.get('pages',[]) if p.get('id') in labels]
        for i,pd in enumerate(order,1):
            it=QListWidgetItem(f"{i}.  {labels.get(pd['id'],pd['id'])}"); it.setData(Qt.UserRole,pd['id']); it.setFlags(it.flags()|Qt.ItemIsUserCheckable|Qt.ItemIsDragEnabled|Qt.ItemIsEnabled|Qt.ItemIsSelectable)
            it.setCheckState(Qt.Checked if pd.get('on',True) else Qt.Unchecked); self.pages_list.addItem(it)
        c.l.addWidget(self.pages_list); c.l.addWidget(QLabel("Arrastra para reordenar. Activa/desactiva con los interruptores verdes."))
        self.w['pages']=('pages_list',self.pages_list); l.addWidget(c); l.addStretch(); return w

    def p_appearance(self):
        w,l=self.page(); c=SectionCard("Estilo")
        row=QWidget(); rh=QHBoxLayout(row); rh.setSpacing(10)
        self.style_cards={}
        for name,sub in [("Classic","Pegado al borde superior"),("Floating","Flotando debajo del borde")]:
            card=PreviewCard(name,sub,self.cfg.get('style')==name); card.clicked.connect(lambda n=name:self._set_style(n)); self.style_cards[name]=card; rh.addWidget(card)
        c.l.addWidget(row); self.add_switch(c,"Glass (desenfoque detrás del notch)","glass")
        self.add_spin(c,"Glass tint","glass_tint",0,100," %")
        self.add_seg(c,"Abrir notch","open_mode",["Hover","Click"])
        self.add_switch(c,"Iconos de página","page_icons")
        self.add_seg(c,"Velocidad de animación","anim_speed",["Normal","Fast"])
        self.add_switch(c,"Motion blur","motion_blur")
        l.addWidget(c); l.addStretch(); self._set_style(self.cfg.get('style','Classic'),False); return w
    def _set_style(self,name,savev=True):
        self.cfg['style']=name
        for k,c in self.style_cards.items(): c.set_selected(k==name)

    def p_music(self):
        w,l=self.page(); c=SectionCard("Music and lyrics")
        self.add_switch(c,"Mostrar letras sincronizadas en vivo (LRCLIB)","lyrics_on")
        self.add_seg(c,"Adelanto de letra","lyrics_offset",["Off","0.3 s","0.6 s","1 s"])
        l.addWidget(c)
        s=SectionCard("Spotify y Windows Media")
        self.add_text(s,"Client ID de Spotify","spotify_id")
        self.add_text(s,"Client Secret de Spotify (opcional)","spotify_secret",True)
        s.l.addWidget(QLabel(f"Redirect URI Spotify: <b>{SP_REDIRECT}</b>"))
        row=QHBoxLayout(); b=QPushButton("Conectar Spotify"); b.clicked.connect(self.spot_login); b2=QPushButton("Desconectar"); b2.setStyleSheet(BTN); b2.clicked.connect(self.spot_logout)
        row.addWidget(b); row.addWidget(b2); row.addStretch(); rw=QWidget(); rw.setLayout(row); s.l.addWidget(rw)
        self.splbl=QLabel("Conectado" if self.cfg.get('spotify_tok',{}).get('refresh_token') else "No conectado"); s.l.addWidget(self.splbl)
        s.l.addWidget(QLabel("También usa Windows Media Session (SMTC) para leer/controlar Spotify Desktop, navegador u otras apps."))
        l.addWidget(s); l.addStretch(); return w

    def p_notif_widgets(self):
        w,l=self.page(); c=SectionCard("Notifications")
        self.add_switch(c,"Notificaciones en el notch","notch_notifications")
        self.add_switch(c,"Vista previa de mensajes","message_preview")
        self.add_switch(c,"Página Today","today_page")
        l.addWidget(c)
        c2=SectionCard("Widgets activos")
        for k,label in [("week","Esta semana"),("water","Agua"),("worldclock","Reloj mundial"),("battery","Batería"),("weather","Clima")]:
            sw=Switch(bool(self.cfg.get('widgets',{}).get(k,False)),"#34c759"); c2.add_row(label,sw); self.w[f"widgets.{k}"]=('b',sw)
        l.addWidget(c2); l.addStretch(); return w

    def p_ask(self):
        w,l=self.page(); c=SectionCard("Ask AENZORIA")
        self.add_text(c,"Gemini API Key","gemini_key",True)
        c.l.addWidget(QLabel("El atajo global invoca el chat desde cualquier ventana."))
        self.add_switch(c,"Atajo global habilitado","hotkey")
        ks=QKeySequenceEdit(QKeySequence(self.cfg.get('hotkey_seq','Ctrl+Alt+Space'))); ks.setStyleSheet("QKeySequenceEdit{background:#23242b;color:#fff;border:1px solid #343640;border-radius:8px;padding:6px 10px}")
        c.add_row("Atajo global",ks); self.w['hotkey_seq']=('ks',ks)
        self.add_combo(c,"Proveedor IA","provider",["Gemini","Claude","OpenAI","Otra"])
        l.addWidget(c); l.addStretch(); return w

    def p_todo(self):
        w,l=self.page(); c=SectionCard("To-do")
        self.add_switch(c,"Recordatorio al iniciar tarea","task_remind_start")
        self.add_switch(c,"Recordatorio al terminar tarea","task_remind_end")
        self.add_seg(c,"Tiempo de posponer","task_snooze",["5 min","10 min","15 min"])
        self.add_seg(c,"Inicio de semana","week_start",["Lunes","Domingo"])
        self.add_seg(c,"Vista","task_view",["Mes","Semana"])
        self.add_switch(c,"Sincronizar con Google Calendar","task_calendar_sync")
        l.addWidget(c); l.addStretch(); return w

    def p_pomo(self):
        w,l=self.page(); c=SectionCard("Pomodoro")
        self.add_spin(c,"Focus","pomo_work",1,120," min")
        self.add_spin(c,"Short break","pomo_break",1,60," min")
        self.add_spin(c,"Long break","pomo_long",1,60," min")
        self.add_switch(c,"Iniciar siguiente ciclo automáticamente","pomo_auto")
        l.addWidget(c); l.addStretch(); return w

    def p_water(self):
        w,l=self.page(); c=SectionCard("Water")
        self.add_seg(c,"Meta diaria","water_goal_l",["1.5 L","2 L","2.5 L","3 L"])
        self.add_spin(c,"Tamaño de botella","water_bottle_ml",100,2000," ml")
        self.add_text(c,"Horario activo inicio","water_start")
        self.add_text(c,"Horario activo fin","water_end")
        b=QPushButton("Reset progreso de hoy"); b.setStyleSheet(BTN); b.clicked.connect(self._reset_water); c.l.addWidget(b)
        self.water_today_lbl=QLabel(self._water_text()); c.l.addWidget(self.water_today_lbl)
        l.addWidget(c); l.addStretch(); return w
    def _water_text(self):
        ml=int(self.cfg.get('water_ml',0)); goal=int(float(self.cfg.get('water_goal_l',2.0))*1000)
        return f"Progreso de hoy: {ml/1000:.2f} L / {goal/1000:.2f} L"
    def _reset_water(self):
        self.cfg['water_ml']=0; self.cfg['water_day']=datetime.now().strftime('%Y-%m-%d'); save(self.cfg)
        if hasattr(self,'water_today_lbl'): self.water_today_lbl.setText(self._water_text())

    def p_shelf_hud(self):
        w,l=self.page(); c=SectionCard("Shelf")
        c.l.addWidget(QLabel("El Shelf acepta archivos arrastrados al notch y mantiene portapapeles/archivos recientes."))
        l.addWidget(c)
        h=SectionCard("HUD & popups")
        self.add_switch(h,"HUD emergente","hud_on")
        self.add_switch(h,"Volumen","hud_volume")
        self.add_switch(h,"Brillo","hud_brightness")
        self.add_switch(h,"Batería","hud_battery")
        self.add_switch(h,"Internet/USB","hud_net")
        l.addWidget(h); l.addStretch(); return w

    def p_about(self):
        w,l=self.page(); c=SectionCard()
        c.l.setAlignment(Qt.AlignTop|Qt.AlignHCenter)
        logo=QLabel(); px=QPixmap(asset('aenzoria_icono.png'))
        if not px.isNull(): logo.setPixmap(px.scaled(96,96,Qt.KeepAspectRatio,Qt.SmoothTransformation))
        logo.setAlignment(Qt.AlignCenter)
        name=QLabel("AENZORIA"); name.setStyleSheet("color:#fff;font:700 24pt 'Segoe UI'"); name.setAlignment(Qt.AlignCenter)
        ver=QLabel("Versión 1.3.1"); ver.setStyleSheet("color:#9a9ab0;font:11pt 'Segoe UI'"); ver.setAlignment(Qt.AlignCenter)
        desc=QLabel("Asistente flotante estilo Nusa, con mascota robot-gato, integraciones reales y persistencia local."); desc.setWordWrap(True); desc.setAlignment(Qt.AlignCenter)
        c.l.addWidget(logo); c.l.addWidget(name); c.l.addWidget(ver); c.l.addWidget(desc)
        btn=QPushButton("Abrir carpeta de datos"); btn.setStyleSheet(BTN); btn.clicked.connect(lambda: os.startfile(CFG_DIR) if os.name=='nt' else None)
        c.l.addWidget(btn,0,Qt.AlignHCenter)
        l.addWidget(c); l.addStretch(); return w

    def spot_login(self):
        self._collect_values()
        self.splbl.setText('Esperando login en el navegador...')
        def run(): r=Spotify(self.cfg).login(); QTimer.singleShot(0, lambda: self.splbl.setText(r))
        threading.Thread(target=run,daemon=True).start()
    def spot_logout(self):
        self.cfg['spotify_tok']={}; self.cfg['spotify_user']=''; save(self.cfg)
        if hasattr(self,'splbl'): self.splbl.setText('No conectado')
    def google_login(self):
        self._collect_values(); self.gllbl.setText('Esperando login en el navegador...')
        def run():
            r=Google(self.cfg).login()
            msg = ("Conectado como "+self.cfg.get('google_email','')) if self.cfg.get('google_tok',{}).get('refresh_token') else r
            QTimer.singleShot(0, lambda: self.gllbl.setText(msg))
        threading.Thread(target=run,daemon=True).start()
    def google_logout(self):
        Google(self.cfg).logout()
        if hasattr(self,'gllbl'): self.gllbl.setText('No conectado')

    def _collect_values(self):
        for k,(kind,wd) in self.w.items():
            if kind=='b': self.setv(k,bool(wd.isChecked()))
            elif kind=='i': self.setv(k,int(wd.value()))
            elif kind=='c': self.setv(k,wd.currentText())
            elif kind=='s': self.setv(k,wd.text().strip())
            elif kind=='seg':
                val=wd.value()
                if k=='lyrics_offset': val={'Off':0,'0.3 s':0.3,'0.6 s':0.6,'1 s':1.0}.get(val,0.3)
                if k=='task_snooze': val=int(str(val).split()[0])
                if k=='water_goal_l': val=float(str(val).replace(' L','').strip())
                self.setv(k,val)
            elif kind=='ks': self.setv(k, wd.keySequence().toString(QKeySequence.PortableText) or 'Ctrl+Alt+Space')
            elif kind=='monitor_cb': self.setv('monitor', int(wd.currentData() or 0))
            elif kind=='pages_list':
                items=[]
                for i in range(wd.count()):
                    it=wd.item(i); items.append({'id':it.data(Qt.UserRole),'on':it.checkState()==Qt.Checked})
                self.cfg['pages']=items
        self.cfg['ring_mode']=self.cfg.get('ring_mode','Auto')
        self.cfg['style']=self.cfg.get('style','Classic')
        self.cfg['accent']=self.accent
        # sync gemini
        if self.cfg.get('gemini_key'): self.cfg.setdefault('keys',{})['Gemini']=self.cfg['gemini_key']
        if self.cfg.get('keys',{}).get('Gemini'): self.cfg['gemini_key']=self.cfg['keys']['Gemini']
        self.cfg['hover_open']=self.cfg.get('open_mode','Hover')=='Hover'
        self.cfg['auto_close']=True if self.cfg.get('open_mode','Hover')=='Hover' else self.cfg.get('auto_close',True)
        save(self.cfg)
    def ok(self):
        self._collect_values()
        try: set_autostart(bool(self.cfg.get('autostart')))
        except Exception: pass
        self.accept()
# ---------- Ventana principal (notch flotante) ----------
class Notch(QWidget):
    def __init__(self, cfg):
        super().__init__(); self.cfg = cfg; self.history = []; self.attach = None; self.bus = Bus(); self.expanded = False; self.glass_ok = False; self._gk = None
        self.mst={}; self.lyrics=[]; self.lyrics_key=""; self.cover_url=""; self.cover_key=""; self.music_txt=""
        self.setWindowFlags(self.flags()); self.setAttribute(Qt.WA_TranslucentBackground); self.setWindowTitle("AENZORIA"); self.setWindowIcon(cat_icon(cfg["accent"]))
        self.tts = None
        root = QVBoxLayout(self); root.setContentsMargins(10, 6, 10, 8); root.setSpacing(0)
        self.topbar = QWidget(); self.topbar.setMouseTracking(True); self.topbar.setCursor(Qt.PointingHandCursor); top = QHBoxLayout(self.topbar); top.setContentsMargins(6, 0, 6, 0); top.setSpacing(8)
        self.mascot = Mascot(cfg); self.mascot.setFixedSize(34,34)
        self.clock = QLabel("--:--"); self.clock.setStyleSheet("color:#FFFFFF;font:700 18pt 'Segoe UI';letter-spacing:0.5px")
        self.compact_sub = QLabel("AENZORIA"); self.compact_sub.setStyleSheet("color:#8b8f98;font:500 8.5pt 'Segoe UI'")
        left = QHBoxLayout(); left.setSpacing(8); left.addWidget(self.mascot,0,Qt.AlignVCenter)
        cv = QVBoxLayout(); cv.setSpacing(0); cv.setContentsMargins(0,0,0,0); cv.addWidget(self.clock); cv.addWidget(self.compact_sub)
        left.addLayout(cv)
        top.addLayout(left); top.addStretch()
        self.compact_ring = Ring(30, thick=4); self.compact_ring.set(self.ring_state()[0], "", "", QColor(self.ring_state()[2]))
        self.now = QLabel(""); self.now.setStyleSheet("color:#9a9ab5;font:9pt 'Segoe UI'"); self.now.hide()
        self.sysl = QLabel(""); self.sysl.setStyleSheet("color:#7d7d96;font:8.5pt 'Segoe UI'"); self.sysl.hide()
        top.addWidget(self.compact_ring,0,Qt.AlignVCenter)
        self.micb = IconButton("mic", 28, self.listen, tip="Hablar"); self.chev = IconButton("chev", 28, self.toggle, tip="Abrir o cerrar")
        self.micb.hide(); self.chev.hide()
        top.addWidget(self.micb); top.addWidget(self.chev)
        root.addWidget(self.topbar); self.openv = 0.0; self.FW, self.FH = 720, 420; self._pin = False; self.build_body(); root.addWidget(self.body); self.body.hide()
        self.anim = QVariantAnimation(self); self.anim.valueChanged.connect(self.on_anim); self.anim.finished.connect(self.anim_done)
        self.hover_t = QTimer(self, singleShot=True, timeout=self.hover_open_now); self.close_t = QTimer(self, singleShot=True, timeout=self.auto_close_now)
        self.bus.reply.connect(self.on_reply); self.bus.heard.connect(self.on_heard); self.bus.notify.connect(self.notify); self.bus.notify2.connect(lambda t: (setattr(self.mascot, 'happy', 40), self.say(t, False)))
        QTimer(self, timeout=self.tick_clock, interval=1000).start(); self.tick_clock()
        self.bus.music.connect(self.on_music); QTimer(self, timeout=self.fs_check, interval=2000).start(); self.np_timer = QTimer(self, timeout=self.np_poll, interval=5000); self.np_timer.start(); QTimer(self, timeout=self.mail_poll, interval=300000).start()
        self.init_sys(); lighten(); QTimer(self, timeout=trim_memory, interval=60000).start(); QTimer.singleShot(4000, trim_memory)
        self._ready = True; self.apply_cfg(); self.refresh_live(); self.np_poll(); QTimer.singleShot(600, self.greet)
    def floating(self): return self.cfg.get("style") in ("Floating","Flotante")
    def eff_top(self): return self.cfg["top_margin"] + (10 if self.floating() else 0)
    def ring_state(self):
        c=self.cfg; mode=c.get('ring_mode','Auto')
        def pick():
            if mode in ('Batería','Battery'): return 'battery'
            if mode=='Agua': return 'water'
            if mode=='To-do': return 'todo'
            if mode=='Off': return 'off'
            # Auto
            if getattr(self,'prun',False): return 'pomo'
            st=getattr(self,'mst',{}) or {}
            if st.get('title') and st.get('dur'): return 'music'
            if c.get('water_on'): return 'water'
            td,done=self.task_counts(); 
            if td>0: return 'todo'
            return 'battery'
        k=pick()
        if k=='music':
            st=getattr(self,'mst',{}) or {}; dur=max(1,int(st.get('dur',0))); pos=int(st.get('prog',0))
            if st.get('playing'): pos += int((time.time()-st.get('ts',time.time()))*1000)
            return (clamp(pos/dur,0,1), 'music', '#ff4d6d')
        if k=='pomo':
            tot=((c.get('pomo_work',25) if getattr(self,'pwork',True) else c.get('pomo_break',5))*60)
            return (clamp(1-(getattr(self,'pleft',tot)/max(1,tot)),0,1), 'pomo', '#8a6cf0')
        if k=='water':
            goal=max(1,int(float(c.get('water_goal_l',2.0))*1000)); ml=int(c.get('water_ml',0))
            return (clamp(ml/goal,0,1), 'water', '#2f9bff')
        if k=='todo':
            td,done=self.task_counts(); return (clamp(done/max(1,td),0,1) if td else 0, 'todo', '#2fb457')
        if k=='battery':
            pct=getattr(self,'battery_pct',None)
            return (clamp((pct or 0)/100,0,1), 'battery', '#34c759' if (pct or 0)>20 else '#f0a030')
        return (0,'off','#555555')
    def task_counts(self):
        t=self.cfg.get('tasks',[]); td=len(t); done=sum(1 for x in t if x.get('d')); return td,done
    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); c = self.cfg
        clip = (not self.floating()) and c.get("top_margin",0) == 0 and not self.expanded
        r = self.rect().adjusted(1, -30 if clip else 1, -1, -1)
        # Nusa-like black pill
        base = QColor(11,11,15, 245 if not (c.get('glass') and self.glass_ok) else int(220 - c.get('glass_tint',35)*1.2))
        p.setPen(Qt.NoPen); p.setBrush(base); p.drawRoundedRect(r, 24, 24)
        if c.get('glass') and self.glass_ok:
            p.setBrush(QColor(255,255,255,10)); p.drawRoundedRect(r,24,24)
        p.setBrush(Qt.NoBrush); p.setPen(QPen(QColor(255,255,255,18), 1)); p.drawRoundedRect(r.adjusted(1,1,-1,-1),23,23)
    def showEvent(self, e): self._gk = None; self.update_glass()
    def resizeEvent(self, e): super().resizeEvent(e); self.update_region()
    def update_region(self):
        # Keep full window hit-testing; clipping region caused dead clicks on some setups.
        if os.name != "nt": return
        try: ctypes.windll.user32.SetWindowRgn(int(self.winId()), None, True)
        except Exception: pass
    def update_glass(self):
        c = self.cfg; key = (c["glass"], c["glass_level"], self.floating(), c["top_margin"])
        if os.name != "nt" or not self.isVisible() or key == self._gk: return
        self._gk = key; hwnd = int(self.winId())
        if c["glass"]: self.glass_ok = apply_acrylic(hwnd, True, alpha=int(40 + c["glass_level"] * 1.6)); self.update_region()
        else:
            self.glass_ok = False; apply_acrylic(hwnd, False)
            try: ctypes.windll.user32.SetWindowRgn(hwnd, None, True)
            except Exception: pass
        self.update()
    def place(self):
        self.adjustSize(); sc = QApplication.screens(); g = sc[min(self.cfg["monitor"], len(sc) - 1)].geometry(); p = self.cfg["pos"]
        x = g.center().x() - self.width() // 2 if p == "Centro" else (g.left() + 20 if p == "Izquierda" else g.right() - self.width() - 20)
        self.move(x, g.top() + self.eff_top())
    def flags(self): return Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | (Qt.Window if self.cfg["taskbar"] else Qt.Tool)
    def apply_cfg(self):
        c = self.cfg; nf = self.flags()
        if getattr(self, "_nf", None) != nf:
            self._nf = nf; self._gk = None; v = self.isVisible(); self.setWindowFlags(nf)
            if v: self.show()
        if getattr(self, "_acc", None) != c["accent"]: self._acc = c["accent"]; self.setWindowIcon(cat_icon(c["accent"]))
        sc = {"Auto": 1.15, "100%": 1.0, "115%": 1.15, "130%": 1.3, "150%": 1.5}.get(str(c.get("notch_scale","115%")), 1.15) / 1.15
        msz = 34 if not self.expanded else 40
        self.mascot.cfg = c; self.mascot.setFixedSize(msz, msz); self.mascot.setVisible(bool(c.get("show_mascot",True)))
        self.FW, self.FH = int(760 * sc), int(430 * sc)
        if hasattr(self,'inner'): self.inner.setFixedSize(self.FW, self.FH)
        playing = bool(getattr(self,'mst',{}).get('title'))
        minimal_hide = c.get('minimal') and not playing and not getattr(self,'prun',False)
        self.clock.setVisible(bool(c.get('show_clock',True)) and not minimal_hide)
        self.compact_ring.setVisible(not minimal_hide)
        self.compact_sub.setVisible(not self.expanded)
        self.micb.setVisible(self.expanded); self.chev.setVisible(self.expanded)
        self.setWindowOpacity(c.get("opacity",96) / 100)
        tm = (c.get("water_on"), c.get("water_min"), c.get("rest_on"), c.get("rest_min"))
        if getattr(self, "_tm", None) != tm:
            self._tm = tm
            if hasattr(self,'wt'): self.wt.stop()
            if hasattr(self,'rt'): self.rt.stop()
            if c.get("water_on") and hasattr(self,'wt'): self.wt.start(max(1,int(c.get("water_min",60))) * 60000)
            if c.get("rest_on") and hasattr(self,'rt'): self.rt.start(max(1,int(c.get("rest_min",20))) * 60000)
        if hasattr(self,'water_show'): self.water_show()
        self.refresh_dock(); self.place(); self.update_glass(); self.update()
    def tick_clock(self):
        now=datetime.now(); t=now.strftime('%H:%M')
        if t != self.clock.text(): self.clock.setText(t)
        if hasattr(self,'time_lbl_big'): self.time_lbl_big.setText(t)
        if hasattr(self,'date_lbl'):
            try: ds=now.strftime('%a, %d %b %Y')
            except Exception: ds=now.strftime('%d/%m/%Y')
            self.date_lbl.setText(ds.capitalize())
        if hasattr(self,'compact_ring'):
            v,_,col=self.ring_state(); self.compact_ring.set(v,'','',QColor(col))
        if self.expanded and hasattr(self,'hdr_ring'):
            v,_,col=self.ring_state(); self.hdr_ring.set(v,'','',QColor(col))
    def fs_check(self):
        if not self.cfg["hide_fs"] or os.name != "nt": return
        try:
            u = ctypes.windll.user32; h = u.GetForegroundWindow(); r = ctypes.wintypes.RECT(); u.GetWindowRect(h, ctypes.byref(r)); b = ctypes.create_unicode_buffer(64); u.GetClassNameW(h, b, 64)
            scr = QApplication.primaryScreen(); g = scr.geometry(); d = scr.devicePixelRatio()
            full = (r.right - r.left) >= g.width() * d - 2 and (r.bottom - r.top) >= g.height() * d - 2 and b.value not in ("Progman", "WorkerW", "Shell_TrayWnd")
            if full == self.isVisible(): self.setVisible(not full)
        except Exception: pass
    def np_poll(self):
        sp = Spotify(self.cfg)
        def run():
            st = {}
            try:
                if media_available():
                    st = media_run(lambda: media_state_async(getattr(self, "cover_key", ""))) or {}
                    if st: st["source"] = "windows"
            except Exception:
                st = {}
            if not st and sp.connected():
                try:
                    cur = sp.current()
                    if cur:
                        st = dict(cur); st["source"] = "spotify"; st["url"] = cur.get("cover_url","")
                        url = cur.get("cover_url","")
                        if url and url != getattr(self, "cover_url", ""):
                            try: st["cover"] = urllib.request.urlopen(url, timeout=10).read(); st["cover_key"] = url
                            except Exception: pass
                        else:
                            st["cover_key"] = url
                except Exception:
                    pass
            self.bus.music.emit(st)
        threading.Thread(target=run, daemon=True).start()
    def on_music(self, st):
        self.mst = st or {}
        if st.get("cover"): self.cover_url = st.get("cover_key") or st.get("url", getattr(self,'cover_url',''))
        self.cover_key = st.get("cover_key") or st.get("url","")
        if 'music' in self.pg: self.pg["music"].set_state(st)
        title = (st or {}).get('title') or 'Nada suena'
        artist = (st or {}).get('artist') or ('Conecta Spotify o reproduce algo' if not st else '')
        if hasattr(self,'now_title'): self.now_title.setText(title)
        if hasattr(self,'now_artist'): self.now_artist.setText(artist)
        playing = bool((st or {}).get('playing'))
        self.music_txt = (('> ' if playing else '') + f"{st.get('title','')} - {st.get('artist','')}".strip(' -'))[:48] if st and st.get('title') else ''
        if hasattr(self,'compact_sub'): self.compact_sub.setText(self.music_txt if self.music_txt else 'AENZORIA')
        self.refresh_live()
    def refresh_live(self):
        if not getattr(self, "_ready", False): return
        t = ("⏱ %02d:%02d" % divmod(self.pleft, 60)) if getattr(self, "prun", False) else getattr(self, "music_txt", "")
        if t != self.now.text():
            vis = self.now.isVisible(); n = len(self.now.text()); self.now.setText(t)
            if bool(t) != vis or len(t) != n: self.apply_cfg()
    def music_cmd(self, cmd):
        st = getattr(self, "mst", {}) or {}; src = st.get("source"); sp = Spotify(self.cfg)
        def do():
            try:
                if src == "spotify" and sp.connected():
                    if cmd == "toggle": sp.cmd("pause" if st.get("playing") else "play")
                    elif cmd == "next": sp.cmd("next")
                    elif cmd == "prev": sp.cmd("prev")
                elif media_available():
                    media_run(lambda: media_cmd_async(cmd))
                else:
                    media_key({"prev": 0xB1, "next": 0xB0, "toggle": 0xB3}[cmd])
            except Exception:
                media_key({"prev": 0xB1, "next": 0xB0, "toggle": 0xB3}.get(cmd, 0xB3))
        threading.Thread(target=do, daemon=True).start(); QTimer.singleShot(700, self.np_poll)
    def music_seek(self, ms):
        st = getattr(self, "mst", {}) or {}; sp = Spotify(self.cfg)
        def run():
            try:
                if st.get("source") == "spotify" and sp.connected(): sp.cmd("seek", int(ms))
                elif media_available(): media_run(lambda: media_cmd_async("seek", int(ms)))
            except Exception: pass
        threading.Thread(target=run, daemon=True).start()

    def build_tasks(self):
        w = QWidget(); l = QVBoxLayout(w); l.setContentsMargins(10, 4, 10, 6); l.setSpacing(8)
        hdr=QHBoxLayout(); title=QLabel('To-Do'); title.setStyleSheet("color:#fff;font:700 14pt 'Segoe UI'")
        self.task_prog=QLabel('0/0'); self.task_prog.setStyleSheet('color:#9a9ab0;font:10pt "Segoe UI"')
        hdr.addWidget(title); hdr.addStretch(); hdr.addWidget(self.task_prog); l.addLayout(hdr)
        self.tl = QListWidget(); self.tl.setStyleSheet(LISTST+SCROLL_CSS)
        for t in self.cfg.get('tasks',[]): self._add_task(t.get('t',''), t.get('d',False), t.get('due',''), t.get('n',False), t.get('created',''))
        self.tl.itemChanged.connect(self.save_tasks)
        row=QHBoxLayout(); self.task_inp=QLineEdit(); self.task_inp.setPlaceholderText('Nueva tarea... usa @18:30 para recordatorio'); self.task_inp.setStyleSheet("background:#1b1b24;color:#fff;border:0;border-radius:14px;padding:8px 12px")
        self.task_inp.returnPressed.connect(lambda: (self.new_task(self.task_inp.text()), self.task_inp.clear()))
        addb=QPushButton('+'); addb.setFixedWidth(36); addb.setStyleSheet(BTN); addb.clicked.connect(lambda: (self.new_task(self.task_inp.text()), self.task_inp.clear()))
        row.addWidget(self.task_inp,1); row.addWidget(addb); l.addWidget(self.tl,1); l.addLayout(row)
        b = QPushButton('Borrar completadas'); b.setStyleSheet(BTN); b.clicked.connect(self.clear_done); l.addWidget(b)
        QTimer(self, timeout=self.task_due, interval=30000).start(); self.task_counts_update(); return w

    def task_counts_update(self):
        td=self.tl.count(); done=sum(1 for i in range(td) if self.tl.item(i).checkState()==Qt.Checked)
        if hasattr(self,'task_prog'): self.task_prog.setText(f'{done}/{td}')
    def new_task(self, raw):
        raw = raw.strip()
        if not raw: return
        due = ""; m = re.search(r"\s*@\s*(\d{1,2}):(\d{2})\s*$", raw)
        if m:
            now = datetime.now(); d = now.replace(hour=min(23, int(m[1])), minute=min(59, int(m[2])), second=0, microsecond=0)
            if d < now: d += timedelta(days=1)
            due = d.isoformat(timespec="minutes"); raw = raw[:m.start()].strip()
        self._add_task(raw, False, due, False); self.save_tasks()
    def _add_task(self, t, d, due="", n=False):
        it = QListWidgetItem(t + (f"   ⏰ {due[11:16]}" if due else "")); it.setData(Qt.UserRole, {"t": t, "due": due, "n": n}); it.setFlags(it.flags() | Qt.ItemIsUserCheckable)
        it.setCheckState(Qt.Checked if d else Qt.Unchecked); self.tl.addItem(it)
    def save_tasks(self, *a):
        self.cfg["tasks"] = [{**self.tl.item(i).data(Qt.UserRole), "d": self.tl.item(i).checkState() == Qt.Checked} for i in range(self.tl.count())]; save(self.cfg)
    def task_due(self):
        now = datetime.now().isoformat(timespec="minutes"); ch = False
        for i in range(self.tl.count()):
            it = self.tl.item(i); d = dict(it.data(Qt.UserRole))
            if d["due"] and not d["n"] and it.checkState() != Qt.Checked and d["due"] <= now: d["n"] = True; it.setData(Qt.UserRole, d); ch = True; self.bus.notify.emit("Tarea: " + d["t"])
        if ch: self.save_tasks()
    def clear_done(self):
        for i in reversed(range(self.tl.count())):
            if self.tl.item(i).checkState() == Qt.Checked: self.tl.takeItem(i)
        self.save_tasks()
    def build_widgets_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.setContentsMargins(8,4,8,4); l.setSpacing(10)
        title=QLabel('Widgets'); title.setStyleSheet("color:#fff;font:700 14pt 'Segoe UI'"); l.addWidget(title)
        grid=QGridLayout(); grid.setSpacing(10)
        # Week / calendar
        week=SectionCard('Esta semana'); self.week_lbl=QLabel(''); self.week_lbl.setWordWrap(True); self.week_lbl.setStyleSheet('color:#d7d7dc;font:10pt "Segoe UI"'); week.l.addWidget(self.week_lbl); grid.addWidget(week,0,0)
        # Water
        water=SectionCard('Agua'); self.widget_water=QLabel(''); self.widget_water.setStyleSheet('color:#d7d7dc;font:10pt "Segoe UI"'); water.l.addWidget(self.widget_water); grid.addWidget(water,0,1)
        # Battery
        bat=SectionCard('Batería'); self.widget_bat=QLabel(''); self.widget_bat.setStyleSheet('color:#d7d7dc;font:10pt "Segoe UI"'); bat.l.addWidget(self.widget_bat); grid.addWidget(bat,1,0)
        # World clock
        wc=SectionCard('Reloj mundial'); self.widget_clock=QLabel(''); self.widget_clock.setStyleSheet('color:#d7d7dc;font:10pt "Segoe UI"'); wc.l.addWidget(self.widget_clock); grid.addWidget(wc,1,1)
        wrap=QWidget(); wrap.setLayout(grid); l.addWidget(wrap); l.addStretch(); self.refresh_widgets(); return w

    def refresh_widgets(self):
        now=datetime.now()
        if hasattr(self,'week_lbl'):
            g=Google(self.cfg); txt='Conecta Google Calendar en Ajustes para ver eventos.'
            if g.connected():
                try:
                    ev=g.events(5, days=7)
                    if ev: txt='<br>'.join(f"• {e.get('start',{}).get('dateTime',e.get('start',{}).get('date',''))[:16].replace('T',' ')} — {e.get('summary','(sin título)')}" for e in ev)
                    else: txt='Sin eventos próximos.'
                except Exception: txt='No se pudieron cargar eventos.'
            self.week_lbl.setText(txt)
        if hasattr(self,'widget_water'):
            ml=int(self.cfg.get('water_ml',0)); goal=max(1,int(float(self.cfg.get('water_goal_l',2))*1000))
            self.widget_water.setText(f'{ml/1000:.2f} L / {goal/1000:.2f} L')
        if hasattr(self,'widget_bat'):
            b=psutil.sensors_battery() if psutil else None
            self.widget_bat.setText(f'{round(b.percent)}% {"⚡" if b.power_plugged else ""}' if b else 'Sin datos')
        if hasattr(self,'widget_clock'):
            self.widget_clock.setText(now.strftime('Local %H:%M')+'<br>UTC '+datetime.now(timezone.utc).strftime('%H:%M'))
    def build_pomo(self):
        w = QWidget(); h = QHBoxLayout(w); h.setContentsMargins(14, 6, 14, 6); self.pring = Ring(180); h.addWidget(self.pring); v = QVBoxLayout(); self.pm = QLabel(); self.pm.setStyleSheet("color:#cfcfe0;font:600 12pt 'Segoe UI'")
        self.pb = QPushButton("Iniciar"); self.pb.setStyleSheet(BTN.replace("#2a2a36", "#8a6cf0")); self.pb.clicked.connect(self.pomo_toggle); rb = QPushButton("Reiniciar"); rb.setStyleSheet(BTN); rb.clicked.connect(lambda: (self.pomo_reset(), self.pomo_save()))
        v.addStretch(); v.addWidget(self.pm); v.addSpacing(8); v.addWidget(self.pb); v.addWidget(rb); v.addStretch(); h.addLayout(v, 1)
        self.ptimer = QTimer(self, timeout=self.pomo_tick, interval=1000); self.pomo_reset(); self.pomo_restore(); return w
    def pomo_show(self):
        tot = (self.cfg["pomo_work"] if self.pwork else self.cfg["pomo_break"]) * 60
        self.pring.set(1 - self.pleft / max(1, tot), "%02d:%02d" % divmod(self.pleft, 60), "Enfoque" if self.pwork else "Descanso", "#8a6cf0" if self.pwork else "#20b2a0")
        self.pm.setText(("Enfoque" if self.pwork else "Descanso") + (" · en curso" if self.prun else " · en pausa")); self.pb.setText("Pausar" if self.prun else "Iniciar"); self.refresh_live()
    def pomo_toggle(self):
        self.prun = not self.prun
        self.ptimer.start() if self.prun else self.ptimer.stop(); self.pomo_show(); self.pomo_save()
    def pomo_reset(self):
        if hasattr(self, "ptimer"): self.ptimer.stop()
        self.prun = False; self.pwork = True; self.pleft = self.cfg["pomo_work"] * 60; self.pomo_show()
    def pomo_tick(self):
        if not self.prun: return
        self.pleft -= 1
        if self.pleft <= 0:
            self.pwork = not self.pwork; self.pleft = (self.cfg["pomo_work"] if self.pwork else self.cfg["pomo_break"]) * 60
            self.bus.notify.emit("Pomodoro: " + ("¡a enfocarse de nuevo!" if self.pwork else "¡toma un descanso!"))
            if not self.cfg["pomo_auto"]: self.prun = False; self.ptimer.stop()
        self.pomo_show()
        if self.pleft % 15 == 0: self.pomo_save()
    def pomo_save(self):
        if hasattr(self, "prun"): self.cfg["pomo_state"] = {"work": self.pwork, "left": self.pleft, "run": self.prun, "ts": time.time()}; save(self.cfg)
    def pomo_restore(self):
        st = self.cfg.get("pomo_state") or {}
        if not st: return
        self.pwork = bool(st.get("work", True)); self.pleft = int(st.get("left", self.pleft))
        if st.get("run"):
            left = self.pleft - int(time.time() - st.get("ts", time.time()))
            while left <= 0: self.pwork = not self.pwork; left += (self.cfg["pomo_work"] if self.pwork else self.cfg["pomo_break"]) * 60
            self.pleft = left; self.prun = True; self.ptimer.start()
        self.pomo_show()
    def build_water(self):
        w = QWidget(); h = QHBoxLayout(w); h.setContentsMargins(14, 6, 14, 6); self.wring = Ring(180); h.addWidget(self.wring); v = QVBoxLayout(); self.wl = QLabel(); self.wl.setStyleSheet("color:#cfcfe0;font:600 12pt 'Segoe UI'")
        b = QPushButton("+ 1 vaso"); b.setStyleSheet(BTN.replace("#2a2a36", "#2f9bff")); b.clicked.connect(lambda: self.water_add(1)); b2 = QPushButton("− 1 vaso"); b2.setStyleSheet(BTN); b2.clicked.connect(lambda: self.water_add(-1))
        v.addStretch(); v.addWidget(self.wl); v.addSpacing(8); v.addWidget(b); v.addWidget(b2); v.addStretch(); h.addLayout(v, 1)
        self.wt = QTimer(self, timeout=lambda: self.bus.notify.emit("Hora de tomar agua")); self.rt = QTimer(self, timeout=lambda: self.bus.notify.emit("Descansa la vista: mira algo lejano por 20 segundos")); return w
    def water_show(self):
        today = datetime.now().strftime("%Y-%m-%d")
        if self.cfg.get("water_day") != today: self.cfg["water_day"], self.cfg["water_ml"] = today, 0
        ml=int(self.cfg.get("water_ml",0)); gml=max(1,int(float(self.cfg.get("water_goal_l",2.0))*1000))
        bottle=max(1,int(self.cfg.get("water_bottle_ml",500)))
        n=max(0,ml//bottle); g=max(1,(gml+bottle-1)//bottle)
        self.wring.set(min(1.0, ml/gml), f"{ml/1000:.1f}L", f"de {gml/1000:.1f}L", "#2f9bff")
        self.wl.setText("Meta cumplida por hoy" if ml >= gml else f"Te faltan {max(0,(gml-ml+bottle-1)//bottle)} vaso(s)")
    def water_add(self, d=1): self.water_show(); self.cfg["water_n"] = max(0, self.cfg["water_n"] + d); save(self.cfg); self.water_show(); self.mascot.happy = 40 if d > 0 else 0
    def build_shelf(self):
        w = QWidget(); l = QVBoxLayout(w); l.setContentsMargins(10, 4, 10, 6); seg = QHBoxLayout(); self.sb = []; SEG = "QPushButton{background:#1b1b24;color:#aaa;border-radius:8px;padding:5px 12px}QPushButton:checked{background:#f5a623;color:#1a1204}"
        for i, t in enumerate(("Archivos", "Portapapeles")):
            b = QPushButton(t); b.setCheckable(True); b.setStyleSheet(SEG); b.clicked.connect(lambda _, k=i: self.shelf_view(k)); seg.addWidget(b); self.sb.append(b)
        seg.addStretch(); l.addLayout(seg); self.sst = QStackedWidget(); self.sl = ShelfList(); self.sl.setStyleSheet(LISTST); [self._shelf_item(p) for p in self.cfg["shelf"]]
        self.sl.itemDoubleClicked.connect(lambda it: os.startfile(it.data(Qt.UserRole)) if os.name == "nt" else None)
        self.cl = QListWidget(); self.cl.setStyleSheet(LISTST); self.cl.itemClicked.connect(self.clip_use); self.cb_hist = []; self._cbself = False; QApplication.clipboard().dataChanged.connect(self.on_clip)
        self.sst.addWidget(self.sl); self.sst.addWidget(self.cl); l.addWidget(self.sst, 1); self.sh_btns = QWidget(); r = QHBoxLayout(self.sh_btns); r.setContentsMargins(0, 0, 0, 0)
        for t, fn in (("Agregar archivo", self.shelf_add), ("Quitar", self.shelf_del), ("Vaciar", self.shelf_clear)):
            b = QPushButton(t); b.setStyleSheet(BTN); b.clicked.connect(fn); r.addWidget(b)
        l.addWidget(self.sh_btns); hint = QLabel("Arrastra archivos al notch. Arrástralos afuera cuando quieras. El portapapeles solo se guarda en memoria."); hint.setWordWrap(True); hint.setStyleSheet("color:#6f6f86;font:8.5pt 'Segoe UI'"); l.addWidget(hint)
        self.shelf_view(0); return w
    def shelf_view(self, k):
        for i, b in enumerate(self.sb): b.setChecked(i == k)
        self.sst.setCurrentIndex(k); self.sh_btns.setVisible(k == 0)
    def _shelf_item(self, p):
        it = QListWidgetItem(os.path.basename(p) or p); it.setData(Qt.UserRole, p); it.setToolTip(p); self.sl.addItem(it)
    def shelf_add(self): [self._shelf_item(x) for x in QFileDialog.getOpenFileNames(self, "Agregar al estante")[0]]; self.shelf_save()
    def shelf_del(self): [self.sl.takeItem(self.sl.row(i)) for i in self.sl.selectedItems()]; self.shelf_save()
    def shelf_clear(self): self.sl.clear(); self.shelf_save()
    def shelf_save(self): self.cfg["shelf"] = [self.sl.item(i).data(Qt.UserRole) for i in range(self.sl.count())]; save(self.cfg)
    def on_clip(self):
        if self._cbself: return
        t = QApplication.clipboard().text().strip()
        if t and (not self.cb_hist or self.cb_hist[0] != t):
            self.cb_hist = [t] + [x for x in self.cb_hist if x != t][:19]; self.cl.clear()
            for x in self.cb_hist: it = QListWidgetItem(x.replace("\n", " ")[:80]); it.setData(Qt.UserRole, x); it.setToolTip(x[:400]); self.cl.addItem(it)
    def clip_use(self, it):
        self._cbself = True; QApplication.clipboard().setText(it.data(Qt.UserRole)); QTimer.singleShot(400, lambda: setattr(self, "_cbself", False)); self.mascot.happy = 30
    def dragEnterEvent(self, e):
        if e.mimeData().hasUrls(): e.acceptProposedAction()
    def dropEvent(self, e):
        [self._shelf_item(u.toLocalFile()) for u in e.mimeData().urls() if u.isLocalFile()]; self.shelf_save(); self.open_notch("shelf"); self.shelf_view(0); self.mascot.happy = 40
    # ---- cuerpo del notch: dock de páginas + animación fluida de abrir y cerrar
    def build_body(self):
        self.body = QWidget(); self.inner = QWidget(self.body); self.inner.setGeometry(0, 0, self.FW, self.FH)
        il = QVBoxLayout(self.inner); il.setContentsMargins(10, 8, 10, 10); il.setSpacing(8)
        # Nusa-like expanded header
        hdr = QWidget(); hl = QHBoxLayout(hdr); hl.setContentsMargins(8,0,8,0); hl.setSpacing(10)
        self.hdr_icon = QLabel(); self.hdr_icon.setFixedSize(28,28); self.hdr_icon.setPixmap(QPixmap(asset("aenzoria_icono.png")).scaled(28,28,Qt.KeepAspectRatio,Qt.SmoothTransformation)) if os.path.exists(asset("aenzoria_icono.png")) else None
        left = QVBoxLayout(); left.setSpacing(0)
        self.date_lbl = QLabel(datetime.now().strftime("%a, %d %b %Y").capitalize()); self.date_lbl.setStyleSheet("color:#d7d7dc;font:600 10.5pt 'Segoe UI'")
        self.time_lbl_big = QLabel(datetime.now().strftime("%H:%M")); self.time_lbl_big.setStyleSheet("color:#ffffff;font:700 18pt 'Segoe UI'")
        left.addWidget(self.date_lbl); left.addWidget(self.time_lbl_big)
        mid = QVBoxLayout(); mid.setSpacing(0)
        self.now_title = QLabel("Nada suena"); self.now_title.setStyleSheet("color:#ffffff;font:700 13pt 'Segoe UI'")
        self.now_artist = QLabel("Conecta Spotify o reproduce algo"); self.now_artist.setStyleSheet("color:#9a9ab5;font:10pt 'Segoe UI'")
        mid.addWidget(self.now_title,0,Qt.AlignHCenter); mid.addWidget(self.now_artist,0,Qt.AlignHCenter)
        hl.addWidget(self.hdr_icon,0,Qt.AlignVCenter); hl.addLayout(left); hl.addStretch(1); hl.addLayout(mid,2); hl.addStretch(1)
        self.hdr_ring = Ring(34, thick=4); hl.addWidget(self.hdr_ring,0,Qt.AlignVCenter)
        il.addWidget(hdr)
        self.stack = QStackedWidget(); il.addWidget(self.stack, 1)
        self.pg = {"music": MusicPage(self), "pomo": self.build_pomo(), "water": self.build_water(), "shelf": self.build_shelf(), "tasks": self.build_tasks(), "chat": self.build_chat(), "status": self.build_widgets_page()}
        for w in self.pg.values(): self.stack.addWidget(w)
        self.dock = Dock(self.cfg); self.dock.changed.connect(self.go); self.dock.gear.connect(self.open_settings)
        il.addWidget(self.dock, 0, Qt.AlignHCenter)
        self._dsig = None
    def build_chat(self):
        w = QWidget(); l = QVBoxLayout(w); l.setContentsMargins(0, 0, 0, 0); l.setSpacing(6)
        self.chat = QTextBrowser(); self.chat.setOpenExternalLinks(True)
        self.chat.setStyleSheet("QTextBrowser{background:#111116;color:#eee;border:0;border-radius:14px;padding:8px;font:10.5pt 'Segoe UI';}" + SCROLL_CSS)
        self.chat.document().setDocumentMargin(6)
        self.typing = QLabel(""); self.typing.setStyleSheet("color:#8e8ea8;font:9pt 'Segoe UI';padding-left:8px"); row = QHBoxLayout(); row.setSpacing(6)
        self.inp = QLineEdit(); self.inp.setPlaceholderText("Escríbele a AENZORIA o dale una orden…"); self.inp.returnPressed.connect(self.send); self.inp.setStyleSheet("background:#1b1b24;color:#fff;border:0;border-radius:16px;padding:8px 14px")
        row.addWidget(IconButton("plus", 32, self.pick_file, tip="Adjuntar archivo")); row.addWidget(self.inp, 1); row.addWidget(IconButton("send", 32, self.send, accent=self.cfg["accent"], tip="Enviar"))
        l.addWidget(self.chat, 1); l.addWidget(self.typing); l.addLayout(row); return w
    def refresh_dock(self):
        want = ["music","pomo","water","shelf","tasks","chat","status"]
        have = {p.get("id") for p in self.cfg.get("pages",[])}
        for k in want:
            if k not in have: self.cfg["pages"].append({"id":k,"on":True})
        order = [p["id"] for p in self.cfg.get("pages",[]) if p.get("on") and p.get("id") in want and p.get("id") in getattr(self,'pg',{})]
        if not order: order=["music"]
        if order != getattr(self,'_dsig',None):
            self._dsig=list(order)
            cur=self.cfg.get('last_page','music')
            if cur not in order: cur=order[0]
            self.dock.set_pages(order, cur); self.go(cur, False)
    def go(self, pid, anim=True):
        if pid not in self.pg: return
        w = self.pg[pid]; self.cfg["last_page"] = pid
        if self.stack.currentWidget() is not w:
            self.stack.setCurrentWidget(w)
            if anim: fade(w, int(220 / max(.3, self.cfg["anim_speed"] / 100)))
        self.dock.sel = pid; self.dock.update()
        if pid == "chat" and self.expanded: self.inp.setFocus()
    def toggle(self): self.close_notch() if self.expanded else self.open_notch()
    def open_notch(self, page=None):
        if page: self.go(page)
        self.mascot.last = time.time(); self.close_t.stop()
        if not self.expanded:
            self.expanded = True
            if hasattr(self,'chev'): self.chev.rot = 180; self.chev.update()
            self.apply_cfg(); self.body.setFixedSize(max(1, self.topw()), 0); self.body.show(); self.anim_to(1.0)
        self.raise_(); self.activateWindow()
        try:
            if self.stack.currentWidget() is self.pg.get("chat") and hasattr(self,'inp'): self.inp.setFocus()
        except Exception: pass
    def close_notch(self):
        if self.expanded: self.expanded = False; self.chev.rot = 0; self.chev.update(); self.anim_to(0.0)
    def topw(self): return max(300, self.topbar.sizeHint().width())
    def anim_to(self, v):
        a = self.anim; a.stop(); a.setStartValue(float(self.openv)); a.setEndValue(float(v)); c = QEasingCurve(QEasingCurve.OutBack if v else QEasingCurve.InOutCubic)
        if v: c.setOvershoot(0.8)
        a.setEasingCurve(c); a.setDuration(int((440 if v else 300) / max(.3, self.cfg["anim_speed"] / 100))); a.start()
    def on_anim(self, v):
        self.openv = float(v); k = max(0.0, self.openv); t = self.topw(); self.body.setFixedSize(max(1, int(t + (self.FW - t) * min(k, 1.08))), int(self.FH * k)); self.place()
    def anim_done(self):
        if not self.expanded: self.body.hide(); self.openv = 0.0; self.apply_cfg()
    def pinned(self): return self._pin or bool(self.inp.text()) or QApplication.activeModalWidget() is not None
    def hover_open_now(self):
        if self.underMouse() and not self.expanded: self.open_notch()
    def auto_close_now(self):
        if not self.expanded or self.underMouse(): return
        self.close_notch() if not self.pinned() else self.close_t.start(2000)
    def enterEvent(self, e):
        self.mascot.last = time.time(); self.mascot.happy = max(self.mascot.happy, 25); self.close_t.stop()
        if self.cfg.get("open_mode","Hover") == "Hover" and not self.expanded:
            self.hover_t.start(180)
    def leaveEvent(self, e):
        self.hover_t.stop()
        if self.cfg.get("auto_close", True) and self.expanded: self.close_t.start(int(self.cfg.get("close_ms",900)))
    def mousePressEvent(self, e):
        if e.button() == Qt.LeftButton:
            pos = e.position().toPoint()
            if self.topbar.geometry().contains(pos):
                self.toggle(); e.accept(); return
        super().mousePressEvent(e)
    def contextMenuEvent(self, e):
        m = QMenu(self)
        m.setStyleSheet("QMenu{background:#17171c;color:#fff;border:1px solid #333;border-radius:8px;padding:6px} QMenu::item{padding:6px 18px;border-radius:6px} QMenu::item:selected{background:#2a2a33}")
        m.addAction("Abrir AENZORIA", lambda: self.open_notch())
        m.addAction("Configuración", self.open_settings)
        m.addAction("Reiniciar", self.restart_app)
        m.addSeparator(); m.addAction("Salir", QApplication.quit)
        m.exec(e.globalPos())
    def bubble(self, who, text, me):
        acc = self.cfg["accent"]; bg = "#2b2257" if me else "#1b1b24"
        return f"<table width='100%' cellpadding='9' style='margin-top:7px'><tr><td bgcolor='{bg}' align='{'right' if me else 'left'}'><b style='color:{'#c9b8ff' if me else acc}'>{who}</b><br>{text}</td></tr></table>"
    def greet(self):
        h = datetime.now().hour; s = "Buenos días" if h < 12 else "Buenas tardes" if h < 20 else "Buenas noches"
        self.mascot.happy = 60; self.say(f"{s}, soy {self.cfg['name']} 💜 ¿En qué te ayudo hoy?")
    def say(self, t, speak=True):
        self.chat.append(self.bubble(self.cfg["name"], t, False))
        if speak and self.cfg.get("speak") and self.tts is None:
            try:
                import pyttsx3; self.tts = pyttsx3.init()
                try: self.tts.setProperty('rate', 175)
                except Exception: pass
            except Exception: self.tts = False
        if speak and self.cfg.get("speak") and self.tts:
            self.mascot.state = "talk"
            def run():
                try:
                    self.tts.say(re.sub('<[^<]+?>','',t)); self.tts.runAndWait()
                except Exception: pass
                self.mascot.state = "idle"
            threading.Thread(target=run, daemon=True).start()
    def notify(self, t):
        self.mascot.happy = 90
        self.open_notch("chat")
        if self.cfg["auto_close"]: self.close_t.start(6500)
        self.say("🔔 " + t)
        if self.cfg["sounds"]:
            try: import winsound; winsound.MessageBeep()
            except Exception: pass
        if self.cfg["toasts"]: tray.showMessage(self.cfg["name"], t, QSystemTrayIcon.Information, self.cfg["toast_sec"] * 1000)
    def pick_file(self):
        f, _ = QFileDialog.getOpenFileName(self, "Adjuntar archivo")
        if not f: return
        ext = os.path.splitext(f)[1].lower(); self.attach = {}
        if ext in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
            self.attach["image"] = ("image/" + ("jpeg" if ext == ".jpg" else ext[1:]), base64.b64encode(open(f, "rb").read()).decode())
        elif ext == ".pdf":
            try: import pypdf
            except Exception: return self.say("Para leer PDF instala pypdf (pip install pypdf).", False)
            self.attach["text"] = "\n".join((pg.extract_text() or "") for pg in pypdf.PdfReader(f).pages)[:30000]
        else: self.attach["text"] = open(f, encoding="utf-8", errors="ignore").read()[:30000]
        self.open_notch("chat")
        self.say(f"📎 Adjunté <i>{os.path.basename(f)}</i>. Escribe qué quieres que haga con él.", False)
    def restart_app(self):
        try:
            save(self.cfg)
            subprocess.Popen([sys.executable] + sys.argv, cwd=os.getcwd())
        except Exception:
            pass
        QApplication.quit()
    def open_settings(self):
        self._pin = True; Settings(self.cfg, self).exec(); self._pin = False; self.apply_cfg(); self.register_hotkey()
    def parse_hotkey(self, seq):
        ks = QKeySequence(seq)
        if ks.count() == 0: return None
        kc = ks[0]; mods = kc.keyboardModifiers(); key = int(kc.key())
        m = (0x2 if mods & Qt.ControlModifier else 0) | (0x1 if mods & Qt.AltModifier else 0) | (0x4 if mods & Qt.ShiftModifier else 0) | (0x8 if mods & Qt.MetaModifier else 0)
        if 0x41 <= key <= 0x5A or 0x30 <= key <= 0x39 or key == 0x20: vk = key
        elif int(Qt.Key_F1) <= key <= int(Qt.Key_F12): vk = 0x70 + key - int(Qt.Key_F1)
        else: return None
        return (m | 0x4000, vk) if m else None
    def register_hotkey(self):
        if os.name != "nt": return
        u = ctypes.windll.user32; u.UnregisterHotKey(None, 1)
        if not self.cfg.get("hotkey", True): return
        r = self.parse_hotkey(self.cfg.get("hotkey_seq", "Ctrl+Alt+Space"))
        if not r: return self.say("El atajo de teclado no es válido. Usa Ctrl, Alt o Shift más una letra, número o tecla F.", False)
        if not u.RegisterHotKey(None, 1, r[0], r[1]): self.say("No pude registrar el atajo porque otro programa ya lo usa. Cámbialo en Ajustes > General.", False)
    def install_hotkey(self, app):
        def hk(): self.show(); self.open_notch("chat"); self.activateWindow(); self.raise_(); self.inp.setFocus()
        self.hk_filter = HotkeyFilter(hk); app.installNativeEventFilter(self.hk_filter); self.register_hotkey()

    def listen(self):
        try: import speech_recognition as sr
        except Exception: return self.say("Falta SpeechRecognition/PyAudio. Instala: pip install SpeechRecognition PyAudio", False)
        self.mascot.state = "think"; self.typing.setText("Escuchando...")
        def run():
            r = sr.Recognizer()
            try:
                with sr.Microphone() as m:
                    r.adjust_for_ambient_noise(m, duration=0.4)
                    a = r.listen(m, timeout=6, phrase_time_limit=15)
                txt = r.recognize_google(a, language="es-CL")
                self.bus.heard.emit(txt)
            except Exception:
                self.bus.heard.emit("")
        threading.Thread(target=run, daemon=True).start()
    def on_heard(self, t):
        self.mascot.state = "idle"; self.typing.setText("")
        if t:
            self.open_notch("chat")
            self.inp.setText(t); self.send()
        else:
            self.say("No te escuché bien. Intenta de nuevo.", False)
    def send(self):
        self.mascot.last = time.time(); t = self.inp.text().strip()
        if not t: return
        self.inp.clear(); self.chat.append(self.bubble("Tú", _html.escape(t), True))
        if self.command(t.lower(), t): return
        self.history.append(("user", t)); self.typing.setText(self.cfg["name"] + " está pensando…"); self.mascot.state = "think"; a, h = self.attach, list(self.history); self.attach = None
        threading.Thread(target=lambda: self.bus.reply.emit(ask_ai(self.cfg, h, a)), daemon=True).start()
    def google_cmd(self, t, raw):
        import re, html as H
        from email.utils import parseaddr
        if not re.search(r"correo|gmail|mail|bandeja|calendario|agenda|evento|drive|youtube|video", t): return False
        g = Google(self.cfg); mails = getattr(self, "mails", [])
        def need(): self.say("Primero conecta tu cuenta de Google en Ajustes > Google.", False); return True
        def run(fn, kind="n"):
            def w():
                try:
                    r = fn(); (self.bus.reply if kind == "r" else self.bus.notify2).emit(r)
                except Exception as e: self.bus.notify2.emit("No pude usar Google: " + H.escape(str(e)))
            threading.Thread(target=w, daemon=True).start(); return True
        def fmt(ms): return "<br>".join(f"<b>{i+1}.</b> {H.escape(m['subject'])} - <i>{H.escape(m['from'])}</i><br>&nbsp;&nbsp;{H.escape(m['snip'][:110])}" for i, m in enumerate(ms)) or "No hay correos."
        # send
        m = re.match(r"(?:envía|envia|manda|escribe)(?: un)? correo a (\S+@\S+?)[,]?\s+(?:con )?asunto:?\s*(.+?)\s+(?:mensaje|texto|diciendo):?\s*(.+)", raw, re.I | re.S)
        if m:
            if not g.connected(): return need()
            to, sub, txt = m[1], m[2].strip(), m[3].strip()
            if QMessageBox.question(self, "AENZORIA", f"¿Enviar correo a {to}?\nAsunto: {sub}", QMessageBox.Yes | QMessageBox.No) != QMessageBox.Yes:
                self.say("Envío cancelado.", False); return True
            return run(lambda: (g.send(to, sub, txt), f"Correo enviado a {H.escape(to)}.")[1])
        # reply
        m = re.match(r"responde(?: al)? correo (\d+):?\s*(.+)", raw, re.I | re.S)
        if m:
            if not g.connected(): return need()
            i = int(m[1]) - 1
            if not 0 <= i < len(mails): self.say("Primero dime 'revisa mis correos'.", False); return True
            to = parseaddr(mails[i]["from"])[1]; sub = mails[i]["subject"]; sub = sub if sub.lower().startswith("re:") else "Re: " + sub
            if QMessageBox.question(self, "AENZORIA", f"¿Enviar respuesta a {to}?", QMessageBox.Yes | QMessageBox.No) != QMessageBox.Yes:
                self.say("Envío cancelado.", False); return True
            return run(lambda: (g.send(to, sub, m[2].strip()), f"Respuesta enviada a {H.escape(to)}.")[1])
        # read/summarize
        m = re.search(r"(?:lee|abre|muestra)(?: el)? correo (\d+)", t) or re.search(r"resume(?: el)? correo (\d+)", t)
        if m:
            if not g.connected(): return need()
            i = int(m[1]) - 1
            if not 0 <= i < len(mails): self.say("Primero dime 'revisa mis correos'.", False); return True
            if "resume" in t:
                def f():
                    h, b = g.body(mails[i]["id"]); return ask_ai(self.cfg, [("user", f"Resume este correo en español:\nDe: {h.get('From','')}\nAsunto: {h.get('Subject','')}\n\n{b[:6000]}")], None)
                return run(f, "r")
            def f():
                h, b = g.body(mails[i]["id"]); g.modify(mails[i]["id"], ["UNREAD"]); return f"<b>{H.escape(h.get('Subject',''))}</b><br><i>{H.escape(h.get('From',''))}</i><br><br>" + H.escape(b[:1800]).replace("\n", "<br>")
            return run(f)
        m = re.search(r"(?:archiva|marca como leído|marca como leido|marca leído)(?: el)? correo (\d+)", t)
        if m:
            if not g.connected(): return need()
            i = int(m[1]) - 1
            if not 0 <= i < len(mails): self.say("Primero dime 'revisa mis correos'.", False); return True
            rm = ["INBOX","UNREAD"] if "archiva" in t else ["UNREAD"]
            return run(lambda: (g.modify(mails[i]["id"], rm), "Listo.")[1])
        if re.search(r"resum\w+ (?:mis|los) correos", t):
            if not g.connected(): return need()
            def f():
                ms = g.mails("is:unread in:inbox", 8); self.mails = ms
                if not ms: return "No tienes correos sin leer."
                txt = "\n\n".join(f"{k+1}. De: {x['from']} | Asunto: {x['subject']} | {x['snip']}" for k,x in enumerate(ms))
                return ask_ai(self.cfg, [("user", "Resume mis correos sin leer en español y marca cuáles necesitan respuesta:\n\n"+txt)], None)
            return run(f, "r")
        if re.search(r"(revisa|muestra|dime|tengo|hay|mis|nuevos|no leídos|no leidos|ver).*(correo|gmail|bandeja)|bandeja de entrada", t):
            if not g.connected(): return need()
            def f(): ms=g.mails("is:unread in:inbox",8); self.mails=ms; return "Correos no leídos:<br>"+fmt(ms)
            return run(f)
        # calendar
        if t.startswith(("agenda ", "crea un evento", "crear evento", "nuevo evento", "agrega evento", "añade evento")):
            if not g.connected(): return need()
            txt = re.sub(r"^(agenda|crea un evento|crear evento|nuevo evento|agrega evento|añade evento)\s*:?\s*", "", raw, flags=re.I)
            return run(lambda: "Evento creado: " + H.escape(g.quick_add(txt).get("summary", txt)))
        if re.search(r"calendario|agenda|evento", t) and re.search(r"qué|que|hoy|semana|próxim|proxim|tengo|revisa|mis", t):
            if not g.connected(): return need()
            def f():
                days = 1 if "hoy" in t else 7
                ev = g.events(10, days=days); L=[]
                for e in ev:
                    st=e.get("start",{}); when = st.get("dateTime", st.get("date",""))[:16].replace("T"," ")
                    L.append(f"• {H.escape(when)} - {H.escape(e.get('summary','(sin título)'))}")
                return ("Eventos de hoy:<br>" if days==1 else "Próximos eventos:<br>") + ("<br>".join(L) if L else "No tienes eventos próximos.")
            return run(f)
        # youtube
        if "youtube" in t or ("video" in t and re.search(r"busca|pon|reproduce|muestra", t)):
            if not g.connected():
                # fallback search without API
                q = re.sub(r".*(youtube|video)\s*(de)?","", raw, flags=re.I).strip() or raw
                webbrowser.open("https://www.youtube.com/results?search_query=" + urllib.parse.quote(q))
                self.say(f"Abrí YouTube buscando '{q}'.", False); return True
            q = re.sub(r".*(youtube|video)\s*(de)?","", raw, flags=re.I).strip() or raw
            def f():
                items = g.youtube_search(q, 5)
                if not items: return "No encontré videos en YouTube."
                lines=[]
                for it in items:
                    vid = it.get("id",{}).get("videoId"); sn=it.get("snippet",{})
                    if not vid: continue
                    url=f"https://www.youtube.com/watch?v={vid}"
                    lines.append(f"• <a href='{url}'>{H.escape(sn.get('title','Video'))}</a> - {H.escape(sn.get('channelTitle',''))}")
                if lines: webbrowser.open("https://www.youtube.com/watch?v=" + items[0]["id"]["videoId"])
                return "Resultados de YouTube:<br>" + "<br>".join(lines)
            return run(f)
        if "drive" in t:
            if not g.connected(): return need()
            return run(lambda: "Archivos recientes en Drive:<br>" + "<br>".join(f"• <a href='{H.escape(x.get('webViewLink',''))}'>{H.escape(x.get('name',''))}</a>" for x in g.drive(8)))
        return False
    def mail_poll(self):
        g = Google(self.cfg)
        if not (g.connected() and self.cfg["mail_alerts"]): return
        def run():
            try: n = g.api("GET", f"{GM}/labels/INBOX")["messagesUnread"]
            except Exception: return
            if getattr(self, "last_unread", -1) >= 0 and n > self.last_unread: self.bus.notify.emit(f"Tienes {n} correos sin leer en Gmail")
            self.last_unread = n
        threading.Thread(target=run, daemon=True).start()
    def init_sys(self):
        self.hud = Hud(self.cfg); self.last_vol = None; self.last_plug = None; self.warned = False; self.full_said = False; self.cpu_hi = 0; self.ram_warn = False; self.disk_warn = False
        self.net_ok = None; self.drives = self.get_drives(); self.bus.net.connect(self.set_net)
        QTimer(self, timeout=self.vol_poll, interval=500).start(); QTimer(self, timeout=self.sys_poll, interval=10000).start(); QTimer(self, timeout=self.net_poll, interval=30000).start(); self.sys_poll(); self.net_poll()
    def hud_show(self, text, val=None, color=None, key="hud_on"):
        if self.cfg["hud_on"] and self.cfg.get(key, True) and self.isVisible(): self.hud.show_hud(text, val, color)
    def get_drives(self):
        try: return {p.device for p in psutil.disk_partitions()} if psutil else set()
        except Exception: return set()
    def vol_poll(self):
        if not AudioUtilities or os.name != "nt": return
        try: v = get_vol()
        except Exception: return
        if self.last_vol is not None and v != self.last_vol: self.hud_show("Silenciado" if v[1] else f"Volumen {v[0]}%", None if v[1] else v[0], None, "hud_volume")
        self.last_vol = v
    def sys_poll(self):
        c = self.cfg; parts = []
        cpu = ram = 0
        try:
            if psutil:
                cpu = psutil.cpu_percent(interval=None); ram = psutil.virtual_memory().percent
            b = psutil.sensors_battery() if psutil else None
            if b:
                p, pl = round(b.percent), bool(b.power_plugged); parts.append(f"Bat {p}%" + (" ⚡" if pl else ""))
                if self.last_plug is not None and pl != self.last_plug:
                    self.hud_show(f"Cargando · {p}%" if pl else f"Desconectado · {p}%", p, "#3ec28f" if pl else "#f0a030", "hud_battery"); self.mascot.happy = 40
                self.last_plug = pl
                if not pl and p <= c["low_batt"] and not self.warned and c["sys_alerts"]: self.warned = True; self.bus.notify.emit(f"Batería baja: {p}%. Conecta el cargador")
                if pl or p > c["low_batt"] + 5: self.warned = False
                if pl and p >= 100 and not self.full_said: self.full_said = True; self.hud_show("Batería completa", 100, "#3ec28f", "hud_battery")
                if p < 95: self.full_said = False
            if self.last_vol: parts.append("Vol " + ("silencio" if self.last_vol[1] else f"{self.last_vol[0]}%"))
            cpu = psutil.cpu_percent(); ram = psutil.virtual_memory().percent; parts.append(f"CPU {round(cpu)}%")
            if c["sys_alerts"]:
                self.cpu_hi = self.cpu_hi + 1 if cpu > 90 else 0
                if self.cpu_hi == 3: self.bus.notify.emit("El procesador lleva rato al máximo (CPU sobre 90%)")
                if ram > 92 and not self.ram_warn: self.ram_warn = True; self.bus.notify.emit(f"Memoria casi llena ({round(ram)}%)")
                if ram < 85: self.ram_warn = False
                du = psutil.disk_usage(os.path.abspath(os.sep)).percent
                if du > 95 and not self.disk_warn: self.disk_warn = True; self.bus.notify.emit(f"El disco principal está casi lleno ({round(du)}%)")
                if du < 92: self.disk_warn = False
            new = self.get_drives()
            for d in new - self.drives: self.hud_show("Unidad conectada: " + d, None, "#2bb5e8", "hud_usb")
            for d in self.drives - new: self.hud_show("Unidad retirada: " + d, None, "#f0a030", "hud_usb")
            self.drives = new
        except Exception: pass
        txt = "  ·  ".join(parts)
        if txt != self.sysl.text(): self.sysl.setText(txt); self.apply_cfg()
    def net_poll(self):
        if not self.cfg["hud_net"]: return
        def run():
            import socket
            try: socket.create_connection(("1.1.1.1", 53), timeout=2).close(); ok = True
            except OSError: ok = False
            self.bus.net.emit(ok)
        threading.Thread(target=run, daemon=True).start()
    def set_net(self, ok):
        if self.net_ok is not None and ok != self.net_ok: self.hud_show("Internet restablecido" if ok else "Sin conexión a internet", None, "#3ec28f" if ok else "#e24b4a", "hud_net")
        self.net_ok = ok
    def sys_cmd(self, t):
        import re
        m = re.search(r"volumen (?:al |a |en )?(\d{1,3})", t)
        if AudioUtilities and (m or t.startswith(("sube el volumen", "baja el volumen", "subir volumen", "bajar volumen")) or t in ("silencio", "silencia", "silenciar", "mutea", "quita el silencio", "activa el sonido", "volumen", "qué volumen tengo", "que volumen tengo")):
            try:
                v, mu = get_vol()
                if m: set_vol(int(m[1])); msg = f"Volumen al {min(100, int(m[1]))}%"
                elif t.startswith(("sube", "subir")): set_vol(v + 10); msg = f"Volumen al {min(100, v + 10)}%"
                elif t.startswith(("baja", "bajar")): set_vol(v - 10); msg = f"Volumen al {max(0, v - 10)}%"
                elif t in ("silencio", "silencia", "silenciar", "mutea"): set_mute(True); msg = "Silenciado"
                elif t in ("quita el silencio", "activa el sonido"): set_mute(False); msg = "Sonido activado"
                else: msg = f"Volumen al {v}%" + (" (silenciado)" if mu else "")
                self.say(msg, False)
            except Exception as e: self.say(f"No pude controlar el volumen: {e}", False)
            return True
        m = re.search(r"brillo (?:al |a |en )?(\d{1,3})", t)
        if m:
            try: import screen_brightness_control as sbc; sbc.set_brightness(max(0, min(100, int(m[1])))); self.say(f"Brillo al {min(100, int(m[1]))}%", False)
            except Exception: self.say("Para controlar el brillo instala screen-brightness-control (pip install screen-brightness-control).", False)
            return True
        if psutil and re.search(r"(estado|cómo está|como esta|información|informacion|revisa) (del|de) (pc|equipo|computador|computadora)", t) or t in ("estado del pc", "estado"):
            L = []
            try:
                b = psutil.sensors_battery()
                if b: L.append(f"🔋 Batería: {round(b.percent)}% ({'cargando' if b.power_plugged else 'con batería'})")
                L.append(f"⚙ CPU: {round(psutil.cpu_percent(interval=0.3))}%"); vm = psutil.virtual_memory(); L.append(f"▦ Memoria: {round(vm.percent)}% de {round(vm.total / 2**30)} GB")
                du = psutil.disk_usage(os.path.abspath(os.sep)); L.append(f"▤ Disco: {round(du.percent)}% usado ({round(du.free / 2**30)} GB libres)")
                if self.last_vol: L.append("🔊 Volumen: " + ("silenciado" if self.last_vol[1] else f"{self.last_vol[0]}%"))
                L.append("🌐 Internet: " + ("conectado" if self.net_ok else "sin conexión" if self.net_ok is False else "revisando…"))
                h = (time.time() - psutil.boot_time()) / 3600; L.append(f"⏱ Encendido hace {int(h)} h {int((h % 1) * 60)} min")
            except Exception as e: L.append(f"No pude leer todo: {e}")
            self.say("<br>".join(L), False); return True
        if psutil and re.search(r"(cuánta|cuanta|qué|que|cómo|como|estado de la|nivel de).*(batería|bateria)|^batería$|^bateria$", t):
            b = psutil.sensors_battery()
            self.say("Este equipo no tiene batería." if not b else f"Batería al {round(b.percent)}% ({'cargando ⚡' if b.power_plugged else 'sin cargador'})", False); return True
        return False
    def spot(self, sp, cmd, q=""):
        threading.Thread(target=lambda: self.bus.notify2.emit(sp.do(cmd, q)), daemon=True).start()
    def on_reply(self, t):
        self.mascot.state = "idle"; self.typing.setText(""); self.history.append(("assistant", t)); self.say(re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", _html.escape(t)).replace("\n", "<br>"))
    def command(self, t, raw=""):
        import re as _re
        if self.sys_cmd(t): return True
        if self.google_cmd(t, raw or t): return True
        if t.startswith(("abre ", "abrir ")):
            n = t.split(" ", 1)[1].strip().strip('"')
            aliases = {"calculadora":"calc","calc":"calc","notepad":"notepad","bloc de notas":"notepad","explorador":"explorer","carpeta":"explorer","navegador":"https://www.google.com","chrome":"chrome","edge":"msedge","spotify":"spotify:","configuración":"ms-settings:","configuracion":"ms-settings:"}
            target = aliases.get(n, n)
            try:
                if target.startswith(("http://","https://","ms-settings:","spotify:")): webbrowser.open(target)
                elif os.path.exists(os.path.expandvars(os.path.expanduser(target))) or "\\" in target or "/" in target: os.startfile(os.path.expandvars(os.path.expanduser(target)))
                else: subprocess.Popen(["cmd","/c","start","",target], shell=False)
                self.say(f"Abriendo {n}.", False)
            except Exception as e:
                self.say(f"No pude abrir {n}: {e}", False)
            return True
        if t.startswith(("busca ", "buscar ")):
            q = raw.split(" ", 1)[1] if " " in raw else t.split(" ",1)[1]
            webbrowser.open("https://www.google.com/search?q=" + urllib.parse.quote(q)); self.say(f"Buscando '{q}'.", False); return True
        sp = Spotify(self.cfg)
        if "spotify" in t or t.startswith(("pon ","reproduce ","play ","pausa","pausar","reanuda","continúa","continua","siguiente","anterior","qué suena","que suena")):
            qclean = _re.sub(r"\ben spotify\b","",t).replace("spotify","").strip()
            cmds = {"pausa":"pause","pausar":"pause","reanuda":"play","continúa":"play","continua":"play","siguiente":"next","anterior":"prev","qué suena":"now","que suena":"now"}
            for k,v in cmds.items():
                if qclean == k or qclean.startswith(k+" "):
                    if v == "now":
                        st = getattr(self,"mst",{}) or {}
                        if st.get("title"): self.say(f"Suena: {st['title']} - {st.get('artist','')}", False)
                        else: self.say("No hay nada sonando ahora mismo.", False)
                        return True
                    if sp.connected() and getattr(self,'mst',{}).get('source')=='spotify':
                        def run(c=v): self.bus.notify2.emit(sp.cmd(c)); QTimer.singleShot(1000,self.np_poll)
                        threading.Thread(target=run, daemon=True).start()
                    else:
                        self.music_cmd({"pause":"toggle","play":"toggle","next":"next","prev":"prev"}.get(v,"toggle"))
                    return True
            if qclean.startswith(("pon ","reproduce ","play ")):
                q = _re.sub(r'^(pon|reproduce|play)\s+','',qclean,flags=_re.I).strip()
                if q:
                    if sp.connected():
                        def run(q=q): self.bus.notify2.emit(sp.cmd("play", q)); QTimer.singleShot(1200, self.np_poll)
                        threading.Thread(target=run, daemon=True).start()
                    else:
                        webbrowser.open("https://open.spotify.com/search/" + urllib.parse.quote(q))
                        self.say(f"Abrí Spotify con la búsqueda '{q}'.", False)
                    return True
        keys = {"pausa": 0xB3, "reanuda": 0xB3, "siguiente": 0xB0, "anterior": 0xB1, "sube el volumen": 0xAF, "baja el volumen": 0xAE, "silencio": 0xAD}
        for k, v in keys.items():
            if t == k: media_key(v); self.say("Listo.", False); return True
        if t in ("hora", "qué hora es", "que hora es"): self.say(datetime.now().strftime("Son las %H:%M del %d/%m/%Y"), False); return True
        if t.startswith("recuérdame") or t.startswith("recuerdame"):
            m = _re.search(r"en (\d+) (minuto|minutos|hora|horas)\s*(.*)", t); a = _re.search(r"a las (\d{1,2}):(\d{2})\s*(.*)", t)
            if m: d = int(m[1]) * (60 if m[2].startswith("hora") else 1); txt = m[3] or "tu recordatorio"
            elif a:
                now = datetime.now(); wdt = now.replace(hour=int(a[1]), minute=int(a[2]), second=0)
                wdt = wdt + timedelta(days=1) if wdt < now else wdt; d = (wdt - now).total_seconds() / 60; txt = a[3] or "tu recordatorio"
            else: self.say("Dime: 'recuérdame en 10 minutos tomar agua' o 'recuérdame a las 18:30 ...'", False); return True
            QTimer.singleShot(int(max(1,d) * 60000), lambda: self.bus.notify.emit(f"Recordatorio: {txt}")); self.say(f"Listo, te aviso en {int(d)} min.", False); return True
        if t in ("limpiar", "borrar chat", "limpia el chat"): self.chat.clear(); self.history.clear(); self.say("Chat limpiado.", False); return True
        return False

if __name__ == "__main__":
    try: os.makedirs(CFG_DIR, exist_ok=True); sys.stderr = open(os.path.join(CFG_DIR, "aenzoria.log"), "w", encoding="utf-8", buffering=1)
    except Exception: pass
    
    try: ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("AENZORIA.Asistente")
    except Exception: pass
    app = QApplication(sys.argv); app.setQuitOnLastWindowClosed(False); app.setStyleSheet(SCROLL_CSS); cfg = load(); w = Notch(cfg)
    ico = cat_icon(cfg["accent"]); app.setWindowIcon(ico); tray = QSystemTrayIcon(ico); tray.setToolTip("AENZORIA"); m = QMenu()
    tray.activated.connect(lambda r: w.setVisible(not w.isVisible()) if r == QSystemTrayIcon.Trigger else None)
    for txt, fn in (("Mostrar/Ocultar", lambda: w.setVisible(not w.isVisible())), ("Ajustes", w.open_settings), ("Salir", app.quit)):
        a = QAction(txt, m); a.triggered.connect(fn); m.addAction(a)
    m.addSeparator()
    def tog(key):
        def f(v):
            cfg[key] = bool(v); save(cfg); w.apply_cfg()
            if key == "autostart":
                try: set_autostart(bool(v))
                except Exception: pass
        return f
    for key, txt in (("autostart", "Iniciar con Windows"), ("show_mascot", "Mostrar al gatito"), ("minimal", "Notch mínimo")):
        a = QAction(txt, m); a.setCheckable(True); a.setChecked(bool(cfg[key])); a.toggled.connect(tog(key)); m.addAction(a)
    try: w.install_hotkey(app)
    except Exception: pass
    app.aboutToQuit.connect(w.pomo_save)
    tray.setContextMenu(m); tray.show(); w.show(); sys.exit(app.exec()).setContextMenu(m); tray.show(); w.show(); sys.exit(app.exec())