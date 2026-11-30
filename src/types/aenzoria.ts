export type PageId =
  | 'music'
  | 'pomo'
  | 'water'
  | 'shelf'
  | 'tasks'
  | 'rest'
  | 'today'
  | 'status'
  | 'chat';

export type ToneKey =
  | 'Amable'
  | 'Divertida'
  | 'Profesional'
  | 'Directa'
  | 'Chilena';

export type NotchStyle = 'Classic' | 'Floating';
export type OpenMode = 'Hover' | 'Click';
export type NotchPos = 'Izquierda' | 'Centro' | 'Derecha';
export type RingMode = 'Auto' | 'Water' | 'To-do' | 'Off';
export type NotchScale = 'Auto' | '100%' | '115%' | '130%' | '150%';

export type BuiltinMascotPoseId =
  | 'idle'
  | 'wave'
  | 'sleep'
  | 'heart'
  | 'music'
  | 'laptop'
  | 'idea'
  | 'curious'
  | 'gaming'
  | 'surprised'
  | 'playful';

export type MascotMode = 'auto' | 'fixed';

export interface CustomMascotPose {
  id: string;
  label: string;
  src: string;
  isGif?: boolean;
  bgRemoved?: boolean;
  createdAt: string;
}

export interface MascotPoseMeta {
  id: BuiltinMascotPoseId;
  label: string;
  hint: string;
  src: string;
}

export interface PageConfig {
  id: PageId;
  on: boolean;
}

export interface TaskItem {
  id: string;
  t: string;
  d: boolean;
  due: string;
  n: boolean;
  created: string;
}

export interface ShelfItem {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  filePath?: string;
  previewUrl?: string;
  addedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ts: string;
  attachmentName?: string;
  attachmentPreview?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  source: string;
  read: boolean;
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  src?: string;
  artworkUrl?: string;
  source?: 'local' | 'smtc' | 'spotify';
  spotifyUri?: string;
  coverColor: string;
}

export interface AenzoriaConfig {
  name: string;
  tone: ToneKey;
  extra: string;
  speak: boolean;
  accent: string;
  sleep_min: number;
  start_with_windows: boolean;
  hide_fs: boolean;
  monitor: number;
  pages: PageConfig[];
  last_page: PageId;
  open_mode: OpenMode;
  auto_close: boolean;
  close_ms: number;
  hotkey: boolean;
  hotkey_seq: string;
  style: NotchStyle;
  glass: boolean;
  glass_tint: number;
  anim_speed: 'Normal' | 'Fast';
  motion_blur: boolean;
  page_icons: boolean;
  animate: boolean;
  eyes_follow: boolean;
  show_mascot: boolean;
  mascot_mode: MascotMode;
  mascot_fixed_pose: string;
  mascot_react_hover: boolean;
  mascot_react_music: boolean;
  mascot_react_work: boolean;
  mascot_react_sleep: boolean;
  mascot_breathing: boolean;
  mascot_custom_poses: CustomMascotPose[];
  show_clock: boolean;
  minimal: boolean;
  sounds: boolean;
  hud_on: boolean;
  hud_sec: number;
  hud_volume: boolean;
  hud_brightness: boolean;
  hud_capslock: boolean;
  hud_input_lang: boolean;
  hud_battery: boolean;
  hud_wifi: boolean;
  hud_bluetooth: boolean;
  pos: NotchPos;
  notch_scale: NotchScale;
  opacity: number;
  ring_mode: RingMode;
  pomo_work: number;
  pomo_break: number;
  pomo_long: number;
  pomo_auto: boolean;
  pomo_focus_min_today: number;
  pomo_sessions_today: number;
  water_on: boolean;
  water_min: number;
  water_goal_l: number;
  water_bottle_ml: number;
  water_start: string;
  water_end: string;
  water_day: string;
  water_ml: number;
  rest_on: boolean;
  rest_min: number;
  lyrics_on: boolean;
  lyrics_offset: number;
  spotify_client_id: string;
  tasks: TaskItem[];
  task_remind_start: boolean;
  task_remind_end: boolean;
  task_snooze: 5 | 10 | 15;
  week_start: 'Sunday' | 'Monday';
  task_view: 'Month' | 'Week';
  task_calendar_sync: boolean;
  notch_notifications: boolean;
  message_preview: boolean;
  today_page: boolean;
  widgets_page: boolean;
  widgets_side: 'Left' | 'Right';
  widgets: {
    week: boolean;
    water: boolean;
    focus_today: boolean;
    worldclock: boolean;
    battery: boolean;
    mouse: boolean;
    countdown: boolean;
    weather: boolean;
  };
  world_city_1: string;
  world_city_2: string;
  countdown_title: string;
  countdown_date: string;
  shelf_start_empty: boolean;
  clip_limit: number;
  clip_remember: boolean;
  ocr_shortcut: boolean;
}

