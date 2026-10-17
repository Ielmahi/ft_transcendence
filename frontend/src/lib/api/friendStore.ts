/* Fake only, removed once the API exists: friendships, kept in localStorage.
   Same shape as Iman's table (prisma model Friendship): one row per pair,
   from the person who asked (requester) to the one asked (addressee). */

export type StoredFriendship = {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted";
  createdAt: string;
  acceptedAt: string | null;
};

const STORAGE_KEY = "m3allem.fakeFriendships";

const DAY = 86_400_000;

/* Demo: Nadia (client) and Fatima (cleaner) are friends, and Sara has sent
   Nadia a request, so both the list and "Accept" can be tried at once. */
const DEMO_FRIENDSHIPS: StoredFriendship[] = [
  {
    id: "demo-friend-1",
    requesterId: "u-customer",
    addresseeId: "u-provider",
    status: "accepted",
    createdAt: new Date(Date.now() - 40 * DAY).toISOString(),
    acceptedAt: new Date(Date.now() - 39 * DAY).toISOString(),
  },
  {
    id: "demo-friend-2",
    requesterId: "c-sara",
    addresseeId: "u-customer",
    status: "pending",
    createdAt: new Date(Date.now() - 2 * DAY).toISOString(),
    acceptedAt: null,
  },
];

/* Saved rows replace the demo row with the same id; deleted ones are kept
   as ids, so a removed demo friendship stays removed. */
type Saved = { rows: StoredFriendship[]; deleted: string[] };

function readSaved(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved && Array.isArray(saved.rows) ? saved : { rows: [], deleted: [] };
  } catch {
    return { rows: [], deleted: [] };
  }
}

function write(saved: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* storage unavailable: the change won't survive a refresh */
  }
}

export function readFriendships(): StoredFriendship[] {
  const { rows, deleted } = readSaved();
  const ids = new Set(rows.map((r) => r.id));
  return [...DEMO_FRIENDSHIPS.filter((d) => !ids.has(d.id)), ...rows].filter((r) => !deleted.includes(r.id));
}

export function saveFriendship(row: StoredFriendship): void {
  const saved = readSaved();
  write({ ...saved, rows: [...saved.rows.filter((r) => r.id !== row.id), row] });
}

export function deleteFriendship(id: string): void {
  const saved = readSaved();
  write({ rows: saved.rows.filter((r) => r.id !== id), deleted: [...saved.deleted, id] });
}

/* The row between two people, whoever asked first. */
export function friendshipBetween(a: string, b: string): StoredFriendship | undefined {
  return readFriendships().find(
    (r) => (r.requesterId === a && r.addresseeId === b) || (r.requesterId === b && r.addresseeId === a),
  );
}
