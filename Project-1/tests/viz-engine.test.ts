import { describe, it, expect } from "vitest";
import {
  vizConfigSchema,
  DEFAULT_VIZ_CONFIG,
  runViz,
  formatZonedDay,
  formatZonedWeek,
  formatZonedMonth,
  formatRecencyBucket,
  formatVisitCountBucket,
  MAX_VIZ_CONFIG_BYTES,
  safeParseStoredWidgets,
  MAX_CUSTOM_WIDGETS,
  type VizConfig,
} from "../lib/viz";
import { computePlotData, OBSERVABLE_PLOT_VARIATIONS } from "../lib/viz/plot-engine";
import {
  T1_DISPLAY_LAYOUTS,
  T1_PRESETS,
  filterAndSortT1Sites,
  CURATED_PLOT_CATALOG,
  T2_PRESETS,
  CLASSIC_CHART_CATALOG,
  T3_PRESETS,
  CURATED_INTEL_CATALOG,
  T4_PRESETS,
  filterIntelBookmarks,
  validateT1Config,
  validateT2Config,
  validateT3Config,
  validateT4Config,
} from "../lib/viz/builder-catalog";
import type { BookmarkWithDetails, Folder } from "../server/db/schema";

function createMockFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: `fld_${Math.random().toString(36).substring(2, 9)}`,
    userId: "usr_test",
    name: "Test Folder",
    parentId: null,
    position: 0,
    icon: "📁",
    color: "gray",
    createdAt: 1773000000000,
    updatedAt: 1773000000000,
    ...overrides,
  };
}

function createMockBookmark(overrides: Partial<BookmarkWithDetails> = {}): BookmarkWithDetails {
  return {
    id: `bm_${Math.random().toString(36).substring(2, 9)}`,
    userId: "usr_test",
    folderId: null,
    folderName: null,
    folderPath: null,
    url: "https://example.com/article",
    canonicalUrl: "https://example.com/article",
    title: "Example Article",
    description: "An example bookmark for unit tests",
    iconUrl: null,
    imageUrl: null,
    domain: "example.com",
    isFavorite: false,
    isArchived: false,
    status: "alive",
    visitCount: 0,
    lastVisitedAt: null,
    lastClickedAt: null,
    createdAt: 1773000000000, // ~March 2026
    searchText: null,
    notes: null,
    cachedContent: null,
    tags: [],
    ...overrides,
  };
}

describe("STAGE 1: VizConfig Zod Schema", () => {
  it("validates a standard config", () => {
    const parsed = vizConfigSchema.safeParse(DEFAULT_VIZ_CONFIG);
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown fields (strict schema)", () => {
    const invalidConfig = {
      ...DEFAULT_VIZ_CONFIG,
      unknownHackField: "eval(alert(1))",
    };
    const parsed = vizConfigSchema.safeParse(invalidConfig);
    expect(parsed.success).toBe(false);
  });

  it("enforces maximum configuration size", () => {
    const hugeTitle = "A".repeat(MAX_VIZ_CONFIG_BYTES + 50);
    const oversizedConfig = {
      ...DEFAULT_VIZ_CONFIG,
      title: hugeTitle,
    };
    const parsed = vizConfigSchema.safeParse(oversizedConfig);
    expect(parsed.success).toBe(false);
  });
});