export const PAGES_META: Record<
  PageId | 'settings',
  { label: string; color: string }
> = {
  music: { label: 'Music', color: '#FF4D6D' },
  pomo: { label: 'Pomodoro', color: '#FF9F1C' },
  water: { label: 'Water', color: '#38BDF8' },
  shelf: { label: 'Shelf', color: '#A855F7' },
  tasks: { label: 'To-do', color: '#22C55E' },
  rest: { label: 'Descanso', color: '#818CF8' },
  today: { label: 'Today', color: '#3B82F6' },
  status: { label: 'Widgets', color: '#2DD4BF' },
  chat: { label: 'Ask AENZORIA', color: '#7c5cff' },
  settings: { label: 'Settings', color: '#9CA3AF' },
};

export const TONES_INFO: Record<ToneKey, string> = {
  Amable: 'Cálida y cercana',
  Divertida: 'Bromista y entretenida',
  Profesional: 'Formal y precisa',
  Directa: 'Breve y al grano',
  Chilena: 'Informal con modismos chilenos suaves',
};

export const WORLD_CITIES: Array<{ id: string; label: string; tz: string }> = [
  { id: 'America/Santiago', label: 'Santiago', tz: 'America/Santiago' },
  { id: 'America/New_York', label: 'New York', tz: 'America/New_York' },
  { id: 'Europe/London', label: 'London', tz: 'Europe/London' },
  { id: 'Europe/Madrid', label: 'Madrid', tz: 'Europe/Madrid' },
  { id: 'Asia/Tokyo', label: 'Tokyo', tz: 'Asia/Tokyo' },
  { id: 'America/Mexico_City', label: 'Ciudad de México', tz: 'America/Mexico_City' },
];

export const DEFAULT_PAGE_IDS: PageId[] = [
  'music',
  'pomo',
  'water',
  'shelf',
  'tasks',
  'rest',
  'today',
  'status',
  'chat',
];

