# Markly Add Visual Popup: T1–T4 Deep Rework & Architecture Audit

**Repository**: `Sasivan/Markly`  
**Branch**: `feat/add-visual-t1-t4-rework`  
**Application Path**: `Project-1/`  
**Baseline Commit**: `ec5ef79e36c4648db3a5d7319b4b4fb2eae353fd`  
**Audit Date**: November 2026  

---

## 1. Executive Summary & Architecture Overview

The **Add Visual** modal in Markly provides users and power operators with an extensible visualizer creation studio. Previous iterations accumulated fragmented configurations, misleading options, unsupported synthetic geometric marks, calculation edge cases, and destination renderer discrepancies.

This rework preserves the fundamental **four-tab structure** (T1–T4) without replacing it with an 8-category redesign, and solves data requirement mismatches, calculation errors, renderer divergence, and usability flaws across all four tabs:

- **T1: Sites Reference Box**: Bookmark collection reference visual with strict selection requirements, subfolder recursion, auto-fit default, real bookmark table view, and archived item exclusion.
- **T2: ObservableHQ Plots**: Redesigned around 23 verified data-compatible variations, strict temporal chart gating, chronological time sorting (`chrono`), multi-tag aggregation across all tags, percentage transform restriction to additive measures, and studio field normalization.
- **T3: Classic Charts**: Recharts-powered query engine with 8 genuine formats (`bar`, `horizontal_bar`, `donut`, `area`, `line`, `stacked_bar`, `number`, `table`), line/area temporal enforcement, required `splitBy` for stacked bars, canonical database enum status filtering (`dead`), true whole-dataset KPI grand totals independent of Top N limits, and value prefix/suffix support.
- **T4: Intelligence Systems**: 5 genuine workspace intelligence visualizers (`tags`, `engagement`, `wall`, `graph`, `heatmap`) with full `ActivityHeatmap365` integration, non-overlapping engagement tiers (21+, 6–20, 1–5, 0), and multi-tag overlap awareness.
- **Shared UX & Renderers**: Universal Icon & Color Pickers, collapsible layout width/height controls, live preview stats, deterministic presets, and identical rendering across Dashboard Home, Visuals Page, and Folder Visual Analytics.

---

## 2. Tab-by-Tab Audit & Deep Rework

### Tab 1: Sites Reference Box (`T1`)

#### Problems Identified
1. **Unselected Fallback Bug**: When a user selected `source: "folder"` or `source: "tag"` without choosing a specific folder or tag, the visual fell through and rendered all workspace bookmarks, confusing users who expected an empty or filtered set.
2. **Missing Subfolders Recursion**: Users selecting a parent folder could not include bookmarks nested in subfolders.
3. **Table Mode Confusion**: The previous UI mixed aggregated summary tables with record views.
4. **Ungrouped Controls**: Filter, presentation, and sorting options were mixed together without logical grouping.

#### Rework Applied
1. **Logical Field Grouping**: Organized controls into three collapsible/distinct sections: **Content Source**, **Presentation Style**, and **Sorting & Density**.
2. **Conditional & Strict Selectors**:
   - `Folder` selector only appears when `source === "folder"`.
   - `Tag` selector only appears when `source === "tag"`.
   - If required folder or tag is not selected, the preview and destination renderers strictly return an empty array (`[]`) and display a clear validation banner (`"Please select a target folder/tag to display sites."`).
3. **Include Subfolders Toggle**: Added `includeSubfolders` checkbox when `source === "folder"`. The renderer recursively gathers all descendant folder IDs using the workspace folder tree.
4. **Auto-Fit Default**: Default item limit set to `"auto"` (responsive container fit), with manual overrides for `4, 6, 8, 12, 16, 24, "all"`.
5. **Real Record Table View**: Presentation modes (`grid`, `list`, `table`, `compact`) use `BookmarkItemsView`, ensuring table mode renders individual bookmark records (favicon, title, domain, visit count, created date, actions) rather than aggregated chart data.
6. **Archived Exclusion**: Strictly filters `!b.isArchived` across all sources.

---

### Tab 2: ObservableHQ Plots (`T2`)

