"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { InkRevealCard } from "@/app/components/dashboard/ink-reveal-card";
import {
  AuthApiError,
  createPlannerCalendarEvent,
  createPlannerTask,
  deletePlannerTask,
  getPlannerCalendarEvents,
  getPlannerTasks,
  updatePlannerTask,
  type PlannerCalendarEvent as ApiPlannerCalendarEvent,
  type PlannerTask as ApiPlannerTask,
} from "@/services/auth-service";

type PlannerEvent = {
  id: string;
  title: string;
  date: string;
  type: string;
  time: string | null;
  note: string;
};

type PlannerTask = {
  id: string;
  title: string;
  completed: boolean;
};

type TaskFilter = "all" | "active" | "completed";

type ToastEntry = {
  id: number;
  type: "success" | "error";
  message: string;
};

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const inputClass =
  "min-h-9 min-w-0 border border-[#d5d0c5] bg-[#fffefa] px-3 text-xs text-[#292722] outline-none placeholder:text-[#918a7c] focus:border-[#ee5d58] focus:ring-2 focus:ring-[#ee5d58]/20";
const smallButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-1 border border-[#d5d0c5] px-3 text-[10px] font-bold text-[#292722] transition hover:border-[#292722] hover:bg-[#f3f0e7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] motion-reduce:transition-none";

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(key: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en", options).format(fromDateKey(key));
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return time;
  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(2000, 0, 1, hours, minutes));
}

function getApiErrorMessage(error: unknown) {
  return error instanceof AuthApiError
    ? error.message
    : "Unable to complete this request. Please try again.";
}

function toPlannerTask(task: ApiPlannerTask): PlannerTask {
  return {
    id: task.id,
    title: task.title,
    completed: task.is_completed,
  };
}

function toPlannerEvent(event: ApiPlannerCalendarEvent): PlannerEvent {
  return {
    id: event.id,
    title: event.name,
    date: event.date,
    type: event.type,
    time: event.time,
    note: event.note,
  };
}

