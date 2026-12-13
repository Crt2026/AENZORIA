import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { TaskItem } from '../../types/aenzoria';
import { CalendarEventItem } from '../../services/googleWorkspace';
import { formatLocalYmd, getEventLocalYmd } from '../../utils/clock';
import { RingProgress } from '../RingProgress';

interface TasksPageProps {
  todayYmd?: string;
  tasks: TaskItem[];
  googleConnected: boolean;
  calendarEvents?: CalendarEventItem[];
  onConnectGoogle?: () => void;
  onAddTask: (raw: string) => void;
  onUpdateTask: (id: string, nextTitle: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearDone: () => void;
  onSyncTaskToCalendar: (task: TaskItem) => void;
}

export const TasksPage: React.FC<TasksPageProps> = ({
  todayYmd,
  tasks,
  googleConnected,
  calendarEvents = [],
  onConnectGoogle,
  onAddTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onClearDone,
  onSyncTaskToCalendar,
}) => {
  const [adding, setAdding] = useState(false);
  const [editingMode, setEditingMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [input, setInput] = useState('');

  const doneCount = tasks.filter((t) => t.d).length;
  const pct = tasks.length > 0 ? doneCount / tasks.length : 0;
  const activeTodayYmd = todayYmd || formatLocalYmd();

  const todayCalendar = useMemo(() => {
    const [yStr, mStr, dStr] = activeTodayYmd.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const month = (Number(mStr) || 1) - 1;
    const todayDate = Number(dStr) || new Date().getDate();
    const nowLocal = new Date(year, month, todayDate);
    const firstDay = new Date(year, month, 1).getDay();
    const offset = firstDay === 0 ? 6 : firstDay - 1; // Monday first
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const eventDays = new Set<number>();
    calendarEvents.forEach((ev) => {
      const localYmd = getEventLocalYmd(ev.start);
      if (!localYmd) return;
      const [ey, em, ed] = localYmd.split('-').map(Number);
      if (ey === year && (em || 1) - 1 === month && ed) {
        eventDays.add(ed);
      }
    });
    const todayEvents = calendarEvents.filter(
      (ev) => getEventLocalYmd(ev.start) === activeTodayYmd
    );
    return {
      monthLabel: nowLocal.toLocaleDateString('es-CL', { month: 'short' }),
      offset,
      daysInMonth,
      todayDate,
      eventDays,
      todayEvents,
    };
  }, [activeTodayYmd, calendarEvents]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onAddTask(input);
    setInput('');
    setAdding(false);
  };

  const startEditItem = (task: TaskItem) => {
    setEditingId(task.id);
    setEditText(task.t);
  };

  const commitEdit = (id: string) => {
    const clean = editText.trim();
    if (clean) onUpdateTask(id, clean);
    setEditingId(null);
    setEditText('');
  };

  return (
    <div className="flex items-stretch gap-2 h-full px-1 py-0.5">
      {/* Left: iOS 27 Liquid Glass Reminders Progress Card */}
      <div
        className="ios27-glass-card w-[112px] shrink-0 rounded-[16px] px-2 py-2 flex flex-col items-center justify-between gap-1"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 18%, rgba(48, 209, 88, 0.2), transparent 65%)',
        }}
      >
        <div className="flex flex-col items-center gap-0.5 w-full">
          <RingProgress
            value={pct}
            size={50}
            strokeWidth={4.5}
            color="#30D158"
            label={`${doneCount}/${tasks.length}`}
            sublabel="Hoy"
          />
          {googleConnected ? (
            <div className="text-[9px] text-white/55 truncate w-full text-center">
              <Calendar className="w-2.5 h-2.5 inline mr-0.5 text-[#0A84FF]" />
              {todayCalendar.todayEvents.length} evento(s)
            </div>
          ) : (
            onConnectGoogle && (
              <button
                type="button"
                onClick={onConnectGoogle}
                className="text-[9px] font-medium text-[#64D2FF] hover:underline cursor-pointer"
              >
                Conectar Calendar
              </button>
            )
          )}
        </div>

