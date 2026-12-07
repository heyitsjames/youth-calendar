import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import { useEffect, useState, type ReactNode } from "react";
import type { EventApi, EventSourceInput } from "@fullcalendar/core";
import EventDialog from "./EventDialog";
import SignInPage, { SignInDialog } from "./SignIn";
import {
  ConflictError,
  GROUPS,
  fetchEvents,
  getStoredPassword,
  login,
  sameEvent,
  saveEvents,
  setStoredPassword,
  type CalendarEvent,
  type EventsSnapshot,
} from "./events";

function getEventDetails(event: EventApi) {
  const sourceId = event.source?.id ?? "unknown";
  const sourceLabel = GROUPS.find((g) => g.id === sourceId)?.label ?? sourceId;
  return `${sourceLabel}: ${event.title}`;
}

type TooltipState = {
  text: string;
  x: number;
  y: number;
} | null;

/** The event being edited (original is null when adding a new one). */
type DialogState = { original: CalendarEvent | null; initial: CalendarEvent } | null;

const isSignInPage = /\/edit\/?$/.test(window.location.pathname);

function Header({ action }: { action?: ReactNode }) {
  return (
    <header className="relative flex shrink-0 items-center justify-center pb-2 pt-4 sm:pb-8 sm:pt-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Youth Calendar</h1>
      {action ? <div className="absolute bottom-2 right-0 top-4 flex items-center sm:bottom-8 sm:top-8">{action}</div> : null}
    </header>
  );
}

export default function App() {
  if (isSignInPage) {
    return (
      <>
        <Header />
        <SignInPage />
      </>
    );
  }
  return <Calendar />;
}

/** Arrived from the sign-in page? Start in edit mode, and tidy the URL. */
function takeStartEditingFlag() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("edit")) return false;
  url.searchParams.delete("edit");
  window.history.replaceState(null, "", url);
  return true;
}

