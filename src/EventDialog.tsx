import { useEffect, useState } from "react";
import { GROUPS, toggleGroup, type CalendarEvent } from "./events";

type Props = {
  initial: CalendarEvent;
  isNew: boolean;
  onSave: (event: CalendarEvent) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
};

export default function EventDialog({ initial, isNew, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [start, setStart] = useState(initial.start);
  const [groups, setGroups] = useState(initial.groups);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const run = async (kind: "save" | "delete", action: () => Promise<void>) => {
    setBusy(kind);
    setError("");
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(null);
    }
  };

  const missing = !title.trim() ? "a title" : !start ? "a date" : groups.length === 0 ? "at least one group" : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-dialog-title"
        className="flex w-full max-w-md flex-col gap-4 rounded-lg bg-white p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          if (missing || busy) return;
          run("save", () => onSave({ title: title.trim(), start, groups }));
        }}
      >
        <h2 id="event-dialog-title" className="text-lg font-semibold">
          {isNew ? "New event" : "Edit event"}
        </h2>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Title
          <input
            type="text"
            autoFocus
            className="rounded-md border border-slate-300 px-3 py-2 text-base font-normal"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Date
          <input
            type="date"
            className="rounded-md border border-slate-300 px-3 py-2 text-base font-normal"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-medium">Groups</legend>
          {GROUPS.map((g) => (
            <label key={g.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                style={{ accentColor: g.color }}
                checked={groups.includes(g.id)}
                onChange={() => setGroups((prev) => toggleGroup(prev, g.id))}
              />
              <span className="inline-block size-2.5 rounded-full" style={{ background: g.color }} />
              {g.label}
            </label>
          ))}
        </fieldset>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="flex flex-wrap items-center gap-2">
          {!isNew &&
            (confirmingDelete ? (
              <>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => run("delete", onDelete)}
                  className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {busy === "delete" ? "Deleting…" : "Yes, delete"}
                </button>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2 py-2 text-sm text-slate-600"
                >
                  Keep it
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setConfirmingDelete(true)}
                className="rounded-md px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            ))}
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={!!busy}
              onClick={onClose}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!!busy || !!missing}
              title={missing ? `Add ${missing}` : undefined}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy === "save" ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
