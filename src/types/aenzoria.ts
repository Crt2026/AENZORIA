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
export type SurfaceTheme = 'obsidian' | 'midnight' | 'adaptive';
export type CornerRoundness = 'compact' | 'normal' | 'ultra';
export type OpenMode = 'Hover' | 'Click';
export type NotchPos = 'Izquierda' | 'Centro' | 'Derecha';
export type RingMode = 'Auto' | 'Water' | 'To-do' | 'Off';
export type NotchScale = 'Auto' | '85%' | '100%' | '115%' | '130%' | '150%';
export type VisibilityMode = 'always' | 'maximized_safe' | 'desktop_only';

export type MascotPoseCategory =
  | 'clasicas'
  | 'productividad'
  | 'musica_gaming'
  | 'descanso_noche'
  | 'fantasia_especiales';

export const MASCOT_POSE_CATEGORIES: Array<{
  id: MascotPoseCategory;
  label: string;
}> = [
  { id: 'clasicas', label: 'Clásicas' },
  { id: 'productividad', label: 'Productividad y Estudio' },
  { id: 'musica_gaming', label: 'Música y Gaming' },
  { id: 'descanso_noche', label: 'Descanso y Noche' },
  { id: 'fantasia_especiales', label: 'Fantasía y Especiales' },
];

export type BuiltinMascotPoseId =
  | 'idle'
  | 'wave'
  | 'sleep'
  | 'heart'
  | 'proud'
  | 'music'
  | 'peek'
  | 'stretch'
  | 'gaming'
  | 'controller'
  | 'surprised'
  | 'playful'
  | 'butterfly'
  | 'celebrate'
  | 'box'
  | 'blanket'
  | 'run'
  | 'laptop'
  | 'crown'
  | 'sad'
  | 'pawsup'
  | 'wink_heart'
  | 'deep_sleep'
  | 'dj'
  | 'box_surprise'
  | 'crown_glow'
  | 'starhug'
  | 'scarf'
  | 'puppy_hearts'
  | 'hoodie_wave'
  | 'cool'
  | 'cup'
  | 'curious'
  | 'sleep_heart'
  | 'read_idea'
  | 'celebrate_stars'
  | 'astronaut'
  | 'hacker'
  | 'backpack'
  | 'moon'
  | 's3_sit'
  | 's3_wave'
  | 's3_hoodie_blue'
  | 's3_cloud_sleep'
  | 's3_star_hug'
  | 's3_music'
  | 's3_vr_holo'
  | 's3_peek'
  | 's3_crown_happy'
  | 's3_box_uwu'
  | 's3_astronaut'
  | 's3_heart'
  | 's3_read_book'
  | 's3_yawn_stretch'
  | 's3_butterfly'
  | 's3_gamer_pro'
  | 's3_raincoat'
  | 's3_run_fast'
  | 's3_happy_hearts'
  | 's3_night_moon'
  | 's4_king_cyan'
  | 's4_music_side'
  | 's4_cup'
  | 's4_hoodie_dark'
  | 's4_curious'
  | 's4_wink_patita'
  | 's4_cloud_nap'
  | 's4_belly_sleep'
  | 's4_pixel_glasses'
  | 's4_bright_star'
  | 's4_astronaut_planets'
  | 's4_moon_crescent'
  | 's4_laptop_idea'
  | 's4_angel_halo'
  | 's4_box_surprise'
  | 's4_vr_holo'
  | 's4_pink_bow'
  | 's4_cute_eyes'
  | 's4_black_cap'
  | 's4_purple_hoodie'
  | 's4_big_heart'
  | 's4_sunset_city'
  | 's4_peek_edge'
  | 's4_dash_fast'
  | 's5_emperor'
  | 's5_astronaut_wave'
  | 's5_cup_heart'
  | 's5_dj'
  | 's5_cloud_kitten'
  | 's5_angel_star'
  | 's5_cool_pixels'
  | 's5_hoodie_think'
  | 's5_wink_z'
  | 's5_box_hearts'
  | 's5_gamer_focus'
  | 's5_nap_kitten'
  | 's5_bow_heart'
  | 's5_bat_devil'
  | 's5_ninja_blue'
  | 's5_wizard'
  | 's5_angel_float'
  | 's5_mecha'
  | 's5_bubble'
  | 's5_penguin_hug'
  | 's5_peek_cute'
  | 's5_read_idea'
  | 's5_yarn'
  | 's5_winter_beanie'
  | 's5_night_moon'
  | 's6_king_cushion'
  | 's6_music'
  | 's6_box'
  | 's6_dino_pajama'
  | 's6_cloud_sleep'
  | 's6_cool_gold'
  | 's6_angel_star'
  | 's6_ninja_katana'
  | 's6_astronaut_rocket'
  | 's6_witch_broom'
  | 's6_penguin_hug'
  | 's6_mermaid'
  | 's6_magic_book'
  | 's6_bubble_tea'
  | 's6_vr_holo'
  | 's6_bow_heart'
  | 's6_blanket_kitten'
  | 's6_dj_sit'
  | 's6_christmas'
  | 's6_rain_boba'
  | 's6_bat_heart'
  | 's6_jar_lights'
  | 's6_superhero'
  | 's6_flower_crown'
  | 's6_soccer'
  | 's6_lying_happy'
  | 's6_tablet'
  | 's6_winter_scarf'
  | 's6_glasses_backpack'
  | 's6_moon_sleep'
  | 'inlove'
  | 'idea';