function Calendar() {
  const [tooltip, setTooltip] = useState<TooltipState>(null);
  const [snapshot, setSnapshot] = useState<EventsSnapshot>({ events: [], version: null });
  const [loadError, setLoadError] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    fetchEvents().then(setSnapshot, () => setLoadError(true));
  }, []);

  // Editing is only offered to someone who has signed in on this browser
  // and whose password is still valid.
  useEffect(() => {
    const startEditing = takeStartEditingFlag();
    const password = getStoredPassword();
    if (!password) return;
    login(password).then(
      () => {
        setCanEdit(true);
        if (startEditing) setEditing(true);
      },
      (err: Error) => {
        if (err.message === "Wrong password") setStoredPassword(null);
      },
    );
  }, []);

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      if (target.closest('[data-role="event-tooltip"]')) return;
      if (target.closest(".fc-event")) return;

      setTooltip(null);
    };

    document.addEventListener("click", onDocumentClick);
    return () => {
      document.removeEventListener("click", onDocumentClick);
    };
  }, []);

  const signOut = () => {
    setStoredPassword(null);
    setCanEdit(false);
    setEditing(false);
  };

  /**
   * Save one change. The change is applied to the version we loaded; if someone
   * else saved in the meantime, reload and apply it to theirs instead.
   */
  const commit = async (change: (events: CalendarEvent[]) => CalendarEvent[]) => {
    const password = getStoredPassword();
    try {
      let result: EventsSnapshot;
      try {
        result = await saveEvents(password, change(snapshot.events), snapshot.version);
      } catch (err) {
        if (!(err instanceof ConflictError)) throw err;
        const latest = await fetchEvents();
        result = await saveEvents(password, change(latest.events), latest.version);
      }
      setSnapshot(result);
    } catch (err) {
      if (err instanceof Error && err.message === "Wrong password") {
        signOut();
        throw new Error("The editor password has changed. Sign in again at /edit.");
      }
      throw err;
    }
  };

  const saveEvent = (original: CalendarEvent | null, updated: CalendarEvent) =>
    commit((events) => {
      const rest = original ? events.filter((e) => !sameEvent(e, original)) : [...events];
      const existing = rest.find((e) => sameEvent(e, updated));
      if (!existing) return [...rest, updated];
      // Same title on the same day is one event: merge the groups.
      return rest.map((e) =>
        e === existing
          ? { ...e, groups: GROUPS.map((g) => g.id).filter((id) => e.groups.includes(id) || updated.groups.includes(id)) }
          : e,
      );
    });

  const deleteEvent = (original: CalendarEvent) => commit((events) => events.filter((e) => !sameEvent(e, original)));

  const eventSources: EventSourceInput[] = GROUPS.map((g) => ({
    id: g.id,
    events: snapshot.events
      .filter((e) => e.groups.includes(g.id))
      .map((e) => ({ title: e.title, start: e.start, extendedProps: { date: e.start } })),
    color: g.color,
    textColor: "#ffffff",
  }));

  const editButton = (
    <button
      type="button"
      onClick={() => {
        setTooltip(null);
        if (editing) setEditing(false);
        else if (canEdit) setEditing(true);
        else setSigningIn(true);
      }}
      className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
    >
      {editing ? "Done" : "Edit"}
    </button>
  );

  return (
    <>
      <Header action={editButton} />
      <div className="min-h-0 flex-1 sm:flex-none">
        {loadError ? (
          <p className="mb-2 text-center text-sm text-red-600">Couldn't load events. Try refreshing.</p>
        ) : null}
        {editing ? (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm text-slate-600">
              Click an event to change it, or the <strong>+</strong> on a day to add one.
            </p>
            <button type="button" onClick={signOut} className="text-sm text-slate-600 underline">
              Sign out
            </button>
          </div>
        ) : null}
        <div className={`youth-calendar${editing ? " editing" : ""}`}>
          <FullCalendar
            plugins={[dayGridPlugin]}
            initialView="dayGridMonth"
            timeZone="America/Denver"
            fixedWeekCount={false}
            showNonCurrentDates={false}
            headerToolbar={{
              left: "prev",
              center: "title",
              right: "next",
            }}
            eventDidMount={(info) => {
              info.el.style.cursor = "pointer";
            }}
            dayCellDidMount={(info) => {
              // A "+" at the bottom of each day; CSS shows it only in edit mode.
              const date = info.el.dataset.date;
              const frame = info.el.querySelector(".fc-daygrid-day-frame");
              if (info.isDisabled || !date || !frame) return;
              const add = document.createElement("button");
              add.type = "button";
              add.className = "day-add";
              add.textContent = "+";
              add.setAttribute("aria-label", `Add event on ${date}`);
              add.addEventListener("click", (e) => {
                e.stopPropagation();
                setDialog({ original: null, initial: { title: "", start: date, groups: [] } });
              });
              frame.appendChild(add);
            }}
            eventClick={(info) => {
              info.jsEvent.preventDefault();

              if (editing) {
                const date = info.event.extendedProps.date as string;
                const original = snapshot.events.find((e) => e.start === date && e.title === info.event.title);
                if (original) setDialog({ original, initial: original });
                return;
              }

              const rect = info.el.getBoundingClientRect();
              const tooltipWidth = 260;
              const horizontalPadding = 12;
              const maxX = window.innerWidth - tooltipWidth - horizontalPadding;
              const desiredX = rect.left + rect.width / 2 - tooltipWidth / 2;
              const x = Math.max(horizontalPadding, Math.min(desiredX, maxX));

              const y = Math.max(8, rect.top - 12);

              setTooltip({
                text: getEventDetails(info.event),
                x,
                y,
              });
            }}
            eventSources={eventSources}
          />
        </div>
        {tooltip ? (
          <div
            data-role="event-tooltip"
            className="pointer-events-auto fixed z-50 w-[260px] -translate-y-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-lg"
            style={{
              left: `${tooltip.x}px`,
              top: `${tooltip.y}px`,
            }}
          >
            {tooltip.text}
          </div>
        ) : null}
      </div>
      {signingIn ? (
        <SignInDialog
          onSuccess={() => {
            setSigningIn(false);
            setCanEdit(true);
            setEditing(true);
          }}
          onClose={() => setSigningIn(false)}
        />
      ) : null}
      {dialog ? (
        <EventDialog
          key={dialog.original ? `${dialog.original.start}|${dialog.original.title}` : `new|${dialog.initial.start}`}
          initial={dialog.initial}
          isNew={!dialog.original}
          onSave={(updated) => saveEvent(dialog.original, updated)}
          onDelete={() => (dialog.original ? deleteEvent(dialog.original) : Promise.resolve())}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
