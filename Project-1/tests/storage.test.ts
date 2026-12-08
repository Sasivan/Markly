import { describe, it, expect, beforeEach, vi } from "vitest";
import { z } from "zod";
import {
  STORAGE_KEYS,
  getStorageString,
  setStorageString,
  removeStorageKey,
  getStorageNumber,
  setStorageNumber,
  getStorageBoolean,
  setStorageBoolean,
  getStorageJSON,
  setStorageJSON,
  getVersionedStorageJSON,
  setVersionedStorageJSON,
} from "@/lib/storage";

describe("lib/storage", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    const mockStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    } as Storage;

    vi.stubGlobal("window", { localStorage: mockStorage });
  });

  it("preserves exact modal persistence key names", () => {
    expect(STORAGE_KEYS.modalFormat("universal_visual_builder")).toBe(
      "markly_modal_format_universal_visual_builder"
    );
    expect(STORAGE_KEYS.modalWidth("universal_visual_builder")).toBe(
      "markly_modal_w_universal_visual_builder"
    );
    expect(STORAGE_KEYS.modalHeight("universal_visual_builder")).toBe(
      "markly_modal_h_universal_visual_builder"
    );
  });

  it("reads/writes primitives and handles corrupt JSON safely", () => {
    setStorageString(STORAGE_KEYS.accent, "graphite");
    expect(getStorageString(STORAGE_KEYS.accent)).toBe("graphite");

    setStorageNumber("num", 42);
    expect(getStorageNumber("num", { min: 10, max: 100, integer: true })).toBe(42);
    expect(getStorageNumber("num", { min: 50 })).toBeNull();

    setStorageBoolean("flag", true);
    expect(getStorageBoolean("flag", false)).toBe(true);

    setStorageString("bad_json", "{not valid json");
    expect(getStorageJSON("bad_json", { ok: true })).toEqual({ ok: true });

    const itemSchema = z.object({ count: z.number() });
    setStorageJSON("typed", { count: "wrong" });
    expect(getStorageJSON("typed", { count: 0 }, itemSchema)).toEqual({ count: 0 });

    removeStorageKey(STORAGE_KEYS.accent);
    expect(getStorageString(STORAGE_KEYS.accent)).toBeNull();
  });

  it("supports versioned storage with legacy key migration", () => {
    const schema = z.object({ mode: z.enum(["table", "cards"]) });
    store.set("legacy_view", JSON.stringify({ view: "cards" }));

    const result = getVersionedStorageJSON({
      key: "v_view",
      version: 2,
      fallback: { mode: "table" },
      schema,
      legacyKeys: ["legacy_view"],
      migrate: (raw) => {
        const obj = raw as { view?: string };
        return obj?.view === "cards" ? { mode: "cards" } : null;
      },
    });

    expect(result).toEqual({ mode: "cards" });
    expect(JSON.parse(store.get("v_view")!)).toEqual({ v: 2, data: { mode: "cards" } });

    setVersionedStorageJSON("v_view", 2, { mode: "table" });
    expect(
      getVersionedStorageJSON({
        key: "v_view",
        version: 2,
        fallback: { mode: "cards" },
        schema,
      })
    ).toEqual({ mode: "table" });
  });
});
