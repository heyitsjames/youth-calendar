import { useEffect, useState } from "react";
import { getStoredPassword, login, setStoredPassword } from "./events";

const goToCalendarEditing = () => {
  window.location.href = `${import.meta.env.BASE_URL}?edit=1`;
};

/** The /edit page: sign in, then go straight to the calendar in edit mode. */
export default function SignIn() {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
    <form
      className="mx-auto mt-8 flex max-w-sm flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await login(value);
          setStoredPassword(value);
          goToCalendarEditing();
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
          className="rounded-md border border-slate-300 px-3 py-2 text-base"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={busy || !value}
        className="rounded-md bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {busy ? "Checking…" : "Sign in"}
      </button>
      <a href={import.meta.env.BASE_URL} className="text-center text-sm text-slate-600 underline">
        Back to calendar
      </a>
    </form>
  );
}