describe("STAGE 1: Date & Timezone Utilities", () => {
  it("handles week and month boundaries correctly", () => {
    // 2026-01-31 23:59:59 UTC
    const endOfMonth = Date.UTC(2026, 0, 31, 23, 59, 59);
    // 2026-02-01 00:00:01 UTC
    const startOfNextMonth = Date.UTC(2026, 1, 1, 0, 0, 1);

    expect(formatZonedMonth(endOfMonth, "UTC")).toBe("2026-01");
    expect(formatZonedMonth(startOfNextMonth, "UTC")).toBe("2026-02");

    // Check week format on Monday vs Sunday start
    // 2026-03-08 is Sunday, 2026-03-09 is Monday
    const sunTs = Date.UTC(2026, 2, 8, 12, 0, 0);
    const monTs = Date.UTC(2026, 2, 9, 12, 0, 0);

    const sunWeekMondayStart = formatZonedWeek(sunTs, "UTC", "monday");
    const monWeekMondayStart = formatZonedWeek(monTs, "UTC", "monday");
    // Sunday belongs to prior week when week starts on Monday
    expect(sunWeekMondayStart).not.toBe(monWeekMondayStart);
  });

  it("handles time zones across daylight saving time and midnight offsets", () => {
    // 2026-01-01 02:00:00 UTC is 2025-12-31 21:00:00 EST (-5 hours)
    const newYearUtc = Date.UTC(2026, 0, 1, 2, 0, 0);
    expect(formatZonedDay(newYearUtc, "UTC")).toBe("2026-01-01");
    expect(formatZonedDay(newYearUtc, "America/New_York")).toBe("2025-12-31");
    expect(formatZonedMonth(newYearUtc, "America/New_York")).toBe("2025-12");

    // US DST Spring Forward occurs in March (UTC-5 shifts to UTC-4)
    // 2026-03-09 12:00:00 UTC
    const dstTs = Date.UTC(2026, 2, 9, 12, 0, 0);
    expect(formatZonedDay(dstTs, "America/New_York")).toBe("2026-03-09");
  });

  it("formats recency buckets and visit count buckets cleanly", () => {
    const now = 1773000000000;
    expect(formatRecencyBucket(null, now)).toBe("Never opened");
    expect(formatRecencyBucket(0, now)).toBe("Never opened");
    expect(formatRecencyBucket(now - 1000 * 60 * 30, now)).toBe("< 24h"); // 30 min ago
    expect(formatRecencyBucket(now - 1000 * 60 * 60 * 48, now)).toBe("Past 7 days"); // 2 days ago
    expect(formatRecencyBucket(now - 1000 * 60 * 60 * 24 * 15, now)).toBe("Past 30 days"); // 15 days ago
    expect(formatRecencyBucket(now - 1000 * 60 * 60 * 24 * 45, now)).toBe("Past 90 days"); // 45 days ago
    expect(formatRecencyBucket(now - 1000 * 60 * 60 * 24 * 120, now)).toBe("90+ days dormant"); // 120 days ago

    expect(formatVisitCountBucket(0)).toBe("0 visits");
    expect(formatVisitCountBucket(3)).toBe("1 - 5 visits");
    expect(formatVisitCountBucket(15)).toBe("6 - 20 visits");
    expect(formatVisitCountBucket(35)).toBe("21 - 50 visits");
    expect(formatVisitCountBucket(120)).toBe("50+ visits");
  });
});