export function CalendarTaskManager() {
  const [today] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [calendarData, setCalendarData] = useState<{
    monthKey: string;
    events: PlannerEvent[];
    error: string;
  } | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventType, setEventType] = useState<PlannerEvent["type"]>("event");
  const [eventTime, setEventTime] = useState("");
  const [eventNote, setEventNote] = useState("");
  const [eventSubmitting, setEventSubmitting] = useState(false);
  const [eventError, setEventError] = useState("");
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState("");
  const [tasksLoading, setTasksLoading] = useState(true);
  const [taskSubmitting, setTaskSubmitting] = useState(false);
  const [savingTaskIds, setSavingTaskIds] = useState<Set<string>>(() => new Set());
  const [taskError, setTaskError] = useState("");
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextToastId = useRef(0);
  const notify = useCallback((type: ToastEntry["type"], message: string) => {
    setToasts((current) => [...current, { id: ++nextToastId.current, type, message }]);
  }, []);

  const currentToastId = toasts[0]?.id;
  useEffect(() => {
    if (currentToastId === undefined) return;
    const timer = window.setTimeout(() => {
      setToasts((current) => current[0]?.id === currentToastId ? current.slice(1) : current);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [currentToastId]);

  useEffect(() => {
    let active = true;
    const startDate = toDateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1));
    const endDate = toDateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0));
    const monthKey = startDate;
    getPlannerCalendarEvents(startDate, endDate)
      .then((result) => {
        if (active) {
          setCalendarData({
            monthKey,
            events: result.map(toPlannerEvent),
            error: "",
          });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const message = getApiErrorMessage(error);
          setCalendarData({
            monthKey,
            events: [],
            error: message,
          });
          notify("error", `Calendar events could not be loaded: ${message}`);
        }
      });
    return () => {
      active = false;
    };
  }, [notify, visibleMonth]);

  useEffect(() => {
    let active = true;
    getPlannerTasks()
      .then((result) => {
        if (active) setTasks(result.map(toPlannerTask));
      })
      .catch((error: unknown) => {
        if (active) {
          const message = getApiErrorMessage(error);
          setTaskError(message);
          notify("error", `Tasks could not be loaded: ${message}`);
        }
      })
      .finally(() => {
        if (active) setTasksLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const visibleMonthKey = toDateKey(monthStart);
  const currentCalendarData = calendarData?.monthKey === visibleMonthKey
    ? calendarData
    : null;
  const events = currentCalendarData?.events ?? [];
  const eventsLoading = currentCalendarData === null;
  const calendarLoadError = currentCalendarData?.error ?? "";
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const firstDayOffset = (monthStart.getDay() + 6) % 7;
  const calendarCellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const calendarDays = Array.from({ length: calendarCellCount }, (_, index) =>
    new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), index - firstDayOffset + 1),
  );
  const selectedEvents = events.filter((item) => item.date === selectedDate);
  const monthEventCount = events.filter((item) => {
    const date = fromDateKey(item.date);
    return date.getMonth() === visibleMonth.getMonth() && date.getFullYear() === visibleMonth.getFullYear();
  }).length;
  const completedCount = tasks.filter((task) => task.completed).length;
  const visibleTasks = tasks.filter((task) => {
    if (taskFilter === "active") return !task.completed;
    if (taskFilter === "completed") return task.completed;
    return true;
  });

  const changeMonth = (amount: number) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const selectDate = (date: Date) => {
    setSelectedDate(toDateKey(date));
    if (date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear()) {
      setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  const addEvent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = eventTitle.trim();
    if (!title || !eventTime || eventSubmitting) return;
    setEventSubmitting(true);
    setEventError("");
    void createPlannerCalendarEvent({
      type: eventType,
      name: title,
      date: selectedDate,
      time: `${eventTime}:00.000Z`,
      note: eventNote.trim(),
    })
      .then((created) => {
        setCalendarData((current) => current?.monthKey === visibleMonthKey
          ? {
            ...current,
            events: [...current.events, toPlannerEvent(created)],
            error: "",
          }
          : current);
        setEventTitle("");
        setEventTime("");
        setEventNote("");
        notify("success", "Calendar event created.");
      })
      .catch((error: unknown) => {
        const message = getApiErrorMessage(error);
        setEventError(message);
        notify("error", `Calendar event could not be created: ${message}`);
      })
      .finally(() => {
        setEventSubmitting(false);
      });
  };

  const addTask = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = taskTitle.trim();
    if (!title || taskSubmitting) return;
    setTaskSubmitting(true);
    setTaskError("");
    try {
      const created = await createPlannerTask({ title });
      setTasks((current) => [toPlannerTask(created), ...current]);
      setTaskTitle("");
      notify("success", "Task created.");
    } catch (error) {
      const message = getApiErrorMessage(error);
      setTaskError(message);
      notify("error", `Task could not be created: ${message}`);
    } finally {
      setTaskSubmitting(false);
    }
  };

  const updateTask = async (task: PlannerTask, changes: { title: string; completed: boolean }) => {
    if (savingTaskIds.has(task.id)) return;
    setSavingTaskIds((current) => new Set(current).add(task.id));
    setTaskError("");
    try {
      const updated = await updatePlannerTask(task.id, {
        title: changes.title,
        is_completed: changes.completed,
      });
      setTasks((current) => current.map((item) => (
        item.id === task.id ? toPlannerTask(updated) : item
      )));
      if (editingTaskId === task.id) {
        setEditingTaskId(null);
        setEditingTaskTitle("");
      }
      notify(
        "success",
        changes.completed !== task.completed
          ? changes.completed ? "Task completed." : "Task reopened."
          : "Task updated.",
      );
    } catch (error) {
      const message = getApiErrorMessage(error);
      setTaskError(message);
      notify("error", `Task could not be updated: ${message}`);
    } finally {
      setSavingTaskIds((current) => {
        const next = new Set(current);
        next.delete(task.id);
        return next;
      });
    }
  };

  const saveTaskEdit = (event: React.FormEvent<HTMLFormElement>, task: PlannerTask) => {
    event.preventDefault();
    const title = editingTaskTitle.trim();
    if (!title) return;
    void updateTask(task, { title, completed: task.completed });
  };

  const removeTask = async (task: PlannerTask) => {
    if (savingTaskIds.has(task.id)) return;
    setSavingTaskIds((current) => new Set(current).add(task.id));
    setTaskError("");
    try {
      await deletePlannerTask(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      if (editingTaskId === task.id) {
        setEditingTaskId(null);
        setEditingTaskTitle("");
      }
      notify("success", "Task deleted.");
    } catch (error) {
      const message = getApiErrorMessage(error);
      setTaskError(message);
      notify("error", `Task could not be deleted: ${message}`);
    } finally {
      setSavingTaskIds((current) => {
        const next = new Set(current);
        next.delete(task.id);
        return next;
      });
    }
  };

  return (
    <section className="home-reveal mt-8" aria-labelledby="planner-title">
      <div className="fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            className={`flex items-start gap-3 border px-4 py-3 shadow-[0_8px_24px_rgba(41,39,34,0.16)] ${toast.type === "success" ? "border-[#78a18b] bg-[#fffefa]" : "border-[#ee5d58] bg-[#fffefa]"}`}
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
          >
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white ${toast.type === "success" ? "bg-[#55745e]" : "bg-[#c54a45]"}`} aria-hidden="true">
              {toast.type === "success" ? "✓" : "!"}
            </span>
            <p className="m-0 flex-1 text-xs font-semibold leading-relaxed text-[#292722]">{toast.message}</p>
            <button
              className="grid size-5 shrink-0 place-items-center text-[#777267] hover:text-[#292722] focus-visible:outline-2 focus-visible:outline-[#ee5d58]"
              type="button"
              onClick={() => setToasts((current) => current.filter((entry) => entry.id !== toast.id))}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="mb-4">
        <p className="m-0 text-[10px] font-extrabold tracking-[0.18em] text-[#625e54]">MAKE A PLAN</p>
        <h2 className="mb-0 mt-1.5 font-serif text-[28px] font-bold tracking-[-0.05em] sm:text-[32px]" id="planner-title">
          Calendar &amp; tasks
        </h2>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <InkRevealCard accent="#78a18b" className="min-w-0 border border-[#d5d0c5] bg-[#fffefa] p-3 shadow-[2px_3px_0_#e7e2d7] sm:p-4">
          <header className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">SCHOOL PLANNER</p>
              <h3 className="mb-0 mt-1 font-serif text-[22px] font-bold">
                {new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(visibleMonth)}
              </h3>
            </div>
            <div className="flex gap-1">
              <button
                className={smallButtonClass}
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Previous month"
              >
                ←
              </button>
              <button
                className={smallButtonClass}
                type="button"
                onClick={() => {
                  setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelectedDate(toDateKey(today));
                }}
              >
                Today
              </button>
              <button
                className={smallButtonClass}
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Next month"
              >
                →
              </button>
            </div>
          </header>
          <p className="mb-0 mt-1 text-[10px] text-[#777267]">
            {monthEventCount} scheduled {monthEventCount === 1 ? "item" : "items"} this month
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
            <p className="m-0 text-[9px] font-extrabold tracking-[0.12em] text-[#625e54]">ADD TO CALENDAR</p>
            <span className="text-[10px] font-semibold text-[#777267]">
              {formatDate(selectedDate, { weekday: "short", month: "short", day: "numeric" })}
            </span>
          </div>
          <form className="mt-1.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_105px_95px_auto]" onSubmit={addEvent}>
            <input
              className={inputClass}
              value={eventTitle}
              onChange={(event) => setEventTitle(event.target.value)}
              placeholder="Event or test name"
              aria-label="Event or test name"
              required
            />
            <input
              className={inputClass}
              type="time"
              value={eventTime}
              onChange={(event) => setEventTime(event.target.value)}
              aria-label="Event time"
              required
            />
            <select
              className={inputClass}
              value={eventType}
              onChange={(event) => setEventType(event.target.value as PlannerEvent["type"])}
              aria-label="Event type"
            >
              <option value="event">Event</option>
              <option value="test">Test</option>
            </select>
            <button className="min-h-9 bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none" type="submit" disabled={eventSubmitting || eventsLoading}>
              {eventSubmitting ? "Adding..." : "Add"}
            </button>
            <input
              className={`${inputClass} sm:col-span-4`}
              value={eventNote}
              onChange={(event) => setEventNote(event.target.value)}
              placeholder="Add a note (optional)"
              aria-label="Event note (optional)"
            />
          </form>
          {eventError && <p className="mb-0 mt-1.5 text-[10px] font-semibold text-[#c54a45]" role="alert">{eventError}</p>}

          <div className="mt-2 grid grid-cols-7 border-l border-t border-[#e7e2d7]">
            {weekDays.map((day) => (
              <span className="border-b border-r border-[#e7e2d7] bg-[#f3f0e7] py-1 text-center text-[9px] font-bold text-[#625e54]" key={day}>
                {day}
              </span>
            ))}
            {calendarDays.map((date) => {
              const dateKey = toDateKey(date);
              const dayEvents = events.filter((item) => item.date === dateKey);
              const inMonth = date.getMonth() === visibleMonth.getMonth();
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === toDateKey(today);
              return (
                <button
                  className={`planner-date-cell relative flex min-h-[34px] flex-col items-start justify-between border-b border-r border-[#e7e2d7] p-1 text-left transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#ee5d58] sm:min-h-[36px] ${isSelected ? "bg-[#fff0ef]" : "bg-[#fffefa] hover:bg-[#fbfaf6]"} ${inMonth ? "text-[#292722]" : "bg-[#fbfaf6] text-[#b2ac9f]"}`}
                  key={dateKey}
                  type="button"
                  onClick={() => selectDate(date)}
                  aria-label={`${formatDate(dateKey, { weekday: "long", month: "long", day: "numeric" })}${dayEvents.length ? `, ${dayEvents.length} scheduled item${dayEvents.length === 1 ? "" : "s"}` : ""}`}
                  aria-pressed={isSelected}
                >
                  <span className={`planner-date-number relative grid size-4 place-items-center rounded-full text-[9px] ${isSelected ? "bg-[#ee5d58] font-bold text-[#fffefa]" : isToday ? "font-bold text-[#ee5d58]" : ""}`}>
                    {date.getDate()}
                  </span>
                  <span className="flex h-2 items-center gap-0.5">
                    {dayEvents.slice(0, 3).map((item) => (
                      <i
                        className={`size-1.5 rounded-full ${item.type === "test" ? "bg-[#ee5d58]" : "bg-[#78a18b]"}`}
                        key={item.id}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-[#e7e2d7] pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="m-0 font-serif text-base font-bold">
                {formatDate(selectedDate, { weekday: "long", month: "long", day: "numeric" })}
              </h4>
              <div className="flex gap-3 text-[9px] text-[#777267]" aria-label="Calendar key">
                <span className="flex items-center gap-1"><i className="size-1.5 rounded-full bg-[#78a18b]" aria-hidden="true" />Event</span>
                <span className="flex items-center gap-1"><i className="size-1.5 rounded-full bg-[#ee5d58]" aria-hidden="true" />Test</span>
              </div>
            </div>
            {eventsLoading ? (
              <p className="mb-0 mt-1 text-[11px] text-[#777267]" role="status">Loading calendar events...</p>
            ) : calendarLoadError ? (
              <p className="mb-0 mt-1 text-[11px] font-semibold text-[#c54a45]" role="alert">{calendarLoadError}</p>
            ) : selectedEvents.length > 0 ? (
              <ul className="mt-2 grid gap-1.5">
                {selectedEvents.map((item) => (
                  <li className={`flex items-center justify-between gap-2 border-l-2 px-3 py-1.5 ${item.type === "test" ? "border-l-[#ee5d58] bg-[#fff0ef]" : "border-l-[#78a18b] bg-[#f3f0e7]"}`} key={item.id}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="min-w-0 truncate text-[11px] font-semibold">{item.title}</span>
                        {item.time && (
                          <time className="shrink-0 text-[9px] font-semibold text-[#625e54]" dateTime={item.time}>
                            {formatTime(item.time)}
                          </time>
                        )}
                      </div>
                      {item.note && <p className="mb-0 mt-0.5 text-[10px] leading-relaxed text-[#777267]">{item.note}</p>}
                    </div>
                    <span className={`shrink-0 text-[9px] font-bold uppercase ${item.type === "test" ? "text-[#c54a45]" : "text-[#55745e]"}`}>
                      {item.type}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-0 mt-1 text-[11px] text-[#777267]">Nothing planned for this day yet.</p>
            )}

          </div>
        </InkRevealCard>

        <InkRevealCard accent="#ee5d58" className="flex min-w-0 flex-col border border-[#d5d0c5] bg-[#fffefa] p-3 shadow-[2px_3px_0_#e7e2d7] sm:p-4">
          <header className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="m-0 text-[9px] font-extrabold tracking-[0.15em] text-[#777267]">STAY ON TRACK</p>
              <h3 className="mb-0 mt-1 font-serif text-[22px] font-bold">Task manager</h3>
            </div>
            <span className="text-[10px] text-[#777267]">{tasks.length - completedCount} left</span>
          </header>

          <form className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={addTask}>
            <input
              className={`${inputClass} min-h-9`}
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="What needs doing?"
              aria-label="New task"
              required
            />
            <button className="min-h-9 bg-[#292722] px-3 text-[10px] font-bold text-[#fffefa] transition hover:bg-[#ee5d58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none" type="submit" disabled={taskSubmitting || tasksLoading}>
              {taskSubmitting ? "Adding..." : "Add task"}
            </button>
          </form>

          {taskError && (
            <p className="mb-0 mt-2 text-[10px] font-semibold text-[#c54a45]" role="alert">
              {taskError}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#e7e2d7] pb-2">
            <div className="flex gap-1" aria-label="Filter tasks">
              {(["all", "active", "completed"] as const).map((filter) => (
                <button
                  className={`min-h-8 px-2 text-[9px] font-bold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-[#ee5d58] ${taskFilter === filter ? "bg-[#f3f0e7] text-[#292722]" : "text-[#777267] hover:text-[#292722]"}`}
                  key={filter}
                  type="button"
                  aria-pressed={taskFilter === filter}
                  onClick={() => setTaskFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {tasksLoading ? (
            <p className="mb-0 mt-5 py-5 text-center text-[11px] text-[#777267]" role="status">
              Loading tasks...
            </p>
          ) : visibleTasks.length > 0 ? (
            <ul className="m-0 mt-1 min-h-[100px] flex-1 list-none divide-y divide-[#e7e2d7] overflow-y-auto p-0">
              {visibleTasks.map((task) => (
                <li className="flex items-start gap-2 py-2" key={task.id}>
                  <button
                    className={`mt-0.5 grid size-5 shrink-0 place-items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ee5d58] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none ${task.completed ? "border-[#ee5d58] bg-[#ee5d58]" : "border-[#b9b2a6] bg-transparent hover:border-[#ee5d58]"}`}
                    type="button"
                    aria-pressed={task.completed}
                    disabled={savingTaskIds.has(task.id)}
                    onClick={() => void updateTask(task, {
                      title: task.title,
                      completed: !task.completed,
                    })}
                    aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.title}`}
                  >
                    <svg className="size-3.5" viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        className={`task-checkmark ${task.completed ? "is-checked" : ""}`}
                        d="m3 8 3.2 3.2L13 4.7"
                        stroke={task.completed ? "#fffefa" : "#ee5d58"}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                  </button>
                  {editingTaskId === task.id ? (
                    <form className="flex min-w-0 flex-1 gap-2" onSubmit={(event) => saveTaskEdit(event, task)}>
                      <input
                        className={`${inputClass} min-h-8 flex-1`}
                        value={editingTaskTitle}
                        onChange={(event) => setEditingTaskTitle(event.target.value)}
                        aria-label="Edit task"
                        required
                        autoFocus
                      />
                      <button className="text-[9px] font-bold text-[#55745e] disabled:opacity-50" type="submit" disabled={savingTaskIds.has(task.id)}>Save</button>
                      <button className="text-[9px] text-[#777267]" type="button" disabled={savingTaskIds.has(task.id)} onClick={() => setEditingTaskId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className={`m-0 break-words text-[11px] font-semibold ${task.completed ? "text-[#918a7c] line-through" : "text-[#292722]"}`}>
                          {task.title}
                        </p>
                      </div>
                      <button
                        className="px-1 text-[9px] font-semibold text-[#777267] hover:text-[#292722]"
                        type="button"
                        disabled={savingTaskIds.has(task.id)}
                        onClick={() => {
                          setEditingTaskId(task.id);
                          setEditingTaskTitle(task.title);
                        }}
                        aria-label={`Edit ${task.title}`}
                      >
                        Edit
                      </button>
                      <button
                        className="px-1 text-[9px] font-semibold text-[#777267] hover:text-[#c54a45] disabled:opacity-50"
                        type="button"
                        disabled={savingTaskIds.has(task.id)}
                        onClick={() => void removeTask(task)}
                        aria-label={`Delete ${task.title}`}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-0 mt-5 py-5 text-center text-[11px] text-[#777267]">
              {tasks.length === 0 ? "Your list is clear. Add your first task above." : `No ${taskFilter} tasks.`}
            </p>
          )}
        </InkRevealCard>
      </div>
    </section>
  );
}