export const DEFAULT_CONFIG: AenzoriaConfig = {
  name: 'AENZORIA',
  tone: 'Amable',
  extra: '',
  speak: false,
  accent: '#7c5cff',
  sleep_min: 3,
  start_with_windows: false,
  hide_fs: true,
  monitor: 0,
  pages: DEFAULT_PAGE_IDS.map((id) => ({ id, on: id !== 'chat' })),
  last_page: 'music',
  open_mode: 'Hover',
  auto_close: false,
  close_ms: 900,
  hotkey: true,
  hotkey_seq: 'Ctrl+Alt+Space',
  style: 'Classic',
  glass: true,
  glass_tint: 40,
  anim_speed: 'Normal',
  motion_blur: false,
  page_icons: false,
  animate: true,
  eyes_follow: true,
  show_mascot: true,
  mascot_mode: 'auto',
  mascot_fixed_pose: 'idle',
  mascot_react_hover: true,
  mascot_react_music: true,
  mascot_react_work: true,
  mascot_react_sleep: true,
  mascot_breathing: true,
  mascot_custom_poses: [],
  show_clock: true,
  minimal: false,
  sounds: true,
  hud_on: true,
  hud_sec: 1.8,
  hud_volume: true,
  hud_brightness: true,
  hud_capslock: true,
  hud_input_lang: true,
  hud_battery: true,
  hud_wifi: true,
  hud_bluetooth: true,
  pos: 'Centro',
  notch_scale: '100%',
  opacity: 100,
  ring_mode: 'Auto',
  pomo_work: 25,
  pomo_break: 5,
  pomo_long: 15,
  pomo_auto: false,
  pomo_focus_min_today: 0,
  pomo_sessions_today: 0,
  water_on: false,
  water_min: 60,
  water_goal_l: 1.5,
  water_bottle_ml: 500,
  water_start: '08:00',
  water_end: '17:00',
  water_day: (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  })(),
  water_ml: 0,
  rest_on: false,
  rest_min: 20,
  lyrics_on: true,
  lyrics_offset: 0.3,
  spotify_client_id: '',
  tasks: [],
  task_remind_start: true,
  task_remind_end: true,
  task_snooze: 10,
  week_start: 'Monday',
  task_view: 'Month',
  task_calendar_sync: false,
  notch_notifications: true,
  message_preview: true,
  today_page: true,
  widgets_page: true,
  widgets_side: 'Right',
  widgets: {
    week: true,
    water: true,
    focus_today: true,
    worldclock: true,
    battery: true,
    mouse: false,
    countdown: true,
    weather: true,
  },
  world_city_1: 'America/Santiago',
  world_city_2: 'Asia/Tokyo',
  countdown_title: 'Año Nuevo',
  countdown_date: '2027-01-01',
  shelf_start_empty: false,
  clip_limit: 10,
  clip_remember: true,
  ocr_shortcut: true,
};

export const BUILTIN_MASCOT_POSES: MascotPoseMeta[] = [
  {
    id: 'idle',
    label: 'Sentado',
    hint: 'Reposo mirando al frente',
    src: 'assets/mascots/poses/idle.png',
  },
  {
    id: 'wave',
    label: 'Saludando',
    hint: 'Guiñando al abrir o hacer hover',
    src: 'assets/mascots/poses/wave.png',
  },
  {
    id: 'sleep',
    label: 'Durmiendo',
    hint: 'Con Zzz tras inactividad',
    src: 'assets/mascots/poses/sleep.png',
  },
  {
    id: 'heart',
    label: 'Corazón',
    hint: 'Afecto al acariciar o celebrar',
    src: 'assets/mascots/poses/heart.png',
  },
  {
    id: 'music',
    label: 'Música',
    hint: 'Con audífonos al reproducir',
    src: 'assets/mascots/poses/music.png',
  },
  {
    id: 'laptop',
    label: 'Laptop',
    hint: 'Programando en Chat / Pomodoro',
    src: 'assets/mascots/poses/laptop.png',
  },
  {
    id: 'idea',
    label: 'Idea',
    hint: 'Bombilla al responder en Ask',
    src: 'assets/mascots/poses/idea.png',
  },
  {
    id: 'curious',
    label: 'Curioso',
    hint: 'Pensando respuesta con ?',
    src: 'assets/mascots/poses/curious.png',
  },
  {
    id: 'gaming',
    label: 'VR / Gaming',
    hint: 'Con visor de realidad virtual',
    src: 'assets/mascots/poses/gaming.png',
  },
  {
    id: 'surprised',
    label: 'Sorprendido',
    hint: 'Patitas en la cara',
    src: 'assets/mascots/poses/surprised.png',
  },
  {
    id: 'playful',
    label: 'Jugando',
    hint: 'Acostado feliz',
    src: 'assets/mascots/poses/playful.png',
  },
];