export type MascotMode = 'auto' | 'fixed';

export interface CustomMascotPose {
  id: string;
  label: string;
  src: string;
  isGif?: boolean;
  bgRemoved?: boolean;
  bgMode?: 'transparent' | 'dark' | 'light';
  eyeOverlay?: boolean;
  createdAt: string;
}

export interface MascotPoseMeta {
  id: BuiltinMascotPoseId;
  label: string;
  hint: string;
  src: string;
  category: MascotPoseCategory;
  set?: 1 | 2 | 3 | 4 | 5 | 6;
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
  voice_id?: 'es-CL-CatalinaNeural' | 'es-MX-DaliaNeural' | 'es-ES-ElviraNeural';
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
  surface_theme: SurfaceTheme;
  corner_roundness: CornerRoundness;
  notch_glow_border: boolean;
  notch_shadow: boolean;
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
  offset_y: number;
  visibility_mode: VisibilityMode;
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
  _solidBlackMigrated?: boolean;
  _cleanPlayerMigrated?: boolean;
  _dock9Migrated?: boolean;
  _hoverCloseMigrated?: boolean;
  _iosDotsDefaultMigrated?: boolean;
  _videoLayoutMigrated?: boolean;
  _nusaHoverMigrated?: boolean;
  _nusaDockV2Migrated?: boolean;
  _nusaCompact85Migrated?: boolean;
  _nusaCleanDotsV3Migrated?: boolean;
  _nusaDockIconsV4Migrated?: boolean;
}

export const PAGES_META: Record<
  PageId | 'settings',
  { label: string; color: string }
