import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckSquare,
  Pencil,
  Plus,
  Square,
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
    <div className="flex items-stretch gap-3 h-full px-1 py-0.5">
      {/* Left: Progress Ring + Actions */}
      <div className="w-[132px] shrink-0 flex flex-col items-center justify-between border-r border-white/8 pr-2.5 gap-1.5">
        <div className="flex flex-col items-center gap-1 w-full">
          <RingProgress
            value={pct}
            size={62}
            strokeWidth={5.5}
            color="#22C55E"
            label={`${doneCount}/${tasks.length}`}
            sublabel="Hoy"
          />
          {googleConnected ? (
            <div className="text-[10px] text-zinc-400 truncate w-full text-center">
              <Calendar className="w-2.5 h-2.5 inline mr-1 text-[#38BDF8]" />
              {todayCalendar.todayEvents.length} evento(s)
            </div>
          ) : (
            onConnectGoogle && (
              <button
                type="button"
                onClick={onConnectGoogle}
                className="text-[10px] text-[#38BDF8] hover:underline cursor-pointer"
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
            className="inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-[#22C55E] hover:bg-[#1ea850] text-black transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingMode((v) => !v);
              setAdding(false);
            }}
            className={`inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
              editingMode
                ? 'bg-white text-black font-semibold'
                : 'bg-white/8 hover:bg-white/14 text-zinc-200'
            }`}
          >
            <Pencil className="w-2.5 h-2.5" />
            {editingMode ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      {/* Right: Pending & Completed Tasks List */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-zinc-300">
            Tasks ({doneCount}/{tasks.length})
          </span>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onClearDone}
              className="text-[10px] text-zinc-400 hover:text-white cursor-pointer"
            >
              Clear done
            </button>
          )}
        </div>

        {adding && (
          <form onSubmit={handleCreate} className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: Estudiar cálculo @18:30"
              className="flex-1 bg-[#181822] border border-[#22C55E]/60 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-[#22C55E] text-black text-xs font-semibold cursor-pointer"
            >
              Guardar
            </button>
          </form>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-[#111118] border border-white/8 p-1.5">
          {tasks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <p className="text-xs text-zinc-400">
                No hay tareas pendientes. Pulsa{' '}
                <span className="text-white font-medium">Add</span> y usa{' '}
                <span className="font-mono text-zinc-300">@18:30</span> para
                recordatorios.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-white/[0.04]"
                >
                  {editingId === task.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(task.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 bg-[#1b1c26] border border-white/20 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitEdit(task.id)}
                        className="p-1 rounded bg-[#22C55E] text-black cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1 rounded bg-white/10 text-zinc-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {task.d ? (
                          <CheckSquare className="w-4 h-4 text-[#22C55E] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-500 shrink-0" />
                        )}
                        <span
                          className={`text-xs truncate ${
                            task.d
                              ? 'line-through text-zinc-500'
                              : 'text-zinc-100'
                          }`}
                        >
                          {task.t}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {task.due && (
                          <span className="text-[11px] font-mono-tabular text-zinc-400">
                            {task.due.slice(11, 16)}
                          </span>
                        )}
                        {googleConnected && (
                          <button
                            type="button"
                            onClick={() => onSyncTaskToCalendar(task)}
                            title="Añadir a Google Calendar"
                            className="p-1 rounded text-zinc-400 hover:text-[#38BDF8] cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditItem(task)}
                          title="Editar"
                          className={`p-1 rounded cursor-pointer ${
                            editingMode
                              ? 'text-zinc-200 hover:text-white'
                              : 'text-zinc-500 hover:text-zinc-200'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label="Eliminar tarea"
                          className="p-1 rounded text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
