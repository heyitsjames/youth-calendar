import { useEffect, useState } from "react";
import { getStoredPassword, login, setStoredPassword } from "./events";

/** Password form. On success the password is remembered on this browser. */
export function SignInForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel?: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await login(value);
          setStoredPassword(value);
          onSuccess();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Sign in failed");
          setBusy(false);
        }
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Editor password
        <input
          type="password"
          autoFocus
          className="rounded-md border border-slate-300 px-3 py-2 text-base font-normal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={busy || !value}
          className="flex-1 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:flex-none"
        >
          {busy ? "Checking…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}

/** Sign-in pop-up opened from the calendar's Edit button. */
export function SignInDialog({ onSuccess, onClose }: { onSuccess: () => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sign-in-title"
        className="flex w-full max-w-sm flex-col gap-3 rounded-lg bg-white p-5 shadow-xl"
      >
        <h2 id="sign-in-title" className="text-lg font-semibold">
          Sign in to edit
        </h2>
        <SignInForm onSuccess={onSuccess} onCancel={onClose} />
      </div>
    </div>
  );
}

const goToCalendarEditing = () => {
  window.location.href = `${import.meta.env.BASE_URL}?edit=1`;
};

/** The /edit page (kept so old links work): sign in, then go to the calendar in edit mode. */
export default function SignInPage() {
  const [checking, setChecking] = useState(() => getStoredPassword() !== "");

  // Already signed in on this browser? Skip the form.
  useEffect(() => {
    const stored = getStoredPassword();
    if (!stored) return;
    login(stored).then(goToCalendarEditing, () => {
      setStoredPassword(null);
      setChecking(false);
    });
  }, []);

  if (checking) return <p className="mt-8 text-center text-slate-600">Signing in…</p>;

  return (
    <div className="mx-auto mt-8 flex w-full max-w-sm flex-col gap-3">
      <SignInForm onSuccess={goToCalendarEditing} />
      <a href={import.meta.env.BASE_URL} className="text-center text-sm text-slate-600 underline">
        Back to calendar
      </a>
    </div>
  );
}
