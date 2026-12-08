import { z } from "zod";

export * from "@/lib/api/schemas";

export const modalFormatSchema = z.enum(["vertical", "horizontal"]);
export type ModalFormat = z.infer<typeof modalFormatSchema>;

export const modalResizeDirectionSchema = z.enum([
  "right",
  "left",
  "bottom",
  "top",
  "corner",
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
]);
export type ModalResizeDirection = z.infer<typeof modalResizeDirectionSchema>;

export const visualChartTypeSchema = z.enum([
  "kpi",
  "bar",
  "donut",
  "line",
  "area",
  "scatter",
  "heatmap",
  "bubble",
  "timeline",
  "funnel",
  "stacked",
  "histogram",
  "gauge",
  "radar",
  "treemap",
  "tagcloud",
  "calendar",
  "table",
  "list",
  "recent",
  "favorites",
]);
export type VisualChartTypeSchema = z.infer<typeof visualChartTypeSchema>;

export const bookmarkPayloadSchema = z.object({
  title: z.string().trim().min(1).max(300),
  url: z.string().trim().url().max(2048),
  description: z.string().max(4000).optional().nullable(),
  folderId: z.string().optional().nullable(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).optional(),
});
export type BookmarkPayload = z.infer<typeof bookmarkPayloadSchema>;

export const folderPayloadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
  parentId: z.string().optional().nullable(),
  icon: z.string().max(80).optional(),
  color: z.string().max(40).optional(),
});
export type FolderPayload = z.infer<typeof folderPayloadSchema>;
