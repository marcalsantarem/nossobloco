export interface SavedSpaceEntry {
  id: string;
  token: string;
  name: string;
  lastVisitedAt: string;
}

const STORAGE_KEY = "nosso-bloco-saved-spaces";
const MAX_SAVED_SPACES = 20;
const EMPTY_LIST: SavedSpaceEntry[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: SavedSpaceEntry[] = EMPTY_LIST;

function notify() {
  listeners.forEach((listener) => listener());
}

function isValidEntry(item: unknown): item is SavedSpaceEntry {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    obj.id.length > 0 &&
    typeof obj.token === "string" &&
    obj.token.length > 0 &&
    typeof obj.name === "string" &&
    typeof obj.lastVisitedAt === "string"
  );
}

function sortByRecent(list: SavedSpaceEntry[]): SavedSpaceEntry[] {
  return [...list].sort(
    (a, b) =>
      new Date(b.lastVisitedAt).getTime() - new Date(a.lastVisitedAt).getTime(),
  );
}

function writeList(list: SavedSpaceEntry[]): SavedSpaceEntry[] {
  const sorted = sortByRecent(list).slice(0, MAX_SAVED_SPACES);
  if (typeof window === "undefined") return sorted;

  try {
    const serialized = JSON.stringify(sorted);
    localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = sorted;
    notify();
  } catch {
    // Ignore storage quota or private mode errors
  }

  return sorted;
}

export function getSavedSpaces(): SavedSpaceEntry[] {
  if (typeof window === "undefined") return EMPTY_LIST;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    if (!raw) {
      cachedRaw = null;
      cachedParsed = EMPTY_LIST;
      return EMPTY_LIST;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedRaw = raw;
      cachedParsed = EMPTY_LIST;
      return EMPTY_LIST;
    }

    const valid = sortByRecent(parsed.filter(isValidEntry));
    cachedRaw = raw;
    cachedParsed = valid;
    return valid;
  } catch {
    return EMPTY_LIST;
  }
}

export function getServerSavedSpaces(): SavedSpaceEntry[] {
  return EMPTY_LIST;
}

export function upsertSavedSpace(input: {
  id: string;
  token: string;
  name: string;
}): SavedSpaceEntry[] {
  const current = getSavedSpaces();
  const now = new Date().toISOString();

  // Deduplicate by space id OR token (handles renames and link rotations cleanly)
  const filtered = current.filter(
    (item) => item.id !== input.id && item.token !== input.token,
  );

  return writeList([
    {
      id: input.id,
      token: input.token,
      name: input.name.trim() || "Nosso Bloco",
      lastVisitedAt: now,
    },
    ...filtered,
  ]);
}

export function removeSavedSpace(tokenOrId: string): SavedSpaceEntry[] {
  const current = getSavedSpaces();
  const next = current.filter(
    (item) => item.token !== tokenOrId && item.id !== tokenOrId,
  );
  if (next.length === current.length) return current;
  return writeList(next);
}

export function subscribeSavedSpaces(callback: () => void): () => void {
  listeners.add(callback);

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = null;
      callback();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}