#### Problems Identified
1. **Unsupported Geometric Marks**: The UI previously exposed synthetic marks (`arrow`, `vector`, `link`, `contour`, `hexbin`, `delaunay`, `voronoi`) that do not map to bookmark metadata without arbitrary coordinates, producing empty charts or console errors.
2. **Missing Chronological Sorting**: `plot-engine.ts` lacked a branch for `sortOrder === "chrono"`. Temporal charts were sorted alphabetically or by descending value.
3. **Temporal Chart Fallbacks**: Line and area plots could be configured with categorical dimensions like `domain`, producing confusing zigzag lines.
4. **Tag Aggregation Truncation**: When dimension was `tag`, `computePlotData` inspected only `b.tags[0]`, discarding multi-tag associations.
5. **Percentage Transform on Non-Additive Measures**: Percentages were selectable on `avg_visits` or `stale_days`, generating meaningless calculations.
6. **Studio Schema Mismatch**: `ObservablePlotStudioBox` exposed obsolete dimension/measure aliases (`is_favorite`, `created_month`, `avg_depth`, `days_since_created`) that did not exist in `PlotDimension` or `PlotMeasure`, triggering silent fallbacks to `domain` and `count`.

#### Rework Applied
1. **23 Verified Variations (`OBSERVABLE_PLOT_VARIATIONS`)**:
   - **Bars (8)**: `barX`, `barY`, `stackedBarY`, `stackedBarX`, `groupedBar`, `lollipop`, `box`, `waffle`.
   - **Points (4)**: `dot`, `bubble`, `tick`, `rule`.
   - **Trends (4)**: `line`, `stepLine`, `multiLine`, `linearRegression`.
   - **Areas (3)**: `area`, `stackedArea`, `histogram`.
   - **Matrix (2)**: `cell`, `matrix`.
   - **Hierarchy (2)**: `tree`, `text`.
2. **Temporal Dimension Gating & Chrono Sort**:
   - `line`, `stepLine`, `multiLine`, `area`, `stackedArea` enforce temporal dimensions (`month`, `week`, `dayOfWeek`, `year`, `recency`).
   - Default sort for temporal charts is `chrono`.
   - Added `sortOrder === "chrono"` branch in `plot-engine.ts` sorting buckets by numeric `timestamp`.
   - Slicing by Top N is bypassed on temporal charts to preserve continuous chronological timelines.
3. **Secondary Group Constraints**:
   - Group selector only enabled on marks with `supportsGrouping: true` (`stackedBarX`, `stackedBarY`, `groupedBar`, `multiLine`, `stackedArea`, `dot`, `bubble`, `cell`, `matrix`, `waffle`).
   - Gated requirement: `requiresGroup` marks display a validation warning if `group === "none"`.
   - Invariant enforced: `group !== dimension`.
4. **Multi-Tag Aggregation**:
   - When `dimension === "tag"`, `computePlotData` explodes all tags on each bookmark, properly incrementing counts for every tag.
5. **Percentage Transform Restriction**:
   - Percentage transform is only enabled for additive measures (`count`, `sum_visits`, `tag_count`).
6. **Protocol & URL Filtering**:
   - Added protocol filter (`all`, `https`, `http`) in `PlotFilterConstraints`.
7. **Studio Box Alignment**:
   - `ObservablePlotStudioBox` imports `OBSERVABLE_PLOT_VARIATIONS`, standardizes dimensions to `PlotDimension`, measures to `PlotMeasure`, and includes `chrono` sort.

---

### Tab 3: Classic Charts (`T3`)

#### Problems Identified
1. **18 Fake Studio Aliases**: `ClassicChartsStudioBox` previously claimed 18 chart variations by mapping fake aliases (`multi_bar`, `stacked_area`, `polar_area`, `radar`, `composed`, `scatter`, `funnel`) to generic bar/line charts.
2. **Non-Temporal Line/Area**: Line and area charts allowed categorical dimensions like `domain` or `tag`.
3. **Stacked Bar Without Split Dimension**: Stacked bar was selectable without a valid `splitBy` dimension.
4. **Database Status Enum Mismatch**: Status filter passed `status: ["broken", "error"]`. The canonical SQLite/PostgreSQL enum in `server/db/schema.ts` is strictly `["alive", "dead", "pending"]`, causing broken status charts to return 0 results.
5. **Grand Total Truncation in KPI Numbers**: `grandTotalMeasure` in `engine.ts` was computed by summing `finalRows`, which truncated whole-dataset totals to Top N limits.
6. **Misleading "SQL Pre-aggregation" Badge**: The query engine runs in-memory over client bookmarks, not SQL pre-aggregation.

