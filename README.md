# AENZORIA 1.5.2

**Asistente flotante inteligente estilo Dynamic Island / Notch para Windows 11**, construido con **Electron**, **React**, **TypeScript**, **Tailwind CSS** y **Gemini API**.

AENZORIA vive discretamente en el borde superior de tu pantalla con una mascota interactiva, telemetría del sistema en tiempo real, reproductor multimedia sincronizado, herramientas de productividad y un asistente conversacional con voz neuronal femenina capaz de controlar funciones reales de Windows 11.

---

## Características principales

### Ask AENZORIA (IA, voz y control de Windows 11)
- **Chat en streaming en tiempo real** con formato Markdown enriquecido (tablas limpias, listas, negritas y bloques de código con resaltado y botón **Copiar código**).
- **Memoria conversacional activa** (últimos 10 mensajes) y entrada multimodal mediante adjuntos o pegado de imágenes (`Ctrl + V`).
- **Control real de Windows 11**: abrir/cerrar aplicaciones, buscar y abrir archivos, ajustar volumen/brillo/energía, controlar multimedia, leer pantalla bajo demanda y gestionar tareas o calendario.
- **Voz neuronal femenina (`msedge-tts`)**: voces naturales (`es-CL-CatalinaNeural`, `es-MX-DaliaNeural`, `es-ES-ElviraNeural`) con limpieza inteligente de Markdown, código y tablas, más botón rápido **Detener voz**.
- **Dictado manos libres**: captura por micrófono con detección automática de silencio y transcripción automática.
- **Atajo global**: `Ctrl + Alt + Space` para abrir o enfocar el asistente al instante, y `Tab` dentro del chat para abrir el **Traductor instantáneo**.

### Notch flotante y mascota interactiva
- Ventana **100 % transparente** sin barra de título nativa de Windows, con redimensionamiento dinámico al expandir o contraer y cierre automático al cambiar a otra aplicación.
- **Mascota animada** reactiva al estado del sistema (música, batería baja, pensamiento, habla, reposo nocturno y poses personalizables).
- **Dock inferior minimalista** con acceso rápido a cada módulo y soporte para posición superior, escala y apariencia personalizada.

### Música y letras sincronizadas
- Detección nativa de medios activos en Windows 11 (**SMTC**: Spotify Desktop, navegador y otros reproductores) y sincronización opcional con **Spotify Web API (PKCE)**.
- Controles de reproducción, barra de progreso, paleta de color adaptativa por carátula y modo ampliado con **letras sincronizadas**.

### Productividad y utilidades de escritorio
- **Today & Calendario**: reloj del sistema, agenda del día, notificaciones y sincronización opcional con **Google Calendar y Gmail**.
- **To-do**: lista de tareas rápida con estados completados y fechas.
- **Pomodoro y Descanso visual (20-20-20)**: temporizadores configurables con avisos y modo nocturno.
- **Hidratación (Water)**: seguimiento diario de vasos/litros de agua y recordatorios.
- **Shelf (Estante de archivos)**: arrastra y suelta archivos o imágenes al notch para guardarlos temporalmente y abrirlos con un clic.
- **Portapapeles, OCR de pantalla, calculadora y conversor de divisas en vivo** desde el cuadro de entrada.

### Telemetría y hardware en tiempo real (Windows 11)
- Sincronización bidireccional del **volumen maestro** mediante Windows Core Audio (`IAudioEndpointVolume`).
- Lectura real de **batería** (porcentaje, estado de carga y ahorro), **brillo de pantalla**, **Wi-Fi** y avisos tipo **HUD** al cambiar ajustes desde teclado o sistema.

---

## Requisitos previos

- **Sistema operativo**: Windows 11 / Windows 10 (x64) para funciones nativas de escritorio (también incluye modo web de desarrollo/vista previa).
- **Node.js**: versión **20 o superior** (incluye `npm`).
- **Opcional**:
  - Clave de **Gemini API** (puedes configurarla en `.env` o directamente desde `Ajustes > Ask AENZORIA` en la app de escritorio).
  - Client ID de **Google Cloud Console** (tipo *Aplicación de escritorio*) si deseas conectar Google Calendar y Gmail.
  - Client ID de **Spotify Developer** si deseas vincular la API de Spotify además del detector nativo de Windows.

---

## Instalación rápida en Windows (recomendado)

1. Descarga o clona este repositorio:
   ```bash
   git clone https://github.com/Crt2026/AENZORIA.git
   cd AENZORIA
   ```