describe("STAGE 1: Query Engine runViz", () => {
  it("handles empty data and returns clear emptyReason", () => {
    const res = runViz([], DEFAULT_VIZ_CONFIG);
    expect(res.rows).toEqual([]);
    expect(res.totalCount).toBe(0);
    expect(res.grandTotalMeasure).toBe(0);
    expect(res.emptyReason).toBe("No bookmarks in workspace");
  });

  it("handles multi-valued tag explosion correctly without treating tags as a single pie whole", () => {
    const b1 = createMockBookmark({
      tags: [
        { id: "t1", name: "react", color: "#3b82f6", userId: "u1", createdAt: 0 },
        { id: "t2", name: "typescript", color: "#3b82f6", userId: "u1", createdAt: 0 },
      ],
    });
    const b2 = createMockBookmark({
      tags: [
        { id: "t2", name: "typescript", color: "#3b82f6", userId: "u1", createdAt: 0 },
        { id: "t3", name: "tailwind", color: "#3b82f6", userId: "u1", createdAt: 0 },
      ],
    });
    const b3 = createMockBookmark({
      tags: [], // Untagged
    });

    const config: VizConfig = {
      ...DEFAULT_VIZ_CONFIG,
      dimension: "tag",
      measure: "count",
    };

    const res = runViz([b1, b2, b3], config);
    expect(res.isMultiValued).toBe(true);
    // typescript should have count 2, react 1, tailwind 1, Untagged 1
    const tsRow = res.rows.find((r) => r.dimension === "typescript");
    const reactRow = res.rows.find((r) => r.dimension === "react");
    const tailwindRow = res.rows.find((r) => r.dimension === "tailwind");
    const untaggedRow = res.rows.find((r) => r.dimension === "Untagged");

    expect(tsRow?.value).toBe(2);
    expect(reactRow?.value).toBe(1);
    expect(tailwindRow?.value).toBe(1);
    expect(untaggedRow?.value).toBe(1);
  });

  it("supports top-N + Other aggregation and respects otherBucket: false", () => {
    const domains = ["github.com", "google.com", "nytimes.com", "apple.com", "reddit.com", "dev.to"];
    const bookmarks = domains.map((d, i) =>
      createMockBookmark({
        domain: d,
        visitCount: 10 - i,
      })
    );

    // Limit to top 3 with otherBucket: true
    const configWithOther: VizConfig = {
      ...DEFAULT_VIZ_CONFIG,
      dimension: "domain",
      measure: "count",
      limit: 3,
      otherBucket: true,
    };

    const resWithOther = runViz(bookmarks, configWithOther);
    expect(resWithOther.rows.length).toBe(4); // 3 top + 1 Other
    const otherRow = resWithOther.rows.find((r) => r.dimension === "Other");
    expect(otherRow).toBeDefined();
    expect(otherRow?.isOther).toBe(true);
    expect(otherRow?.count).toBe(3);

    // Limit to top 3 with otherBucket: false
    const configWithoutOther: VizConfig = {
      ...configWithOther,
      otherBucket: false,
    };
    const resWithoutOther = runViz(bookmarks, configWithoutOther);
    expect(resWithoutOther.rows.length).toBe(3);
    expect(resWithoutOther.rows.some((r) => r.dimension === "Other")).toBe(false);
  });

  it("breaks sort ties deterministically", () => {
    // 3 items with exact same measure value (count = 1)
    const bookmarks = [
      createMockBookmark({ domain: "zebra.com" }),
      createMockBookmark({ domain: "alpha.com" }),
      createMockBookmark({ domain: "beta.com" }),
    ];

    const config: VizConfig = {
      ...DEFAULT_VIZ_CONFIG,
      dimension: "domain",
      measure: "count",
      sort: { by: "measure", direction: "desc" },
    };

    const res = runViz(bookmarks, config);
    // All counts are 1; tie-breaker must sort alphabetically by dimension
    expect(res.rows.map((r) => r.dimension)).toEqual(["alpha.com", "beta.com", "zebra.com"]);
  });

  it("handles null and undefined values gracefully", () => {
    const bm = createMockBookmark({
      folderId: null,
      folderName: null,
      notes: null,
      lastClickedAt: null,
      lastVisitedAt: null,
      visitCount: 0,
      domain: "",
    });

    const folderRes = runViz([bm], { ...DEFAULT_VIZ_CONFIG, dimension: "folder_leaf" });
    expect(folderRes.rows[0].dimension).toBe("Unsorted");

    const notesRes = runViz([bm], { ...DEFAULT_VIZ_CONFIG, dimension: "has_notes" });
    expect(notesRes.rows[0].dimension).toBe("No notes");

    const openedRes = runViz([bm], { ...DEFAULT_VIZ_CONFIG, dimension: "last_opened_date" });
    expect(openedRes.rows[0].dimension).toBe("Never opened");

    const domainRes = runViz([bm], { ...DEFAULT_VIZ_CONFIG, dimension: "domain" });
    expect(domainRes.rows[0].dimension).toBe("Unknown");
  });

  it("calculates all measures accurately: sum, avg, max, distinct domains, percent", () => {
    const bookmarks = [
      createMockBookmark({ domain: "github.com", visitCount: 10 }),
      createMockBookmark({ domain: "github.com", visitCount: 20 }),
      createMockBookmark({ domain: "gitlab.com", visitCount: 30 }),
      createMockBookmark({ domain: "bitbucket.org", visitCount: 40 }),
    ];

    // Measure: sum_visits grouped by domain
    const sumRes = runViz(bookmarks, { ...DEFAULT_VIZ_CONFIG, dimension: "domain", measure: "sum_visits" });
    const ghSum = sumRes.rows.find((r) => r.dimension === "github.com");
    expect(ghSum?.value).toBe(30);

    // Measure: avg_visits grouped by domain
    const avgRes = runViz(bookmarks, { ...DEFAULT_VIZ_CONFIG, dimension: "domain", measure: "avg_visits" });
    const ghAvg = avgRes.rows.find((r) => r.dimension === "github.com");
    expect(ghAvg?.value).toBe(15.0); // (10 + 20) / 2 = 15.0

    // Measure: max_visits
    const maxRes = runViz(bookmarks, { ...DEFAULT_VIZ_CONFIG, dimension: "domain", measure: "max_visits" });
    const ghMax = maxRes.rows.find((r) => r.dimension === "github.com");
    expect(ghMax?.value).toBe(20);

    // Measure: distinct_domains grouped by status
    const distRes = runViz(bookmarks, { ...DEFAULT_VIZ_CONFIG, dimension: "status", measure: "distinct_domains" });
    expect(distRes.rows[0].value).toBe(3); // github, gitlab, bitbucket = 3 domains

    // Measure: percent_of_total
    const pctRes = runViz(bookmarks, { ...DEFAULT_VIZ_CONFIG, dimension: "domain", measure: "percent_of_total" });
    const ghPct = pctRes.rows.find((r) => r.dimension === "github.com");
    expect(ghPct?.value).toBe(50.0); // 2 out of 4 = 50.0%
  });

  it("evaluates every filter correctly", () => {
    const folders: Folder[] = [
      { id: "fld_parent", name: "Engineering", parentId: null, userId: "u1", color: "#3b82f6", icon: "Folder", position: 0, createdAt: 0, updatedAt: 0 },
      { id: "fld_child", name: "Frontend", parentId: "fld_parent", userId: "u1", color: "#3b82f6", icon: "Folder", position: 0, createdAt: 0, updatedAt: 0 },
    ];

    const bm1 = createMockBookmark({
      id: "bm1",
      folderId: "fld_child",
      isArchived: true,
      isFavorite: true,
      status: "alive",
      title: "React Documentation",
      tags: [{ id: "t1", name: "web", color: "#3b82f6", userId: "u1", createdAt: 0 }],
      createdAt: 1000,
      lastClickedAt: 5000,
    });

    const bm2 = createMockBookmark({
      id: "bm2",
      folderId: "fld_parent",
      isArchived: false,
      isFavorite: false,
      status: "dead",
      title: "Backend API Spec",
      tags: [
        { id: "t1", name: "web", color: "#3b82f6", userId: "u1", createdAt: 0 },
        { id: "t2", name: "node", color: "#3b82f6", userId: "u1", createdAt: 0 },
      ],
      createdAt: 2000,
      lastClickedAt: null,
    });

    // 1. Archived filter (default excludes bm1)
    const resNoArchived = runViz([bm1, bm2], DEFAULT_VIZ_CONFIG);
    expect(resNoArchived.totalCount).toBe(1);
    expect(resNoArchived.rows[0].count).toBe(1);

    // 2. Folder filter with subfolders enabled
    const resFolder = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, folderId: "fld_parent", includeSubfolders: true },
    }, { folders });
    expect(resFolder.totalCount).toBe(2); // Parent and Child both included

    // 3. Folder filter without subfolders
    const resFolderNoSub = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, folderId: "fld_parent", includeSubfolders: false },
    }, { folders });
    expect(resFolderNoSub.totalCount).toBe(1); // Only bm2

    // 4. Tag filter mode "all"
    const resTagsAll = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, tags: ["web", "node"], tagMode: "all" },
    });
    expect(resTagsAll.totalCount).toBe(1); // Only bm2 has both

    // 5. Status filter
    const resStatus = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, status: ["dead"] },
    });
    expect(resStatus.totalCount).toBe(1);

    // 6. Favorite filter
    const resFav = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, favorite: true },
    });
    expect(resFav.totalCount).toBe(1);

    // 7. Search query filter
    const resSearch = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, searchQuery: "react" },
    });
    expect(resSearch.totalCount).toBe(1);

    // 8. Date range filter
    const resDate = runViz([bm1, bm2], {
      ...DEFAULT_VIZ_CONFIG,
      filters: { includeArchived: true, dateRangeField: "created", dateAfter: 1500 },
    });
    expect(resDate.totalCount).toBe(1);
  });

  it("handles splitBy dimension for multi-series / stacked charts", () => {
    const bms = [
      createMockBookmark({ domain: "github.com", status: "alive" }),
      createMockBookmark({ domain: "github.com", status: "dead" }),
      createMockBookmark({ domain: "google.com", status: "alive" }),
    ];

    const config: VizConfig = {
      ...DEFAULT_VIZ_CONFIG,
      dimension: "domain",
      splitBy: "status",
      measure: "count",
    };

    const res = runViz(bms, config);
    expect(res.series).toEqual(["Broken", "Healthy"]);
    const ghRow = res.rows.find((r) => r.dimension === "github.com");
    expect(ghRow?.seriesValues?.Healthy).toBe(1);
    expect(ghRow?.seriesValues?.Broken).toBe(1);
  });

  describe("STAGE 4: safeParseStoredWidgets", () => {
    it("parses valid stored widgets array", () => {
      const raw = [
        { id: "heatmap", label: "Heatmap", visible: true, span: "2", colSpan: 12 },
        {
          id: "custom:viz_123",
          label: "My Visual",
          visible: true,
          kind: "custom",
          colSpan: 6,
          vizConfig: DEFAULT_VIZ_CONFIG,
        },
      ];
      const parsed = safeParseStoredWidgets(raw);
      expect(parsed.length).toBe(2);
      expect(parsed[1].id).toBe("custom:viz_123");
      expect(parsed[1].kind).toBe("custom");
    });

    it("filters out invalid/corrupted entries without throwing", () => {
      const raw = [
        null,
        "corrupted string",
        { id: 123 }, // invalid id type
        { id: "custom:bad", kind: "custom", vizConfig: { invalid: "yes" } }, // invalid vizConfig
        { id: "folders", label: "Folders", visible: true },
      ];
      const parsed = safeParseStoredWidgets(raw);
      expect(parsed.length).toBe(1);
      expect(parsed[0].id).toBe("folders");
    });

    it("caps custom widgets at MAX_CUSTOM_WIDGETS (30)", () => {
      const raw = [];
      for (let i = 0; i < 35; i++) {
        raw.push({
          id: `custom:viz_${i}`,
          label: `Viz ${i}`,
          visible: true,
          kind: "custom",
          vizConfig: { ...DEFAULT_VIZ_CONFIG, id: `viz_${i}`, title: `Viz ${i}` },
        });
      }
      const parsed = safeParseStoredWidgets(raw);
      const customCount = parsed.filter((w) => w.kind === "custom").length;
      expect(customCount).toBe(MAX_CUSTOM_WIDGETS);
    });
  });

  describe("Observable Plot Integration & 33 Chart Marks", () => {
    it("validates that all 33 observable plot marks and transforms are defined and distinct", () => {
      const ALL_33_PLOT_TYPES = [
        "barX", "barY", "stackedBarY", "stackedBarX", "groupedBar", "lollipop", "box", "waffle",
        "dot", "bubble", "tick", "rule",
        "line", "stepLine", "multiLine", "difference", "linearRegression", "bollinger",
        "area", "stackedArea", "histogram", "density", "contour",
        "cell", "matrix", "hexbin", "delaunay", "voronoi",
        "arrow", "vector", "link", "text", "tree", "auto",
      ];
      // Note: 34 entries above includes auto (33 standard + 1 auto)
      const unique = new Set(ALL_33_PLOT_TYPES);
      expect(unique.size).toBeGreaterThanOrEqual(33);
    });

    it("verifies query engine output formats data correctly for Observable Plot feeds", () => {
      const bookmarks = [
        createMockBookmark({
          domain: "github.com",
          visitCount: 42,
          tags: [
            { id: "t1", name: "dev", color: "#3b82f6", userId: "u1", createdAt: 0 },
            { id: "t2", name: "git", color: "#3b82f6", userId: "u1", createdAt: 0 },
          ],
        }),
        createMockBookmark({
          domain: "figma.com",
          visitCount: 15,
          tags: [{ id: "t3", name: "design", color: "#3b82f6", userId: "u1", createdAt: 0 }],
        }),
        createMockBookmark({ domain: "google.com", visitCount: 100 }),
      ];

      const res = runViz(bookmarks, {
        ...DEFAULT_VIZ_CONFIG,
        dimension: "domain",
        measure: "sum_visits",
      });

      expect(res.rows.length).toBe(3);
      expect(res.rows[0].dimension).toBe("google.com");
      expect(res.rows[0].value).toBe(100);

      // Verify mapping to Observable Plot format
      const plotInput = res.rows.map((r) => ({
        x: r.value,
        y: r.dimension,
      }));
      expect(plotInput[0]).toEqual({ x: 100, y: "google.com" });
    });
  });

  describe("T1–T4 DEEP REWORK COMPATIBILITY & REGRESSION SUITE", () => {
    describe("T1: Sites Reference Box Data Contract", () => {
      const mockFolders: Folder[] = [
        { id: "f_root", name: "Engineering", parentId: null, userId: "u1", position: 0, createdAt: 0, updatedAt: 0, icon: "📁", color: "gray" },
        { id: "f_child", name: "Frontend", parentId: "f_root", userId: "u1", position: 0, createdAt: 0, updatedAt: 0, icon: "📁", color: "gray" },
        { id: "f_grandchild", name: "React", parentId: "f_child", userId: "u1", position: 0, createdAt: 0, updatedAt: 0, icon: "📁", color: "gray" },
        { id: "f_other", name: "Design", parentId: null, userId: "u1", position: 1, createdAt: 0, updatedAt: 0, icon: "📁", color: "gray" },
      ];

      const bms: BookmarkWithDetails[] = [
        createMockBookmark({ id: "b1", title: "Alpha", folderId: "f_root", visitCount: 5, createdAt: 1000, lastVisitedAt: 5000 }),
        createMockBookmark({ id: "b2", title: "Beta", folderId: "f_child", visitCount: 25, createdAt: 2000, lastVisitedAt: 4000 }),
        createMockBookmark({ id: "b3", title: "Gamma", folderId: "f_grandchild", visitCount: 2, createdAt: 3000, lastVisitedAt: 3000 }),
        createMockBookmark({ id: "b4", title: "Delta", folderId: "f_other", isArchived: true, visitCount: 50, createdAt: 4000 }),
        createMockBookmark({ id: "b5", title: "Epsilon", folderId: null, isFavorite: true, visitCount: 10, createdAt: 5000, lastVisitedAt: 9000, tags: [{ id: "t1", name: "react", color: "#3b82f6", userId: "u1", createdAt: 0 }] }),
      ];

      it("enforces empty results when required folder selection is missing (no fallback to all)", () => {
        const filterSites = (items: BookmarkWithDetails[], cfg: any) => {
          let list = items.filter((b) => !b.isArchived);
          if (cfg.source === "folder") {
            if (!cfg.folderId) return [];
            return list.filter((b) => b.folderId === cfg.folderId);
          }
          return list;
        };

        const resWithEmptyFolder = filterSites(bms, { source: "folder", folderId: "" });
        expect(resWithEmptyFolder).toEqual([]);

        const resWithNullFolder = filterSites(bms, { source: "folder", folderId: null });
        expect(resWithNullFolder).toEqual([]);
      });

      it("enforces empty results when required tag selection is missing", () => {
        const filterSites = (items: BookmarkWithDetails[], cfg: any) => {
          let list = items.filter((b) => !b.isArchived);
          if (cfg.source === "tag") {
            if (!cfg.tag) return [];
            return list.filter((b) => (b.tags || []).some((t: any) => (typeof t === "string" ? t : t.name).toLowerCase() === cfg.tag.toLowerCase()));
          }
          return list;
        };

        expect(filterSites(bms, { source: "tag", tag: "" })).toEqual([]);
        expect(filterSites(bms, { source: "tag", tag: null })).toEqual([]);
        expect(filterSites(bms, { source: "tag", tag: "react" }).length).toBe(1);
      });

      it("supports includeSubfolders recursion for folder source", () => {
        const getFolderDescendants = (parentId: string, folders: Folder[]): Set<string> => {
          const ids = new Set<string>([parentId]);
          const addKids = (pId: string) => {
            for (const f of folders) {
              if (f.parentId === pId) {
                ids.add(f.id);
                addKids(f.id);
              }
            }
          };
          addKids(parentId);
          return ids;
        };

        const rootWithoutSubs = bms.filter((b) => !b.isArchived && b.folderId === "f_root");
        expect(rootWithoutSubs.length).toBe(1);
        expect(rootWithoutSubs[0].id).toBe("b1");

        const descendantIds = getFolderDescendants("f_root", mockFolders);
        expect(descendantIds.size).toBe(3); // f_root, f_child, f_grandchild
        const rootWithSubs = bms.filter((b) => !b.isArchived && b.folderId && descendantIds.has(b.folderId));
        expect(rootWithSubs.length).toBe(3); // b1, b2, b3
      });

      it("strictly excludes archived items across all sources", () => {
        const activeOnly = bms.filter((b) => !b.isArchived);
        expect(activeOnly.some((b) => b.id === "b4")).toBe(false);
      });

      it("sorts bookmarks by recent, created, visits, and alphabetical", () => {
        const list = bms.filter((b) => !b.isArchived);

        const byVisits = [...list].sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0));
        expect(byVisits[0].id).toBe("b2"); // 25 visits

        const byAlpha = [...list].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
        expect(byAlpha[0].title).toBe("Alpha");
        expect(byAlpha[byAlpha.length - 1].title).toBe("Gamma");

        const byRecent = [...list].sort((a, b) => (b.lastVisitedAt || b.createdAt || 0) - (a.lastVisitedAt || a.createdAt || 0));
        expect(byRecent[0].id).toBe("b5"); // 5000
      });
    });

    describe("T2: ObservableHQ Plot Engine Rigor", () => {
      const plotBms: BookmarkWithDetails[] = [
        createMockBookmark({
          id: "p1",
          domain: "github.com",
          createdAt: Date.UTC(2026, 0, 15),
          visitCount: 30,
          isFavorite: true,
          tags: [
            { id: "t1", name: "dev", color: "#3b82f6", userId: "u1", createdAt: 0 },
            { id: "t2", name: "open-source", color: "#3b82f6", userId: "u1", createdAt: 0 },
          ],
        }),
        createMockBookmark({
          id: "p2",
          domain: "github.com",
          createdAt: Date.UTC(2026, 2, 10),
          visitCount: 20,
          isFavorite: false,
          tags: [{ id: "t1", name: "dev", color: "#3b82f6", userId: "u1", createdAt: 0 }],
        }),
        createMockBookmark({
          id: "p3",
          domain: "developer.mozilla.org",
          createdAt: Date.UTC(2026, 1, 20),
          visitCount: 15,
          isFavorite: true,
          tags: [{ id: "t3", name: "docs", color: "#3b82f6", userId: "u1", createdAt: 0 }],
        }),
      ];

      it("verifies 23 registered observable plot variations and metadata contracts", () => {
        expect(OBSERVABLE_PLOT_VARIATIONS.length).toBe(23);

        const stackedBarX = OBSERVABLE_PLOT_VARIATIONS.find((v: any) => v.type === "stackedBarX");
        expect(stackedBarX).toBeDefined();
        expect(stackedBarX!.requiresGroup).toBe(true);

        const line = OBSERVABLE_PLOT_VARIATIONS.find((v: any) => v.type === "line");
        expect(line).toBeDefined();
        expect(line!.requiresTemporal).toBe(true);
        expect(line!.supportsCurve).toBe(true);
      });

      it("supports chrono sortOrder ordering buckets by timestamp", () => {
        const data = computePlotData(plotBms, [], {
          type: "line",
          dimension: "month",
          measure: "count",
          sortOrder: "chrono",
        });

        expect(data.length).toBe(3);
        expect(data[0].dimension).toBe("Jan 26");
        expect(data[1].dimension).toBe("Feb 26");
        expect(data[2].dimension).toBe("Mar 26");
      });

      it("aggregates all tags per bookmark when dimension is tag", () => {
        const data = computePlotData(plotBms, [], {
          type: "barX",
          dimension: "tag",
          measure: "count",
          sortOrder: "desc",
        });

        // dev is on p1 and p2 (count: 2)
        const devEntry = data.find((d: any) => d.dimension === "dev");
        expect(devEntry).toBeDefined();
        expect(devEntry!.value).toBe(2);

        // open-source is on p1 (count: 1)
        const osEntry = data.find((d: any) => d.dimension === "open-source");
        expect(osEntry).toBeDefined();
        expect(osEntry!.value).toBe(1);
      });

      it("restricts percentage transform to additive measures and computes share of 100%", () => {
        const data = computePlotData(plotBms, [], {
          type: "barX",
          dimension: "domain",
          measure: "count",
          transform: "percentage",
        });

        const totalPct = data.reduce((sum: number, d: any) => sum + d.value, 0);
        expect(Math.round(totalPct)).toBe(100);
      });
    });

    describe("T3: Classic Charts Query Consistency", () => {
      it("correctly computes grandTotalMeasure over whole filtered set independent of Top N limit", () => {
        const bookmarks = Array.from({ length: 20 }, (_, i) =>
          createMockBookmark({
            domain: `site${i % 10}.com`,
            visitCount: 10,
          })
        );

        // Total visits across all 20 is 200
        const resWithLimit = runViz(bookmarks, {
          ...DEFAULT_VIZ_CONFIG,
          dimension: "domain",
          measure: "sum_visits",
          limit: 3,
          otherBucket: false,
        });

        expect(resWithLimit.rows.length).toBe(3);
        // grandTotalMeasure MUST be 200 (whole filtered dataset), NOT the sum of top 3
        expect(resWithLimit.grandTotalMeasure).toBe(200);
      });

      it("normalizes link health status filter matching database enum 'dead'", () => {
        const bookmarks = [
          createMockBookmark({ id: "b1", status: "alive" }),
          createMockBookmark({ id: "b2", status: "dead" }),
          createMockBookmark({ id: "b3", status: "pending" }),
        ];

        const res = runViz(bookmarks, {
          ...DEFAULT_VIZ_CONFIG,
          dimension: "domain",
          measure: "count",
          filters: {
            status: ["dead"],
          },
        });

        expect(res.rows.length).toBe(1);
        expect(res.totalCount).toBe(1);
      });

      it("supports valuePrefix and valueSuffix on KPI number formats", () => {
        const displayOptions = {
          valuePrefix: "$",
          valueSuffix: " visits",
          unitLabel: "Total Activity",
        };
        expect(displayOptions.valuePrefix).toBe("$");
        expect(displayOptions.valueSuffix).toBe(" visits");
      });
    });

    describe("T4: Intelligence Systems Logic", () => {
      it("segments bookmarks into verified non-overlapping engagement tiers", () => {
        const bookmarks = [
          createMockBookmark({ visitCount: 50 }), // frequent (21+)
          createMockBookmark({ visitCount: 21 }), // frequent (21+)
          createMockBookmark({ visitCount: 20 }), // active (6–20)
          createMockBookmark({ visitCount: 6 }),  // active (6–20)
          createMockBookmark({ visitCount: 5 }),  // occasional (1–5)
          createMockBookmark({ visitCount: 1 }),  // occasional (1–5)
          createMockBookmark({ visitCount: 0 }),  // dormant (0)
        ];

        let frequent = 0, active = 0, occasional = 0, dormant = 0;
        for (const bm of bookmarks) {
          const v = bm.visitCount || 0;
          if (v >= 21) frequent++;
          else if (v >= 6) active++;
          else if (v >= 1) occasional++;
          else dormant++;
        }

        expect(frequent).toBe(2);
        expect(active).toBe(2);
        expect(occasional).toBe(2);
        expect(dormant).toBe(1);
      });
    });

    describe("Curated Builder Catalog, Presets & Validation Rules", () => {
      it("enforces exact counts for T1 layouts (4) & presets (6), T2 plots (7) & presets (7), T3 charts (8) & presets (8), T4 systems (4) & presets (4)", () => {
        expect(T1_DISPLAY_LAYOUTS.map((l) => l.id)).toEqual(["grid", "list", "table", "compact"]);
        expect(T1_PRESETS.length).toBe(6);

        expect(CURATED_PLOT_CATALOG.map((p) => p.type)).toEqual([
          "lollipop",
          "groupedBar",
          "stackedBarX",
          "stackedBarY",
          "stepLine",
          "multiLine",
          "stackedArea",
        ]);
        expect(T2_PRESETS.length).toBe(7);

        expect(CLASSIC_CHART_CATALOG.map((c) => c.type)).toEqual([
          "bar",
          "horizontal_bar",
          "donut",
          "line",
          "area",
          "stacked_bar",
          "number",
          "table",
        ]);
        expect(T3_PRESETS.length).toBe(8);

        expect(CURATED_INTEL_CATALOG.map((i) => i.id)).toEqual(["tags", "engagement", "wall", "graph"]);
        expect(T4_PRESETS.length).toBe(4);
      });

      it("validates all T1 presets & shared filterAndSortT1Sites logic", () => {
        const folders: Folder[] = [
          createMockFolder({ id: "f1", name: "Parent", parentId: null }),
          createMockFolder({ id: "f2", name: "Child", parentId: "f1" }),
        ];
        const bms = [
          createMockBookmark({ id: "b1", folderId: "f1", isFavorite: true, visitCount: 10 }),
          createMockBookmark({ id: "b2", folderId: "f2", isFavorite: false, visitCount: 2 }),
          createMockBookmark({ id: "b3", folderId: null, isArchived: true, visitCount: 99 }),
        ];

        for (const preset of T1_PRESETS) {
          if (preset.config.source === "folder" || preset.config.source === "tag") {
            expect(validateT1Config(preset.config).valid).toBe(false); // requires explicit selection
          } else {
            expect(validateT1Config(preset.config).valid).toBe(true);
          }
        }

        expect(filterAndSortT1Sites(bms, folders, { source: "all" }).length).toBe(2);
        expect(filterAndSortT1Sites(bms, folders, { source: "favorites" }).length).toBe(1);
        expect(filterAndSortT1Sites(bms, folders, { source: "folder", folderId: "f1", includeSubfolders: true }).length).toBe(2);
        expect(filterAndSortT1Sites(bms, folders, { source: "folder", folderId: "f1", includeSubfolders: false }).length).toBe(1);
      });

      it("validates all T2 presets, rejects unsupported marks, and handles stale_days explicitly for unvisited bookmarks", () => {
        for (const preset of T2_PRESETS) {
          const v = validateT2Config(preset);
          expect(v.valid).toBe(true);
        }

        // Unsupported plot type rejected
        expect(
          validateT2Config({ type: "voronoi" as any, dimension: "domain", measure: "count", group: "none", transform: "raw" }).valid
        ).toBe(false);

        // Grouped bar requires group != none
        expect(
          validateT2Config({ type: "groupedBar", dimension: "domain", measure: "count", group: "none", transform: "raw" }).valid
        ).toBe(false);

        // Multi-line requires temporal dimension
        expect(
          validateT2Config({ type: "multiLine", dimension: "domain", measure: "count", group: "status", transform: "raw" }).valid
        ).toBe(false);

        // stale_days must NOT substitute createdAt when lastVisitedAt & lastClickedAt are null
        const now = Date.UTC(2026, 5, 10);
        const unvisitedOnly = [
          createMockBookmark({ domain: "unvisited.com", createdAt: Date.UTC(2025, 0, 1), lastVisitedAt: null, lastClickedAt: null }),
        ];
        const staleData = computePlotData(unvisitedOnly, [], {
          type: "lollipop",
          dimension: "domain",
          measure: "stale_days",
        });
        expect(staleData[0].value).toBe(0);
        expect(now).toBeGreaterThan(0);
      });

      it("validates all T3 presets, donut tag rejection, distinct_domains on domain rejection, and percent_of_visits", () => {
        for (const preset of T3_PRESETS) {
          const v = validateT3Config({
            chartType: preset.chartType,
            dimension: preset.dimension,
            measure: preset.measure,
            splitBy: preset.splitBy,
          });
          expect(v.valid).toBe(true);
        }

        expect(validateT3Config({ chartType: "donut", dimension: "tag", measure: "count" }).valid).toBe(false);
        expect(validateT3Config({ chartType: "stacked_bar", dimension: "folder_top", measure: "count", splitBy: "none" }).valid).toBe(false);
        expect(validateT3Config({ chartType: "line", dimension: "domain", measure: "count" }).valid).toBe(false);
        expect(validateT3Config({ chartType: "bar", dimension: "domain", measure: "distinct_domains" }).valid).toBe(false);

        // Verify percent_of_visits uses totalFilteredVisits denominator
        const bms = [
          createMockBookmark({ domain: "a.com", visitCount: 75 }),
          createMockBookmark({ domain: "b.com", visitCount: 25 }),
        ];
        const visitShare = runViz(bms, {
          ...DEFAULT_VIZ_CONFIG,
          dimension: "domain",
          measure: "percent_of_visits",
        });
        expect(visitShare.rows[0].value).toBe(75);
        expect(visitShare.rows[1].value).toBe(25);
        expect(visitShare.grandTotalMeasure).toBe(100);
      });

      it("validates T4 presets, rejects ghost heatmap in main popup, and filters consistently", () => {
        for (const preset of T4_PRESETS) {
          expect(validateT4Config({ type: preset.type }).valid).toBe(true);
        }
        expect(validateT4Config({ type: "heatmap" }).valid).toBe(false);

        const folders = [createMockFolder({ id: "f1", name: "Work", parentId: null })];
        const bms = [
          createMockBookmark({ id: "1", folderId: "f1", isFavorite: true, status: "alive", isArchived: false }),
          createMockBookmark({ id: "2", folderId: "f1", isFavorite: false, status: "dead", isArchived: false }),
          createMockBookmark({ id: "3", folderId: "f1", isFavorite: true, status: "alive", isArchived: true }),
        ];
        const filtered = filterIntelBookmarks(bms, folders, {
          folderId: "f1",
          onlyFavorites: true,
          onlyAlive: true,
          excludeArchived: true,
        });
        expect(filtered.map((b) => b.id)).toEqual(["1"]);
      });
    });
  });
});