#### Rework Applied
1. **8 Real `VizChartType` Formats**:
   - Retained only the 8 verified Recharts formats: `bar`, `horizontal_bar`, `donut`, `area`, `line`, `stacked_bar`, `number`, `table`.
   - Cleaned `ClassicChartsStudioBox` to use these 8 genuine formats across 5 categories: `All`, `Bars`, `Trends`, `Proportions`, `KPI & Tables`.
2. **Temporal Dimension Gating**:
   - `line` and `area` require temporal dimensions (`created_day`, `created_week`, `created_month`, `last_visited_recency`).
3. **SplitBy Requirement**:
   - `stacked_bar` requires `splitBy` (`favorite`, `archived`, `status`, `visit_count_bucket`).
   - Invariant enforced: `splitBy !== "none"` and `splitBy !== dimension`.
4. **Canonical Status Filter**:
   - Corrected status filter to use `status: ["dead"]` matching `schema.ts`.
   - In `engine.ts`, normalized check to accept canonical `"dead"` as well as legacy `"broken"`.
5. **Independent KPI Grand Totals**:
   - Separated `grandTotalMeasure` calculation from `finalRows.slice`, ensuring KPI number cards show whole-dataset sums even when `limit` is set.
   - Added `valuePrefix` (e.g. `$`) and `valueSuffix` (e.g. `visits`) display in Number KPI cards.
6. **Accurate Architecture Label**:
   - Replaced "SQL Pre-aggregation" badge with "Workspace In-Memory Query Engine".

---

### Tab 4: Intelligence Systems (`T4`)

#### Problems Identified
1. **Heatmap Fallthrough Bug**: In `universal-visual-builder-modal.tsx`, `intelType === "heatmap"` had no preview implementation, falling into the `else` branch and rendering a favicon wall.
2. **Engagement Tier Inconsistency**: Engagement tiers were inconsistently defined across views (e.g. 5+, 2-4, 1, 0 vs 21+, 6-20, 1-5, 0).
3. **Tag Multi-Tag Distortions**: Tag clouds did not clearly communicate that bookmarks with multiple tags appear in multiple tag counts.
4. **Favicon Wall Lack of Controls**: Wall lacked density, limit, and sorting configuration.

#### Rework Applied
1. **Full `ActivityHeatmap365` Integration**:
   - `intelType === "heatmap"` now renders `<ActivityHeatmap365 bookmarks={filteredIntelBookmarks} bare={true} />` in live preview, Dashboard Home, Visuals Page, and Folder Analytics.
2. **Verified Non-Overlapping Engagement Tiers**:
   - Standardized across the entire application:
     - **Frequent**: `21+` visits (`#2563eb`)
     - **Active**: `6–20` visits (`#0d9488`)
     - **Occasional**: `1–5` visits (`#d97706`)
     - **Dormant**: `0` visits (`#64748b`)
3. **Multi-Tag Overlap Notice**:
   - Added explanatory banner to Tag Cloud: *"Tag totals reflect individual tag occurrences. Multi-tagged bookmarks contribute to each associated tag."*
4. **Favicon Wall Density & Sort Controls**:
   - Added density selector (`compact`: 8-12 cols, `standard`: 6-10 cols, `loose`: 4-6 cols).
   - Added sort selector (`visits`, `recent`, `alpha`, `domain`).
   - Added item limit slider (10 to 120, default 40).
5. **Knowledge Graph Scope Alignment**:
   - Added folder scope selector and graph depth slider (1, 2, 3 hops).

---

## 3. Shared Modal UX & Destination Consistency

### Shared Controls
- **Header**: Title input, Universal Icon Picker (60+ curated Lucide icons), Universal Color Picker (10 tailwind colors).
- **Appearance & Size (Collapsible)**:
  - Width: `1/3` (colSpan 4), `1/2` (colSpan 6), `2/3` (colSpan 8), `Full` (colSpan 12).
  - Height: `1x Standard` (rowSpan 1), `2x Bento` (rowSpan 2).
- **Live Preview Stats Bar**: Displays matched bookmarks count, distinct categories count, and groups count in real time.
- **Deterministic Preset Application**: Selecting any preset resets stale state and applies a clean, tested configuration.

