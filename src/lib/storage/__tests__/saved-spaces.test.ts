import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSavedSpaces,
  removeSavedSpace,
  upsertSavedSpace,
} from "@/lib/storage/saved-spaces";

function installMockWindow() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };

  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("localStorage", mockLocalStorage);
}

describe("storage/saved-spaces", () => {
  beforeEach(() => {
    installMockWindow();
  });

  it("saves, deduplicates by id on rename/rotation, and removes spaces cleanly", () => {
    upsertSavedSpace({
      id: "space-1",
      token: "token-old-aaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      name: "Nosso Bloco",
    });

    expect(getSavedSpaces()).toHaveLength(1);
    expect(getSavedSpaces()[0].name).toBe("Nosso Bloco");

    // Simulate link rotation + rename on same space id
    upsertSavedSpace({
      id: "space-1",
      token: "token-new-bbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      name: "Casa & Viagens",
    });

    const list = getSavedSpaces();
    expect(list).toHaveLength(1);
    expect(list[0].token).toBe("token-new-bbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
    expect(list[0].name).toBe("Casa & Viagens");

    // Add second space
    upsertSavedSpace({
      id: "space-2",
      token: "token-two-ccccccccccccccccccccccccccccc",
      name: "Trabalho",
    });
    expect(getSavedSpaces()).toHaveLength(2);

    // Remove first space by token
    removeSavedSpace("token-new-bbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
    const afterRemove = getSavedSpaces();
    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0].id).toBe("space-2");
  });
});