> = {
  music: { label: 'Música', color: '#FF3B6B' },
  pomo: { label: 'Temporizador', color: '#FF9F1C' },
  water: { label: 'Agua', color: '#38BDF8' },
  shelf: { label: 'Estante', color: '#A855F7' },
  tasks: { label: 'Tareas', color: '#22C55E' },
  rest: { label: 'Modo noche', color: '#818CF8' },
  today: { label: 'Tarjetas', color: '#3B82F6' },
  status: { label: 'Widgets', color: '#2DD4BF' },
  chat: { label: 'Ask AENZORIA', color: '#7c5cff' },
  settings: { label: 'Ajustes', color: '#9CA3AF' },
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
  voice_id: 'es-CL-CatalinaNeural',
  accent: '#7c5cff',
  sleep_min: 2,
  start_with_windows: false,
  hide_fs: true,
  monitor: 0,
  pages: DEFAULT_PAGE_IDS.map((id) => ({ id, on: true })),
  last_page: 'music',
  open_mode: 'Hover',
  auto_close: true,
  close_ms: 220,
  hotkey: true,
  hotkey_seq: 'Ctrl+Alt+Space',
  style: 'Classic',
  surface_theme: 'obsidian',
  corner_roundness: 'normal',
  notch_glow_border: true,
  notch_shadow: false,
  glass: false,
  glass_tint: 0,
  anim_speed: 'Normal',
  motion_blur: false,
  page_icons: true,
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
  hud_sec: 1.5,
  hud_volume: true,
  hud_brightness: true,
  hud_capslock: true,
  hud_input_lang: true,
  hud_battery: true,
  hud_wifi: true,
  hud_bluetooth: true,
  pos: 'Centro',
  notch_scale: '85%',
  offset_y: 0,
  visibility_mode: 'maximized_safe',
  opacity: 100,
  ring_mode: 'Auto',
  pomo_work: 25,
  pomo_break: 5,
  pomo_long: 15,
  pomo_auto: false,
  pomo_focus_min_today: 0,
  pomo_sessions_today: 0,
  water_on: true,
  water_min: 60,
  water_goal_l: 2,
  water_bottle_ml: 250,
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
  lyrics_on: false,
  lyrics_offset: 0.3,
  spotify_client_id: 'b1b114cdee9644ddb1810712b8e25eb9',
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
  // SET 1 (20 poses)
  { id: 'idle', label: 'Sentado', hint: 'Reposo mirando al frente', src: 'assets/mascots/poses/idle.png', category: 'clasicas', set: 1 },
  { id: 'wave', label: 'Saludando', hint: 'Guiño + patita levantada', src: 'assets/mascots/poses/wave.png', category: 'clasicas', set: 1 },
  { id: 'sleep', label: 'Durmiendo', hint: 'Con Zzz tras inactividad', src: 'assets/mascots/poses/sleep.png', category: 'descanso_noche', set: 1 },
  { id: 'heart', label: 'Corazón', hint: 'Abrazando corazón neón', src: 'assets/mascots/poses/heart.png', category: 'clasicas', set: 1 },
  { id: 'proud', label: 'Orgulloso', hint: 'De pie con carita feliz', src: 'assets/mascots/poses/proud.png', category: 'clasicas', set: 1 },
  { id: 'music', label: 'Música', hint: 'Con audífonos y notas', src: 'assets/mascots/poses/music.png', category: 'musica_gaming', set: 1 },
  { id: 'peek', label: 'Asomándose', hint: 'Curioso con signo ?', src: 'assets/mascots/poses/peek.png', category: 'clasicas', set: 1 },
  { id: 'stretch', label: 'Estirándose', hint: 'Ojos >w< estirándose feliz', src: 'assets/mascots/poses/stretch.png', category: 'descanso_noche', set: 1 },
  { id: 'gaming', label: 'VR / Gaming', hint: 'Visor neón en pantalla completa', src: 'assets/mascots/poses/gaming.png', category: 'musica_gaming', set: 1 },
  { id: 'controller', label: 'Gamer', hint: 'Jugando con mando pro', src: 'assets/mascots/poses/controller.png', category: 'musica_gaming', set: 1 },
  { id: 'surprised', label: 'Sorprendido', hint: 'Patitas en la cara + !!', src: 'assets/mascots/poses/surprised.png', category: 'clasicas', set: 1 },
  { id: 'playful', label: 'Jugando', hint: 'Panza arriba con corazones', src: 'assets/mascots/poses/playful.png', category: 'clasicas', set: 1 },
  { id: 'butterfly', label: 'Mariposa', hint: 'Mirando mariposa luminosa', src: 'assets/mascots/poses/butterfly.png', category: 'clasicas', set: 1 },
  { id: 'celebrate', label: 'Celebrando', hint: 'Saltando con estrellas', src: 'assets/mascots/poses/celebrate.png', category: 'clasicas', set: 1 },
  { id: 'box', label: 'En caja', hint: 'Escondido en cajita con huella', src: 'assets/mascots/poses/box.png', category: 'clasicas', set: 1 },
  { id: 'blanket', label: 'En manta', hint: 'Acurrucado en modo descanso', src: 'assets/mascots/poses/blanket.png', category: 'descanso_noche', set: 1 },
  { id: 'run', label: 'Corriendo', hint: 'Dash rápido al cambiar pestañas', src: 'assets/mascots/poses/run.png', category: 'clasicas', set: 1 },
  { id: 'laptop', label: 'Programando', hint: 'Con lentes y laptop en Chat/To-do', src: 'assets/mascots/poses/laptop.png', category: 'productividad', set: 1 },
  { id: 'crown', label: 'Rey / Corona', hint: 'Al completar Pomodoro o tareas', src: 'assets/mascots/poses/crown.png', category: 'fantasia_especiales', set: 1 },
  { id: 'sad', label: 'Tierno / Triste', hint: 'Batería baja o Wi-Fi desconectado', src: 'assets/mascots/poses/sad.png', category: 'clasicas', set: 1 },

  // SET 2 (20 poses)
  { id: 'pawsup', label: 'Patitas arriba', hint: 'Sentado mostrando patitas', src: 'assets/mascots/poses/pawsup.png', category: 'clasicas', set: 2 },
  { id: 'wink_heart', label: 'Guiño ♥', hint: 'Saludando con corazón neón', src: 'assets/mascots/poses/wink_heart.png', category: 'clasicas', set: 2 },
  { id: 'deep_sleep', label: 'Siesta Zzz', hint: 'Dormido profundo con Zzz', src: 'assets/mascots/poses/deep_sleep.png', category: 'descanso_noche', set: 2 },
  { id: 'dj', label: 'DJ / Música', hint: 'Audífonos con huella y notas', src: 'assets/mascots/poses/dj.png', category: 'musica_gaming', set: 2 },
  { id: 'box_surprise', label: 'Caja sorpresa', hint: 'Asomado curioso en la caja', src: 'assets/mascots/poses/box_surprise.png', category: 'clasicas', set: 2 },
  { id: 'crown_glow', label: 'Corona neón', hint: 'Celebrando con corona brillante', src: 'assets/mascots/poses/crown_glow.png', category: 'fantasia_especiales', set: 2 },
  { id: 'starhug', label: 'Estrella', hint: 'Abrazando estrella brillante', src: 'assets/mascots/poses/starhug.png', category: 'fantasia_especiales', set: 2 },
  { id: 'scarf', label: 'Con bufanda', hint: 'Abrigado saludando feliz', src: 'assets/mascots/poses/scarf.png', category: 'descanso_noche', set: 2 },
  { id: 'puppy_hearts', label: 'Enamorado ♥', hint: 'Ojos brillantes con corazones', src: 'assets/mascots/poses/puppy_hearts.png', category: 'clasicas', set: 2 },
  { id: 'hoodie_wave', label: 'Sudadera', hint: 'Capucha neón saludando', src: 'assets/mascots/poses/hoodie_wave.png', category: 'clasicas', set: 2 },
  { id: 'cool', label: 'Cool', hint: 'Lentes pixelados con estilo', src: 'assets/mascots/poses/cool.png', category: 'musica_gaming', set: 2 },
  { id: 'cup', label: 'En taza', hint: 'En taza neón (agua / descanso)', src: 'assets/mascots/poses/cup.png', category: 'descanso_noche', set: 2 },
  { id: 'curious', label: 'Curioso', hint: 'Mirando atento de perfil', src: 'assets/mascots/poses/curious.png', category: 'clasicas', set: 2 },
  { id: 'sleep_heart', label: 'Dormido ♥', hint: 'Siesta tierna con corazón', src: 'assets/mascots/poses/sleep_heart.png', category: 'descanso_noche', set: 2 },
  { id: 'read_idea', label: 'Leyendo 💡', hint: 'Con libro e idea luminosa', src: 'assets/mascots/poses/read_idea.png', category: 'productividad', set: 2 },
  { id: 'celebrate_stars', label: 'Festejando', hint: 'Saltando feliz >w< y estrellas', src: 'assets/mascots/poses/celebrate_stars.png', category: 'clasicas', set: 2 },
  { id: 'astronaut', label: 'Astronauta', hint: 'Explorando búsqueda e IA', src: 'assets/mascots/poses/astronaut.png', category: 'fantasia_especiales', set: 2 },
  { id: 'hacker', label: 'Hacker', hint: 'Múltiples pantallas flotantes', src: 'assets/mascots/poses/hacker.png', category: 'productividad', set: 2 },
  { id: 'backpack', label: 'Mochila', hint: 'Gorra y mochila lista', src: 'assets/mascots/poses/backpack.png', category: 'productividad', set: 2 },
  { id: 'moon', label: 'Bajo la luna', hint: 'Escena nocturna mirando la luna', src: 'assets/mascots/poses/moon.png', category: 'descanso_noche', set: 2 },

  // SET 3 (20 poses)
  { id: 's3_sit', label: 'Sentado clásico', hint: 'Pose limpia sentado de frente', src: 'assets/mascots/poses/s3_sit.png', category: 'clasicas', set: 3 },
  { id: 's3_wave', label: 'Saludo alegre', hint: 'Guiñando con patita arriba', src: 'assets/mascots/poses/s3_wave.png', category: 'clasicas', set: 3 },
  { id: 's3_hoodie_blue', label: 'Sudadera azul', hint: 'Capucha azul chill con ojos cerrados', src: 'assets/mascots/poses/s3_hoodie_blue.png', category: 'descanso_noche', set: 3 },
  { id: 's3_cloud_sleep', label: 'Siesta en nube', hint: 'Durmiendo suave sobre una nube', src: 'assets/mascots/poses/s3_cloud_sleep.png', category: 'descanso_noche', set: 3 },
  { id: 's3_star_hug', label: 'Estrella cian', hint: 'Abrazando una estrella brillante', src: 'assets/mascots/poses/s3_star_hug.png', category: 'fantasia_especiales', set: 3 },
  { id: 's3_music', label: 'Audífonos neón', hint: 'Disfrutando música con ritmo', src: 'assets/mascots/poses/s3_music.png', category: 'musica_gaming', set: 3 },
  { id: 's3_vr_holo', label: 'VR Holográfico', hint: 'Casco VR y paneles flotantes', src: 'assets/mascots/poses/s3_vr_holo.png', category: 'musica_gaming', set: 3 },
  { id: 's3_peek', label: 'Asomado tierno', hint: 'Asomando cabecita y patitas', src: 'assets/mascots/poses/s3_peek.png', category: 'clasicas', set: 3 },
  { id: 's3_crown_happy', label: 'Corona feliz', hint: 'Rey contento con corazones', src: 'assets/mascots/poses/s3_crown_happy.png', category: 'fantasia_especiales', set: 3 },
  { id: 's3_box_uwu', label: 'En caja >w<', hint: 'Carita feliz saliendo de su caja', src: 'assets/mascots/poses/s3_box_uwu.png', category: 'clasicas', set: 3 },
  { id: 's3_astronaut', label: 'Espacial flotando', hint: 'Traje astronauta con planetas', src: 'assets/mascots/poses/s3_astronaut.png', category: 'fantasia_especiales', set: 3 },
  { id: 's3_heart', label: 'Corazón brillante', hint: 'Abrazando corazón luminoso', src: 'assets/mascots/poses/s3_heart.png', category: 'clasicas', set: 3 },
  { id: 's3_read_book', label: 'Leyendo libro', hint: 'Concentrado con lentes y libro', src: 'assets/mascots/poses/s3_read_book.png', category: 'productividad', set: 3 },
  { id: 's3_yawn_stretch', label: 'Bostezo matutino', hint: 'Estirándose con bostezo tierno', src: 'assets/mascots/poses/s3_yawn_stretch.png', category: 'descanso_noche', set: 3 },
  { id: 's3_butterfly', label: 'Con mariposa', hint: 'Contemplando mariposa azul', src: 'assets/mascots/poses/s3_butterfly.png', category: 'clasicas', set: 3 },
  { id: 's3_gamer_pro', label: 'Gamer competitivo', hint: 'Mando y audífonos en modo pro', src: 'assets/mascots/poses/s3_gamer_pro.png', category: 'musica_gaming', set: 3 },
  { id: 's3_raincoat', label: 'Impermeable lluvia', hint: 'Chubasquero amarillo bajo la lluvia', src: 'assets/mascots/poses/s3_raincoat.png', category: 'descanso_noche', set: 3 },
  { id: 's3_run_fast', label: 'Carrera turbo', hint: 'Corriendo veloz con estela', src: 'assets/mascots/poses/s3_run_fast.png', category: 'clasicas', set: 3 },
  { id: 's3_happy_hearts', label: 'Alegre con ♥', hint: 'Aplaudiendo feliz con corazones', src: 'assets/mascots/poses/s3_happy_hearts.png', category: 'clasicas', set: 3 },
  { id: 's3_night_moon', label: 'Noche lunar', hint: 'Escena nocturna mirando la luna', src: 'assets/mascots/poses/s3_night_moon.png', category: 'descanso_noche', set: 3 },

  // SET 4 (24 poses)
  { id: 's4_king_cyan', label: 'Rey cian', hint: 'Corona luminosa y corazón pecho', src: 'assets/mascots/poses/s4_king_cyan.png', category: 'fantasia_especiales', set: 4 },
  { id: 's4_music_side', label: 'Ritmo lateral', hint: 'Escuchando música de lado', src: 'assets/mascots/poses/s4_music_side.png', category: 'musica_gaming', set: 4 },
  { id: 's4_cup', label: 'En taza tibiecita', hint: 'Descansando en taza luminosa', src: 'assets/mascots/poses/s4_cup.png', category: 'descanso_noche', set: 4 },
  { id: 's4_hoodie_dark', label: 'Sudadera zen', hint: 'Capucha oscura muy relajado', src: 'assets/mascots/poses/s4_hoodie_dark.png', category: 'descanso_noche', set: 4 },
  { id: 's4_curious', label: 'Inclinado curioso', hint: 'Ladeando cabeza con signo ?', src: 'assets/mascots/poses/s4_curious.png', category: 'clasicas', set: 4 },
  { id: 's4_wink_patita', label: 'Patita >w<', hint: 'Saludando muy alegre con patita', src: 'assets/mascots/poses/s4_wink_patita.png', category: 'clasicas', set: 4 },
  { id: 's4_cloud_nap', label: 'Siesta nube Zzz', hint: 'Dormido en nube suave', src: 'assets/mascots/poses/s4_cloud_nap.png', category: 'descanso_noche', set: 4 },
  { id: 's4_belly_sleep', label: 'Dormido panza arriba', hint: 'Relajado con patitas arriba', src: 'assets/mascots/poses/s4_belly_sleep.png', category: 'descanso_noche', set: 4 },
  { id: 's4_pixel_glasses', label: 'Lentes pixelados', hint: 'Estilo Deal With It cibernético', src: 'assets/mascots/poses/s4_pixel_glasses.png', category: 'musica_gaming', set: 4 },
  { id: 's4_bright_star', label: 'Estrella dorada', hint: 'Sosteniendo estrella feliz', src: 'assets/mascots/poses/s4_bright_star.png', category: 'fantasia_especiales', set: 4 },
  { id: 's4_astronaut_planets', label: 'Órbita espacial', hint: 'Flotando entre planetas', src: 'assets/mascots/poses/s4_astronaut_planets.png', category: 'fantasia_especiales', set: 4 },
  { id: 's4_moon_crescent', label: 'Luna creciente', hint: 'Durmiendo abrazado a la luna', src: 'assets/mascots/poses/s4_moon_crescent.png', category: 'descanso_noche', set: 4 },
  { id: 's4_laptop_idea', label: 'Laptop e idea', hint: 'Programando con bombilla 💡', src: 'assets/mascots/poses/s4_laptop_idea.png', category: 'productividad', set: 4 },
  { id: 's4_angel_halo', label: 'Ángel con aureola', hint: 'Alitas blancas y aureola dorada', src: 'assets/mascots/poses/s4_angel_halo.png', category: 'fantasia_especiales', set: 4 },
  { id: 's4_box_surprise', label: 'Caja expectante', hint: 'Asomado atento en su caja', src: 'assets/mascots/poses/s4_box_surprise.png', category: 'clasicas', set: 4 },
  { id: 's4_vr_holo', label: 'Holograma táctil', hint: 'Operando interfaz VR futurista', src: 'assets/mascots/poses/s4_vr_holo.png', category: 'productividad', set: 4 },
  { id: 's4_pink_bow', label: 'Moño rosa', hint: 'Tierno con lazo violeta/rosa', src: 'assets/mascots/poses/s4_pink_bow.png', category: 'fantasia_especiales', set: 4 },
  { id: 's4_cute_eyes', label: 'Ojitos brillantes', hint: 'Mirada adorable con corazones', src: 'assets/mascots/poses/s4_cute_eyes.png', category: 'clasicas', set: 4 },
  { id: 's4_black_cap', label: 'Gorra negra', hint: 'Look urbano guiñando feliz', src: 'assets/mascots/poses/s4_black_cap.png', category: 'musica_gaming', set: 4 },
  { id: 's4_purple_hoodie', label: 'Sudadera morada', hint: 'Acurrucado en capucha neón', src: 'assets/mascots/poses/s4_purple_hoodie.png', category: 'descanso_noche', set: 4 },
  { id: 's4_big_heart', label: 'Gran corazón ♥', hint: 'Regalando corazón gigante', src: 'assets/mascots/poses/s4_big_heart.png', category: 'clasicas', set: 4 },
  { id: 's4_sunset_city', label: 'Atardecer ciudad', hint: 'Mirando la ciudad al atardecer', src: 'assets/mascots/poses/s4_sunset_city.png', category: 'descanso_noche', set: 4 },
  { id: 's4_peek_edge', label: 'Espiando esquina', hint: 'Asomándose detrás del borde', src: 'assets/mascots/poses/s4_peek_edge.png', category: 'clasicas', set: 4 },
  { id: 's4_dash_fast', label: 'Dash luminoso', hint: 'Corriendo a toda velocidad', src: 'assets/mascots/poses/s4_dash_fast.png', category: 'clasicas', set: 4 },

  // SET 5 (25 poses)
  { id: 's5_emperor', label: 'Rey con capa', hint: 'Corona dorada y capa real', src: 'assets/mascots/poses/s5_emperor.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_astronaut_wave', label: 'Astronauta saludo', hint: 'Saludando feliz en gravedad cero', src: 'assets/mascots/poses/s5_astronaut_wave.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_cup_heart', label: 'Taza con ♥', hint: 'Tomando cafecito en taza neón', src: 'assets/mascots/poses/s5_cup_heart.png', category: 'descanso_noche', set: 5 },
  { id: 's5_dj', label: 'DJ en vivo', hint: 'Cascos pro con notas musicales', src: 'assets/mascots/poses/s5_dj.png', category: 'musica_gaming', set: 5 },
  { id: 's5_cloud_kitten', label: 'Nube con gatito', hint: 'Durmiendo junto a mini gatito', src: 'assets/mascots/poses/s5_cloud_kitten.png', category: 'descanso_noche', set: 5 },
  { id: 's5_angel_star', label: 'Ángel estrella', hint: 'Con alas y estrella luminosa', src: 'assets/mascots/poses/s5_angel_star.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_cool_pixels', label: 'Cool píxel', hint: 'Lentes retro saludando', src: 'assets/mascots/poses/s5_cool_pixels.png', category: 'musica_gaming', set: 5 },
  { id: 's5_hoodie_think', label: 'Sudadera pensativa', hint: 'Capucha cómoda descansando', src: 'assets/mascots/poses/s5_hoodie_think.png', category: 'descanso_noche', set: 5 },
  { id: 's5_wink_z', label: 'Guiño con Z', hint: 'Tierno saludando >w<', src: 'assets/mascots/poses/s5_wink_z.png', category: 'clasicas', set: 5 },
  { id: 's5_box_hearts', label: 'Caja con ♥', hint: 'Feliz dentro de caja con corazones', src: 'assets/mascots/poses/s5_box_hearts.png', category: 'clasicas', set: 5 },
  { id: 's5_gamer_focus', label: 'Gamer concentrado', hint: 'Full concentración en partida', src: 'assets/mascots/poses/s5_gamer_focus.png', category: 'musica_gaming', set: 5 },
  { id: 's5_nap_kitten', label: 'Siesta en nube II', hint: 'Durmiendo tranquilo con mini cat', src: 'assets/mascots/poses/s5_nap_kitten.png', category: 'descanso_noche', set: 5 },
  { id: 's5_bow_heart', label: 'Lazo y corazón', hint: 'Lazo rosa abrazando corazón', src: 'assets/mascots/poses/s5_bow_heart.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_bat_devil', label: 'Alitas traviesas', hint: 'Disfrazado de murciélago >w<', src: 'assets/mascots/poses/s5_bat_devil.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_ninja_blue', label: 'Ninja sigiloso', hint: 'Bandana ninja con shuriken', src: 'assets/mascots/poses/s5_ninja_blue.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_wizard', label: 'Mago orbe', hint: 'Sombrero estelar y orbe mágico', src: 'assets/mascots/poses/s5_wizard.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_angel_float', label: 'Ángel guardián', hint: 'Volando con estrella dorada', src: 'assets/mascots/poses/s5_angel_float.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_mecha', label: 'Mecha Cyber', hint: 'Armadura robótica futurista', src: 'assets/mascots/poses/s5_mecha.png', category: 'productividad', set: 5 },
  { id: 's5_bubble', label: 'En burbuja', hint: 'Flotando dentro de burbuja', src: 'assets/mascots/poses/s5_bubble.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_penguin_hug', label: 'Con pingüino', hint: 'Abrazando a su amigo pingüino', src: 'assets/mascots/poses/s5_penguin_hug.png', category: 'fantasia_especiales', set: 5 },
  { id: 's5_peek_cute', label: 'Asomado tierno II', hint: 'Ojos dulces asomando en borde', src: 'assets/mascots/poses/s5_peek_cute.png', category: 'clasicas', set: 5 },
  { id: 's5_read_idea', label: 'Estudio brillante', hint: 'Lentes leyendo con gran idea 💡', src: 'assets/mascots/poses/s5_read_idea.png', category: 'productividad', set: 5 },
  { id: 's5_yarn', label: 'Ovillo de lana', hint: 'Jugando feliz con ovillo', src: 'assets/mascots/poses/s5_yarn.png', category: 'clasicas', set: 5 },
  { id: 's5_winter_beanie', label: 'Gorro invierno', hint: 'Con gorro tejido para el frío', src: 'assets/mascots/poses/s5_winter_beanie.png', category: 'descanso_noche', set: 5 },
  { id: 's5_night_moon', label: 'Ciudad bajo luna', hint: 'Mirando la luna sobre la ciudad', src: 'assets/mascots/poses/s5_night_moon.png', category: 'descanso_noche', set: 5 },

  // SET 6 (30 poses)
  { id: 's6_king_cushion', label: 'Rey en cojín', hint: 'Relajado con corona sobre cojín', src: 'assets/mascots/poses/s6_king_cushion.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_music', label: 'Música vibrante', hint: 'Audífonos cian con notas', src: 'assets/mascots/poses/s6_music.png', category: 'musica_gaming', set: 6 },
  { id: 's6_box', label: 'En caja feliz', hint: 'Saludando desde cajita cartón', src: 'assets/mascots/poses/s6_box.png', category: 'clasicas', set: 6 },
  { id: 's6_dino_pajama', label: 'Pijama Dino', hint: 'Con pijama adorable de dinosaurio', src: 'assets/mascots/poses/s6_dino_pajama.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_cloud_sleep', label: 'Nube esponjosa', hint: 'Dormido profundo con Zzz', src: 'assets/mascots/poses/s6_cloud_sleep.png', category: 'descanso_noche', set: 6 },
  { id: 's6_cool_gold', label: 'Cool cadena oro', hint: 'Gafas pixeladas con estilo VIP', src: 'assets/mascots/poses/s6_cool_gold.png', category: 'musica_gaming', set: 6 },
  { id: 's6_angel_star', label: 'Ángel estelar', hint: 'Aureola y estrellita cálida', src: 'assets/mascots/poses/s6_angel_star.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_ninja_katana', label: 'Ninja katana', hint: 'Modo ninja cyber con espada', src: 'assets/mascots/poses/s6_ninja_katana.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_astronaut_rocket', label: 'Cohete espacial', hint: 'Despegando junto a su cohete', src: 'assets/mascots/poses/s6_astronaut_rocket.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_witch_broom', label: 'Mago en escoba', hint: 'Volando en escoba mágica', src: 'assets/mascots/poses/s6_witch_broom.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_penguin_hug', label: 'Abrazo pingüino', hint: 'Abrazando pingüino con corazones', src: 'assets/mascots/poses/s6_penguin_hug.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_mermaid', label: 'Sirena neón', hint: 'Colita de sirena con burbujas', src: 'assets/mascots/poses/s6_mermaid.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_magic_book', label: 'Libro mágico', hint: 'Estudiando libro con alas neón', src: 'assets/mascots/poses/s6_magic_book.png', category: 'productividad', set: 6 },
  { id: 's6_bubble_tea', label: 'Bubble tea', hint: 'Disfrutando boba con capucha', src: 'assets/mascots/poses/s6_bubble_tea.png', category: 'clasicas', set: 6 },
  { id: 's6_vr_holo', label: 'VR interactivo', hint: 'Controlando ventanas holográficas', src: 'assets/mascots/poses/s6_vr_holo.png', category: 'productividad', set: 6 },
  { id: 's6_bow_heart', label: 'Moño y corazón', hint: 'Lazo violeta abrazando corazón', src: 'assets/mascots/poses/s6_bow_heart.png', category: 'clasicas', set: 6 },
  { id: 's6_blanket_kitten', label: 'Cobija con gatito', hint: 'Acurrucado tibio con mini gatito', src: 'assets/mascots/poses/s6_blanket_kitten.png', category: 'descanso_noche', set: 6 },
  { id: 's6_dj_sit', label: 'Sentado con cascos', hint: 'Escuchando música sentado', src: 'assets/mascots/poses/s6_dj_sit.png', category: 'musica_gaming', set: 6 },
  { id: 's6_christmas', label: 'Navideño feliz', hint: 'Gorrito navideño y regalo', src: 'assets/mascots/poses/s6_christmas.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_rain_boba', label: 'Lluvia y boba', hint: 'Impermeable amarillo bajo gotas', src: 'assets/mascots/poses/s6_rain_boba.png', category: 'descanso_noche', set: 6 },
  { id: 's6_bat_heart', label: 'Murciélago ♥', hint: 'Alitas de murciélago con corazón', src: 'assets/mascots/poses/s6_bat_heart.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_jar_lights', label: 'En frasco de luz', hint: 'Dentro de frasco con luciérnagas', src: 'assets/mascots/poses/s6_jar_lights.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_superhero', label: 'Superhéroe', hint: 'Con capa heroica listo para ayudar', src: 'assets/mascots/poses/s6_superhero.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_flower_crown', label: 'Corona de flores', hint: 'Entre flores y mariposas', src: 'assets/mascots/poses/s6_flower_crown.png', category: 'fantasia_especiales', set: 6 },
  { id: 's6_soccer', label: 'Futbolista', hint: 'Con camiseta y balón de fútbol', src: 'assets/mascots/poses/s6_soccer.png', category: 'musica_gaming', set: 6 },
  { id: 's6_lying_happy', label: 'Patitas al aire', hint: 'Acostado feliz descansando', src: 'assets/mascots/poses/s6_lying_happy.png', category: 'descanso_noche', set: 6 },
  { id: 's6_tablet', label: 'Con tablet', hint: 'Sosteniendo tablet cibernética', src: 'assets/mascots/poses/s6_tablet.png', category: 'productividad', set: 6 },
  { id: 's6_winter_scarf', label: 'Bufanda de frío', hint: 'Muy abrigado con gorro y bufanda', src: 'assets/mascots/poses/s6_winter_scarf.png', category: 'descanso_noche', set: 6 },
  { id: 's6_glasses_backpack', label: 'Modo estudio', hint: 'Lentes redondos y mochila', src: 'assets/mascots/poses/s6_glasses_backpack.png', category: 'productividad', set: 6 },
  { id: 's6_moon_sleep', label: 'Dormido en luna', hint: 'Escena nocturna sobre media luna', src: 'assets/mascots/poses/s6_moon_sleep.png', category: 'descanso_noche', set: 6 },
];