2. Ejecuta **`INSTALAR_AENZORIA.bat`** (doble clic).
   El instalador automático:
   - Copia los archivos en `%LOCALAPPDATA%\AENZORIA`.
   - Instala las dependencias de Node.js y el motor Electron.
   - Compila la interfaz web con Vite.
   - Crea los accesos directos en el **Escritorio** y el **Menú Inicio**, y registra la aplicación en Windows.

### Scripts `.bat` incluidos para Windows

| Archivo | Función |
| --- | --- |
| `INSTALAR_AENZORIA.bat` | Instala dependencias, compila, crea accesos directos e inicia AENZORIA. |
| `ABRIR_AENZORIA.bat` | Inicia directamente la aplicación instalada. |
| `COMPILAR_AENZORIA.bat` | Genera el instalador ejecutable `AENZORIA-Setup-1.5.2.exe` en `release/`. |
| `DESINSTALAR_AENZORIA.bat` | Cierra la app y elimina la instalación y accesos directos de Windows. |

---

## Desarrollo desde código fuente

1. Instala las dependencias:
   ```bash
   npm install
   ```

2. Crea tu archivo `.env` tomando como base `.env.example`:
   ```env
   GEMINI_API_KEY="TU_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   SPOTIFY_CLIENT_ID=""
   ```

3. Elige el modo de ejecución:

   - **Modo escritorio completo (Electron + servidor Vite/Express en caliente)**:
     ```bash
     npm run dev:electron
     ```
   - **Solo servidor web (puerto 3000)**:
     ```bash
     npm run dev
     ```
   - **Compilar frontend (`dist/`)**:
     ```bash
     npm run build
     ```
   - **Verificar tipos TypeScript**:
     ```bash
     npm run lint
     ```
   - **Empaquetar instalador `.exe` para Windows x64**:
     ```bash
     npm run build:electron
     ```

---

## Configuración de integraciones

- **Gemini API**: En la app de escritorio ve a **Ajustes > Ask AENZORIA** e ingresa tu API Key (se guarda de forma persistente en la configuración local de Electron), o defínela en `GEMINI_API_KEY` para el servidor web.
- **Google Calendar y Gmail**: Usa un **Client ID de tipo Aplicación de escritorio** de Google Cloud Console. AENZORIA utiliza el flujo oficial OAuth 2.0 Loopback con PKCE (`http://127.0.0.1:42813/oauth2callback`).
- **Voz neuronal**: Selecciona tu voz favorita en **Ajustes > Ask AENZORIA > Voz neuronal femenina** y haz clic en **Probar voz**.

---

## Estructura del proyecto

```text
AENZORIA/
├── electron/
│   ├── main.cjs            # Ventana transparente, tray, IPC, Gemini Agent, SMTC, Core Audio y OAuth loopback
│   ├── preload.cjs         # Puente seguro contextBridge hacia el frontend
│   ├── win-bridge.ps1      # Puente PowerShell/WinRT para telemetría y controles de Windows 11
│   └── installer.nsh       # Script auxiliar para empaquetado NSIS
├── src/
│   ├── components/         # Notch, mascota, ajustes (SettingsModal), íconos 3D y vistas por módulo
│   ├── hooks/              # Hooks de audio/letras, estado del sistema y almacenamiento
│   ├── services/           # Clientes de Google Workspace, Spotify y Gemini
│   ├── utils/              # TTS neuronal, omnibox, colores adaptativos y utilidades UI
│   ├── types/              # Definiciones TypeScript globales
│   └── App.tsx             # Núcleo de la interfaz y coordinación de estados
├── scripts/                # Scripts de instalación en Windows y empaquetado de release
├── public/                 # Recursos estáticos e íconos de la aplicación
├── server.ts               # Servidor Express + Vite (chat streaming, transcripción, TTS y descarga ZIP)
├── .env.example            # Plantilla de variables de entorno
└── package.json            # Dependencias y scripts de compilación
```

---

## Stack tecnológico

- **Escritorio**: Electron 35, electron-updater, electron-builder (NSIS x64), PowerShell WinRT / Core Audio
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Framer Motion (`motion`), Lucide Icons
- **IA y Voz**: Google GenAI SDK (`@google/genai`), `msedge-tts`
- **Backend web**: Express, Vite, `tsx`

---

## Autor

Desarrollado por **Crt2026** · Proyecto **AENZORIA**.
