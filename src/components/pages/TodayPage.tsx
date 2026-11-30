import React, { useMemo, useState } from 'react';
import { Bell, CalendarPlus, CheckCheck, Mail } from 'lucide-react';
import { NotificationItem, TaskItem } from '../../types/aenzoria';
import { CalendarEventItem, GmailSummary } from '../../services/googleWorkspace';

interface TodayPageProps {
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
}

export const TodayPage: React.FC<TodayPageProps> = ({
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
}) => {
  const [newEventTitle, setNewEventTitle] = useState('');
  const [showEventForm, setShowEventForm] = useState(false);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();

  const monthTitle = now.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const weekdays =
    weekStart === 'Sunday'
      ? ['S', 'M', 'T', 'W', 'T', 'F', 'S']
      : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const offset =
      weekStart === 'Sunday' ? firstDay : (firstDay + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [year, month, weekStart]);

  const pendingTasks = tasks.filter((t) => !t.d);

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;
    const start = new Date(year, month, todayDate, now.getHours() + 1, 0, 0);
    onCreateCalendarEvent(newEventTitle.trim(), start.toISOString());
    setNewEventTitle('');
    setShowEventForm(false);
  };

  return (
    <div className="grid grid-cols-2 gap-2.5 h-full px-1 py-0.5">
      {/* Left Column: Notifications & Gmail */}
      <div className="flex flex-col min-h-0 rounded-xl bg-[#141520] border border-white/12 p-2">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-zinc-200">
            <Bell className="w-3 h-3 text-[#0ea5e9]" />
            Notifications
          </div>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={onClearNotifications}
              className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-white cursor-pointer"
            >
              <CheckCheck className="w-2.5 h-2.5" />
              Clear
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
          {notifications.length === 0 && gmailMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-2">
              <p className="text-[11px] font-semibold text-zinc-300">
                All caught up
              </p>
              {!googleConnected && (
                <button
                  type="button"
                  onClick={onConnectGoogle}
                  className="mt-1.5 px-2 py-1 rounded-md bg-white/8 hover:bg-white/14 text-[10px] text-zinc-200 cursor-pointer"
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
                    <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">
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
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-white truncate">
                    <Mail className="w-2.5 h-2.5 text-[#ea4335] shrink-0" />
                    <span className="truncate">{m.subject}</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Right Column: Live Monthly Calendar */}
      <div className="flex flex-col min-h-0 rounded-xl bg-[#141520] border border-white/12 p-2 justify-between gap-1">
        <div className="min-h-0 overflow-y-auto">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-display font-bold text-white truncate">
              {monthTitle}
            </span>
            {googleConnected && (
              <button
                type="button"
                onClick={() => setShowEventForm((v) => !v)}
                title="Nuevo evento"
                className="inline-flex items-center gap-0.5 text-[10px] text-[#2f9bff] hover:text-white cursor-pointer shrink-0"
              >
                <CalendarPlus className="w-3 h-3" />
              </button>
            )}
          </div>

          {showEventForm ? (
            <form onSubmit={handleEventSubmit} className="flex items-center gap-1 mb-1">
              <input
                type="text"
                autoFocus
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
                placeholder="Evento..."
                className="flex-1 min-w-0 bg-[#1b1c26] border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded bg-[#2f9bff] text-white text-[10px] font-semibold cursor-pointer"
              >
                +
              </button>
            </form>
          ) : null}

          <div className="grid grid-cols-7 gap-0.5 text-center mb-0.5">
            {weekdays.map((d, i) => (
              <span
                key={`${d}-${i}`}
                className="text-[8px] font-semibold text-zinc-500"
              >
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center">
            {calendarCells.map((day, idx) => {
              if (!day) return <span key={`empty-${idx}`} />;
              const isToday = day === todayDate;
              return (
                <span
                  key={day}
                  className={`h-3.5 flex items-center justify-center rounded text-[9px] font-mono-tabular ${
                    isToday
                      ? 'bg-[#2f9bff] text-white font-bold'
                      : 'text-zinc-300'
                  }`}
                >
                  {day}
                </span>
              );
            })}
          </div>
        </div>

        {(pendingTasks.length > 0 || calendarEvents.length > 0) && (
          <div className="border-t border-white/8 pt-1 text-[10px] text-zinc-400 truncate">
            {calendarEvents[0]?.summary || pendingTasks[0]?.t}
          </div>
        )}
      </div>
    </div>
  );
};
