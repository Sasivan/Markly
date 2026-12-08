import * as React from "react";
import type { WidgetColSpan } from "./home-layout-modal";

export type WidgetViewMode = "grid" | "list" | "compact" | "table" | "cards";
export const UNIVERSAL_BOX_VIEWS: WidgetViewMode[] = ["cards", "grid", "list", "table", "compact"];
export type WidgetItemLimit = number | "all" | "auto";
export type CardCoverStyle = "thumbnail" | "icon" | "monogram";
export type BoxResizeDirection =
  | "width"
  | "height"
  | "both"
  | "e"
  | "w"
  | "s"
  | "n"
  | "se"
  | "sw"
  | "ne"
  | "nw";

export function getDomainGradient(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 45) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 42%, 20%) 0%, hsl(${h2}, 52%, 11%) 100%)`;
}

export interface WidgetBoxContextType {
  colSpan: WidgetColSpan;
  rowSpan: number;
  boxHeight: number | null;
  cardCoverStyle?: CardCoverStyle;
  setCardCoverStyle?: (style: CardCoverStyle) => void;
}

export const WidgetBoxContext = React.createContext<WidgetBoxContextType>({
  colSpan: 6,
  rowSpan: 1,
  boxHeight: null,
  cardCoverStyle: "thumbnail",
});