        <div className="w-full grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => {
              setAdding((v) => !v);
              setEditingMode(false);
            }}
            className="ios27-specular-btn min-h-[25px] inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#30D158] hover:bg-[#3ee067] text-black transition-colors cursor-pointer"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)',
            }}
          >
            <Plus className="w-2.5 h-2.5" />
            Nueva
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingMode((v) => !v);
              setAdding(false);
            }}
            className={`min-h-[25px] inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-medium transition-colors cursor-pointer ${
              editingMode
                ? 'bg-white text-black font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                : 'ios27-glass-control text-white'
            }`}
          >
            <Pencil className="w-2.5 h-2.5" />
            {editingMode ? 'Listo' : 'Editar'}
          </button>
        </div>
      </div>

      {/* Right: iOS 27 Liquid Glass Reminders List */}
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[10.5px] font-semibold text-white/80">
            Recordatorios ({doneCount}/{tasks.length})
          </span>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onClearDone}
              className="min-h-[22px] px-2 rounded-full text-[10px] font-medium text-[#64D2FF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              Limpiar listas
            </button>
          )}
        </div>

        {adding && (
          <form onSubmit={handleCreate} className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget;
                window.setTimeout(() => {
                  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 90);
              }}
              placeholder="Ej: Estudiar cálculo @18:30"
              className="ios27-glass-input flex-1 min-h-[28px] rounded-full px-3 py-0.5 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-[#30D158]/70"
            />
            <button
              type="submit"
              className="ios27-specular-btn min-h-[28px] px-3 py-0.5 rounded-full bg-[#30D158] text-black text-[11px] font-semibold cursor-pointer"
            >
              Guardar
            </button>
          </form>
        )}

        <div className="ios27-glass-card ios-scroll-area flex-1 min-h-0 overflow-y-auto rounded-[16px] p-1">
          {tasks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-3">
              <p className="text-[11px] text-white/55">
                Sin recordatorios pendientes. Pulsa{' '}
                <span className="text-white font-semibold">Nueva</span> y usa{' '}
                <span className="font-mono text-white/80">@18:30</span> para hora.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 hover:bg-white/[0.06] rounded-xl transition-colors"
                >
                  {editingId === task.id ? (
                    <div className="flex items-center gap-1 flex-1">
                      <input
                        type="text"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onFocus={(e) => {
                          const el = e.currentTarget;
                          window.setTimeout(() => {
                            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                          }, 90);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(task.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="ios27-glass-input flex-1 min-h-[26px] rounded-full px-2.5 py-0.5 text-[11px] text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitEdit(task.id)}
                        className="w-6 h-6 rounded-full flex items-center justify-center bg-[#30D158] text-black cursor-pointer shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="w-6 h-6 rounded-full flex items-center justify-center bg-white/12 text-white/75 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="min-h-[26px] flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer px-0.5 rounded-md"
                      >
                        <span
                          className={`w-[15px] h-[15px] rounded-full flex items-center justify-center shrink-0 transition-all border ${
                            task.d
                              ? 'bg-[#30D158] border-[#30D158] text-black shadow-[0_0_8px_rgba(48,209,88,0.45)]'
                              : 'border-white/35 bg-white/[0.04]'
                          }`}
                        >
                          {task.d && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                        </span>
                        <span
                          className={`text-[11px] truncate ${
                            task.d
                              ? 'line-through text-white/40'
                              : 'text-white'
                          }`}
                        >
                          {task.t}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {task.due && (
                          <span className="text-[10px] font-mono-tabular text-white/45 pr-0.5">
                            {task.due.slice(11, 16)}
                          </span>
                        )}
                        {googleConnected && (
                          <button
                            type="button"
                            onClick={() => onSyncTaskToCalendar(task)}
                            title="Añadir a Google Calendar"
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white/50 hover:text-[#64D2FF] hover:bg-white/10 cursor-pointer"
                          >
                            <CalendarPlus className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditItem(task)}
                          title="Editar"
                          className={`w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer ${
                            editingMode
                              ? 'text-white'
                              : 'text-white/45 hover:text-white'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label="Eliminar tarea"
                          className="w-6 h-6 rounded-full flex items-center justify-center text-white/45 hover:text-[#FF3B30] hover:bg-[#FF3B30]/12 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
