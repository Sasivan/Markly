import type { VizConfig } from "@/lib/viz";
import type { ObservablePlotConfig } from "@/components/viz/observable-plot-view";
import type { UniversalVisualConfig } from "@/components/viz/builder-types";

export type HomeWidgetKey =
  | "heatmap"
  | "scratchpad"
  | "folders"
  | "recent"
  | "favorites"
  | "unsorted"
  | "spectrum"
  | "analytics"
  | "analytics_velocity"
  | "analytics_radar"
  | "analytics_tags"
  | "analytics_domains"
  | "tags"
  | (string & {});

export type HomeWidgetKind = "builtin" | "custom" | "studio";
export type WidgetColSpan = 2 | 3 | 4 | 6 | 8 | 9 | 12;

export type HomeSiteConfig = NonNullable<UniversalVisualConfig["siteConfig"]> & {
  sort?: "recent" | "created" | "visits" | "title" | "alpha";
};

export type HomePlotConfig = NonNullable<UniversalVisualConfig["plotConfig"]> &
  Partial<ObservablePlotConfig>;

export type HomeVizConfig = VizConfig & {
  kind?: string;
  category?: string;
  siteConfig?: HomeSiteConfig;
  plotConfig?: HomePlotConfig;
  intelConfig?: UniversalVisualConfig["intelConfig"];
};

export interface HomeWidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  kind?: HomeWidgetKind;
  vizConfig?: HomeVizConfig;
  span?: "1" | "2";
  colSpan?: WidgetColSpan;
  rowSpan?: 1 | 2;
  icon?: string;
  color?: string;
  category?: string;
  siteConfig?: HomeSiteConfig;
  plotConfig?: HomePlotConfig;
  chartConfig?: VizConfig;
  intelConfig?: UniversalVisualConfig["intelConfig"];
}

export const DEFAULT_HOME_WIDGETS: HomeWidgetConfig[] = [
  { id: "heatmap", label: "365-Day Activity Heatmap", visible: true, span: "2", colSpan: 12 },
  { id: "scratchpad", label: "Quick Scratchpad", visible: true, span: "1", colSpan: 6 },
  { id: "folders", label: "Quick Access Folders", visible: true, span: "1", colSpan: 6 },
  { id: "recent", label: "Recently Visited Sites", visible: true, span: "1", colSpan: 6 },
  { id: "favorites", label: "Starred Favorites", visible: true, span: "1", colSpan: 6 },
  { id: "unsorted", label: "Inbox / Unsorted Bookmarks", visible: true, span: "1", colSpan: 6 },
  { id: "tags", label: "Workspace Topics & Tags", visible: true, span: "1", colSpan: 6 },
  { id: "spectrum", label: "Inactivity Dot Spectrum", visible: true, span: "2", colSpan: 12 },
  { id: "analytics_velocity", label: "Activity Velocity Momentum", visible: true, span: "2", colSpan: 12 },
  { id: "analytics_domains", label: "Top Web Ecosystems", visible: true, span: "1", colSpan: 4 },
  { id: "analytics_radar", label: "Category Fingerprint Radar", visible: true, span: "1", colSpan: 4 },
  { id: "analytics_tags", label: "Tag Distribution Donut", visible: true, span: "1", colSpan: 4 },
];
