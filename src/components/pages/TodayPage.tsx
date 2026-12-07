import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Mail,
  Plus,
  Square,
} from 'lucide-react';
import { NotificationItem, TaskItem } from '../../types/aenzoria';
import { CalendarEventItem, GmailSummary } from '../../services/googleWorkspace';
import {
  formatLocalYmd,
  getEventLocalTime,
  getEventLocalYmd,
} from '../../utils/clock';

interface TodayPageProps {
  now?: Date;
  notifications: NotificationItem[];
  messagePreview: boolean;
  tasks: TaskItem[];
  weekStart: 'Sunday' | 'Monday';
  googleConnected: boolean;
  calendarEvents: CalendarEventItem[];
  gmailMessages: GmailSummary[];
  onClearNotifications: () => void;
  onCreateCalendarEvent: (summary: string, startIso: string) => void;
  onConnectGoogle: () => void;
  onToggleTask?: (id: string) => void;
  onAddDatedTask?: (rawTitle: string, dateYmd: string) => void;
}

function toYmd(year: number, monthZero: number, day: number): string {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const TodayPage: React.FC<TodayPageProps> = ({
  now: externalNow,
  notifications,
  messagePreview,
  tasks,
  weekStart,
  googleConnected,
  calendarEvents,
  gmailMessages,
  onClearNotifications,
  onCreateCalendarEvent,
  onConnectGoogle,
  onToggleTask,
  onAddDatedTask,
}) => {
  const now = externalNow ?? new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();
  const todayKeyStr = formatLocalYmd(now);
  const prevTodayKeyRef = useRef(todayKeyStr);

  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM);
  const [selectedDate, setSelectedDate] = useState(todayKeyStr);

  useEffect(() => {
    if (prevTodayKeyRef.current !== todayKeyStr) {
      const oldToday = prevTodayKeyRef.current;
      prevTodayKeyRef.current = todayKeyStr;
      setSelectedDate((prev) => (prev === oldToday ? todayKeyStr : prev));
      setViewYear(todayY);
      setViewMonth(todayM);
    }
  }, [todayKeyStr, todayM, todayY]);

  const [leftTab, setLeftTab] = useState<'agenda' | 'alerts'>(() =>
    notifications.length > 0 || gmailMessages.length > 0 ? 'alerts' : 'agenda'
  );
  const [showEventForm, setShowEventForm] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');

  const monthTitle = useMemo(() => {
    const label = new Date(viewYear, viewMonth, 1).toLocaleDateString('es-CL', {
      month: 'long',
      year: 'numeric',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewYear, viewMonth]);

  const weekdays =
    weekStart === 'Sunday'
      ? ['D', 'L', 'M', 'X', 'J', 'V', 'S']
      : ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const offset = weekStart === 'Sunday' ? firstDay : (firstDay + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth, weekStart]);

  const eventDaysInView = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    calendarEvents.forEach((ev) => {
      const ymd = getEventLocalYmd(ev.start);
      if (!ymd) return;
      const arr = map.get(ymd) || [];
      arr.push(ev);
      map.set(ymd, arr);
    });
    return map;
  }, [calendarEvents]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    tasks.forEach((t) => {
      const ymd = t.due ? t.due.slice(0, 10) : todayKeyStr;
      const arr = map.get(ymd) || [];
      arr.push(t);
      map.set(ymd, arr);
    });
    return map;
  }, [tasks, todayKeyStr]);

  const selectedEvents = eventDaysInView.get(selectedDate) || [];
  const selectedTasks = tasksByDate.get(selectedDate) || [];

  const selectedLabel = useMemo(() => {
    if (selectedDate === todayKeyStr) {
      const d = new Date(todayY, todayM, todayD);
      return `Hoy · ${d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}`;
    }
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const s = dt.toLocaleDateString('es-CL', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }, [selectedDate, todayD, todayKeyStr, todayM, todayY]);

  const isViewingCurrentMonth = viewYear === todayY && viewMonth === todayM;
  const alertCount = notifications.length + gmailMessages.length;

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    setViewYear(todayY);
    setViewMonth(todayM);
    setSelectedDate(todayKeyStr);
  };

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEventTitle.trim();
    if (!clean) return;

    const [y, m, d] = selectedDate.split('-').map(Number);
    const timeMatch = clean.match(/@(\d{1,2}):(\d{2})/);
    const hh = timeMatch ? Math.min(23, Number(timeMatch[1])) : 9;
    const mm = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

    if (googleConnected) {
      const start = new Date(y, (m || 1) - 1, d || 1, hh, mm, 0);
      onCreateCalendarEvent(clean.replace(/\s*@\d{1,2}:\d{2}/, '').trim(), start.toISOString());
    } else if (onAddDatedTask) {
      onAddDatedTask(clean, selectedDate);
    }

    setNewEventTitle('');
    setShowEventForm(false);
    setLeftTab('agenda');
  };

  return (
    <div className="grid grid-cols-2 gap-2.5 h-full px-1 py-0.5">
      {/* Left Column: Selected-Day Agenda / Notifications */}
      <div className="flex flex-col min-h-0 rounded-xl bg-[#11121b] border border-white/10 p-2">
        <div className="flex items-center justify-between gap-1 mb-1 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.05] border border-white/8">
            <button
              type="button"
              onClick={() => setLeftTab('agenda')}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                leftTab === 'agenda'
                  ? 'bg-white/14 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Agenda
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('alerts')}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                leftTab === 'alerts'
                  ? 'bg-white/14 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Bell className="w-2.5 h-2.5 text-[#38bdf8]" />
              <span>Avisos</span>
              {alertCount > 0 && (
                <span className="font-mono-tabular text-[9px] text-[#38bdf8]">
                  {alertCount}
                </span>
              )}
            </button>
          </div>

          {leftTab === 'agenda' ? (
            <button
              type="button"
              onClick={() => setShowEventForm((v) => !v)}
              title={
                googleConnected
                  ? 'Nuevo evento en Google Calendar'
                  : 'Nuevo recordatorio para este día'
              }
              className={`p-1 rounded-md transition-colors cursor-pointer ${
                showEventForm
                  ? 'bg-[#2f9bff] text-white'
                  : 'text-[#38bdf8] hover:bg-white/8 hover:text-white'
              }`}
            >
              <CalendarPlus className="w-3 h-3" />
            </button>
          ) : (
            notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearNotifications}
                className="inline-flex items-center gap-0.5 text-[9.5px] text-zinc-400 hover:text-white cursor-pointer"
              >
                <CheckCheck className="w-2.5 h-2.5" />
                Limpiar
              </button>
            )
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
          {leftTab === 'agenda' ? (
            <>
              <div className="flex items-center justify-between text-[9.5px] text-zinc-400 px-0.5">
                <span className="inline-flex items-center gap-1 font-medium text-zinc-200 truncate">
                  <Calendar className="w-2.5 h-2.5 text-[#2f9bff] shrink-0" />
                  {selectedLabel}
                </span>
                <span className="font-mono-tabular text-zinc-500 shrink-0">
                  {selectedEvents.length + selectedTasks.filter((t) => !t.d).length}
                </span>
              </div>

              {showEventForm && (
                <form onSubmit={handleEventSubmit} className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    placeholder="Reunión @15:30"
                    className="flex-1 min-w-0 bg-[#1a1b26] border border-[#2f9bff]/50 rounded-md px-1.5 py-0.5 text-[10px] text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Guardar evento"
                    className="p-1 rounded-md bg-[#2f9bff] text-white hover:bg-[#1e88ec] cursor-pointer shrink-0"
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                </form>
              )}

              {selectedEvents.length === 0 && selectedTasks.length === 0 && !showEventForm ? (
                <div className="py-2.5 flex flex-col items-center justify-center text-center gap-1">
                  <p className="text-[10px] text-zinc-400">
                    {selectedDate === todayKeyStr ? 'No tasks left today' : 'Sin eventos este día'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowEventForm(true)}
                      className="px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/14 text-[9.5px] text-zinc-200 cursor-pointer"
                    >
                      + Agregar
                    </button>
                    {!googleConnected && (
                      <button
                        type="button"
                        onClick={onConnectGoogle}
                        className="px-2 py-0.5 rounded-md bg-[#2f9bff]/15 hover:bg-[#2f9bff]/25 text-[9.5px] text-[#38bdf8] cursor-pointer"
                      >
                        Google Calendar
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {selectedEvents.map((ev) => {
                    const timeStr = getEventLocalTime(ev.start);
                    return (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-1.5 rounded-lg bg-[#2f9bff]/10 border border-[#2f9bff]/20 px-1.5 py-1"
                      >
                        <span className="text-[10px] text-white font-medium truncate">
                          {ev.summary}
                        </span>
                        <span className="text-[9px] font-mono-tabular text-[#38bdf8] shrink-0">
                          {timeStr}
                        </span>
                      </div>
                    );
                  })}

                  {selectedTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTask?.(t.id)}
                      className="w-full flex items-center justify-between gap-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/6 px-1.5 py-1 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        {t.d ? (
                          <Check className="w-2.5 h-2.5 text-[#22c55e] shrink-0" />
                        ) : (
                          <Square className="w-2.5 h-2.5 text-zinc-500 shrink-0" />
                        )}
                        <span
                          className={`text-[10px] truncate ${
                            t.d ? 'line-through text-zinc-500' : 'text-zinc-200'
                          }`}
                        >
                          {t.t}
                        </span>
                      </span>
                      {t.due && (
                        <span className="text-[9px] font-mono-tabular text-zinc-500 shrink-0">
                          {t.due.slice(11, 16)}
                        </span>
                      )}
                    </button>
                  ))}
                </>
              )}
            </>
          ) : alertCount === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-2 py-3">
              <p className="text-[10.5px] font-medium text-zinc-300">
                Todo al día
              </p>
              {!googleConnected && (
                <button
                  type="button"
                  onClick={onConnectGoogle}
                  className="mt-1.5 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/14 text-[9.5px] text-zinc-200 cursor-pointer"
                >
                  Conectar Google
                </button>
              )}
            </div>
          ) : (
            <>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-lg bg-white/[0.04] border border-white/6 p-1.5"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-white truncate">
                      {n.title}
                    </span>
                    <span className="text-zinc-500 font-mono-tabular shrink-0 ml-1">
                      {n.time}
                    </span>
                  </div>
                  {messagePreview && n.body && (
                    <p className="text-[9.5px] text-zinc-400 mt-0.5 line-clamp-1">
                      {n.body}
                    </p>
                  )}
                </div>
              ))}

              {gmailMessages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg bg-white/[0.04] border border-white/6 p-1.5"
                >
                  <div className="flex items-center gap-1 text-[10px] font-medium text-white truncate">
                    <Mail className="w-2.5 h-2.5 text-[#ea4335] shrink-0" />
                    <span className="truncate">{m.subject}</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Right Column: Interactive Monthly Calendar */}
      <div className="flex flex-col min-h-0 rounded-xl bg-[#11121b] border border-white/10 p-2 justify-between">
        <div className="flex items-center justify-between gap-1 mb-0.5 shrink-0">
          <span className="text-[11px] font-display font-bold text-white truncate">
            {monthTitle}
          </span>
          <div className="flex items-center gap-0.5 shrink-0">
            {(!isViewingCurrentMonth || selectedDate !== todayKeyStr) && (
              <button
                type="button"
                onClick={jumpToToday}
                className="px-1 py-0.5 rounded text-[9px] font-medium text-[#38bdf8] hover:bg-white/10 cursor-pointer"
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mes anterior"
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mes siguiente"
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center shrink-0">
          {weekdays.map((d, i) => (
            <span
              key={`${d}-${i}`}
              className="text-[8px] font-semibold text-zinc-500"
            >
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center flex-1 items-center content-center">
          {calendarCells.map((day, idx) => {
            if (!day) return <span key={`empty-${idx}`} />;
            const key = toYmd(viewYear, viewMonth, day);
            const isToday = key === todayKeyStr;
            const isSelected = key === selectedDate;
            const hasEvents = eventDaysInView.has(key);
            const hasPendingTasks = (tasksByDate.get(key) || []).some((t) => !t.d);

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSelectedDate(key);
                  setLeftTab('agenda');
                }}
                className={`relative h-[15px] flex items-center justify-center rounded text-[9px] font-mono-tabular transition-colors cursor-pointer ${
                  isToday
                    ? 'bg-[#2f9bff] text-white font-bold'
                    : isSelected
                    ? 'bg-white/18 text-white font-semibold ring-1 ring-white/40'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {day}
                {(hasEvents || hasPendingTasks) && !isToday && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-[1px] w-1 h-1 rounded-full ${
                      hasEvents ? 'bg-[#38bdf8]' : 'bg-[#22c55e]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