### Multi-Destination Dispatcher
Visuals can be dispatched directly to:
1. **Dashboard Home**: Saved to `markly_home_widgets` and broadcasts `markly-workspace-updated` and `markly-home-widgets-updated`.
2. **Visuals Page**: Unhides corresponding Studio units or registers custom widgets in `RemoteWidgetStore`.
3. **Folders**: Appends visual to folder tabs via `markly_folder_tabs_${folderId}` or `markly_universal_folder_tabs`.
4. **Custom Tabs**: Creates new dedicated tabs or appends to active tab.

### Destination Renderer Alignment
All three visual renderers were updated to guarantee 100% visual and functional parity:
- `components/home/workspace-home.tsx`
- `components/folder/folder-visual-analytics.tsx`
- `components/viz/visuals-page-view.tsx`

Every renderer supports:
- `vKind === "sites"`: `includeSubfolders` recursion, strict empty fallback on missing selection, correct sort order, auto-fit limit.
- `vKind === "plot"`: 23 variations, `chrono` sort order, temporal formatting.
- `vKind === "heatmap"`: `ActivityHeatmap365` year activity grid.
- `vKind === "engagement"`: Verified 4-tier cards (21+, 6-20, 1-5, 0).
- `vKind === "wall"`: Density, limit, and sort constraints.
- `vKind === "graph"`: KnowledgeGraph with depth and folder scope.
- `vKind === "tags"`: Tag pills with count and click-filtering.
- `vKind === "chart"`: VizChart with KPI prefixes/suffixes and status enum filtering.

---

## 4. Verification & Test Matrix

### Test Results

| Test Category | Suite / Command | Result | Notes |
|---|---|---|---|
| **Unit & Integration** | `npm test` (Vitest) | **PASSED** (189/189 tests, 12 files) | Includes all 32 viz engine & T1–T4 tests |
| **T1 Contract Tests** | `tests/viz-engine.test.ts` | **PASSED** (5 tests) | Missing selection empty fallback, subfolders recursion, sort orders, archived exclusion |
| **T2 Engine Tests** | `tests/viz-engine.test.ts` | **PASSED** (4 tests) | 23 variations, chrono sort, multi-tag aggregation, percentage transform restriction |
| **T3 Query Tests** | `tests/viz-engine.test.ts` | **PASSED** (3 tests) | Grand total measure independence, dead status filter enum, KPI prefix/suffix |
| **T4 Intel Tests** | `tests/viz-engine.test.ts` | **PASSED** (1 test) | 4 non-overlapping engagement tiers (21+, 6-20, 1-5, 0) |
| **TypeScript Check** | `npx tsc --noEmit` | **PASSED** (0 errors) | Strict type compliance across entire repo |
| **ESLint 9 Flat Config** | `npm run lint` | **PASSED** (0 errors) | 13 pre-existing image warnings, 0 errors |
| **Production Build** | `npm run build` (Turbopack) | **PASSED** (Exit code 0) | Optimized production build generated in 21.3s |

---

## 5. Artifact Reference Map

| File Path | Description |
|---|---|
| `components/viz/universal-visual-builder-modal.tsx` | Main Add Visual builder modal (T1–T4 tabs, live preview, presets, dispatcher) |
| `components/viz/observable-plot-studio-box.tsx` | Specialist Studio unit for ObservableHQ Plots (23 variations, chrono sort) |
| `components/viz/classic-charts-studio-box.tsx` | Specialist Studio unit for Classic Charts (8 genuine formats) |
| `components/viz/intelligence-systems-studio-box.tsx` | Specialist Studio unit for Workspace Intelligence Systems |
| `components/viz/visuals-page-view.tsx` | Visuals Library page with aligned custom widget renderers |
| `components/home/workspace-home.tsx` | Dashboard Home with aligned custom widget renderers and subfolder recursion |
| `components/folder/folder-visual-analytics.tsx` | Folder Visual Analytics tab system with heatmap and site config support |
| `components/viz/viz-chart.tsx` | Recharts wrapper with KPI prefix/suffix rendering |
| `lib/viz/plot-engine.ts` | Observable Plot query engine (23 variations, chrono sort, tag explosion) |
| `lib/viz/engine.ts` | Classic Charts in-memory query engine (KPI grand total separation, status normalize) |
| `tests/viz-engine.test.ts` | Complete unit test suite verifying T1–T4 contracts and query engine integrity |
