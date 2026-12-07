export const GROUPS = [
  { id: "deacons", label: "Deacons", color: "#16a34a" },
  { id: "teachers", label: "Teachers", color: "#dc2626" },
  { id: "priests", label: "Priests", color: "#2563eb" },
  { id: "combinedYoungMen", label: "Combined YM", color: "#e8c243" },
  { id: "combinedAllYouth", label: "Combined YM/YW", color: "#4703ad" },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"];

export type CalendarEvent = {
  title: string;
  start: string; // YYYY-MM-DD
  groups: GroupId[];
};

const API_URL =
  import.meta.env.VITE_EVENTS_API ?? "https://youth-calendar-api.rasmussen-technical-advisory.workers.dev";

export type EventsSnapshot = {
  events: CalendarEvent[];
  /** Version of events.json these came from; null for the bundled fallback copy. */
  version: string | null;
};

/** Live data from the Worker, falling back to the copy bundled with the site. */
export async function fetchEvents(): Promise<EventsSnapshot> {
  try {
    const res = await fetch(`${API_URL}/events`);
    if (res.ok) return { events: await res.json(), version: res.headers.get("ETag") };
  } catch {
    // fall through to the static copy
  }
  const res = await fetch(`${import.meta.env.BASE_URL}events.json`);
  if (!res.ok) throw new Error("Could not load events");
  return { events: await res.json(), version: null };
}

async function errorMessage(res: Response) {
  try {
    const body = await res.json();
    if (body?.error) return body.error as string;
  } catch {
    // ignore
  }
  return `Request failed (${res.status})`;
}

const PASSWORD_KEY = "youth-calendar-password";

/** Editors stay signed in on this browser until they sign out. */
export function getStoredPassword(): string {
  try {
    return localStorage.getItem(PASSWORD_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setStoredPassword(password: string | null) {
  try {
    if (password) localStorage.setItem(PASSWORD_KEY, password);
    else localStorage.removeItem(PASSWORD_KEY);
  } catch {
    // storage unavailable; editor just has to sign in again
  }
}

export async function login(password: string): Promise<void> {
  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { Authorization: `Bearer ${password}` },
  });
  if (!res.ok) throw new Error(await errorMessage(res));
}

export class ConflictError extends Error {}

export async function saveEvents(
  password: string,
  events: CalendarEvent[],
  version: string | null,
): Promise<EventsSnapshot> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${password}`,
    "Content-Type": "application/json",
  };
  if (version) headers["If-Match"] = version;
  const res = await fetch(`${API_URL}/events`, { method: "PUT", headers, body: JSON.stringify(events) });
  if (res.status === 409) throw new ConflictError(await errorMessage(res));
  if (!res.ok) throw new Error(await errorMessage(res));
  return { events: await res.json(), version: res.headers.get("ETag") };
}

/** Same day and title means the same event. */
export const sameEvent = (a: CalendarEvent, b: CalendarEvent) => a.start === b.start && a.title === b.title;

const YM_QUORUMS: GroupId[] = ["deacons", "teachers", "priests"];

/** Combined YM already covers the three quorums, so the two replace each other. */
export function toggleGroup(groups: GroupId[], group: GroupId): GroupId[] {
  if (groups.includes(group)) return groups.filter((g) => g !== group);
  let next = [...groups, group];
  if (group === "combinedYoungMen") next = next.filter((g) => !YM_QUORUMS.includes(g));
  else if (YM_QUORUMS.includes(group)) next = next.filter((g) => g !== "combinedYoungMen");
  return GROUPS.map((g) => g.id).filter((id) => next.includes(id));
}
