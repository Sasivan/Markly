"use client";

import * as React from "react";
import { UniversalColorPicker } from "@/components/ui/universal-color-picker";
import { UniversalIconPicker } from "@/components/ui/universal-icon-picker";
import { DEFAULT_ACCENT_COLOR } from "@/lib/theme/palettes";
import { STORAGE_KEYS, getStorageString, setStorageString } from "@/lib/storage";

export function ThemeAccentPicker() {
  const [accentColor, setAccentColor] = React.useState<string>(DEFAULT_ACCENT_COLOR);
  const [iconCollection, setIconCollection] = React.useState<string>("layers");

  React.useEffect(() => {
    const savedColor = getStorageString(STORAGE_KEYS.accentColor);
    const legacyAccent = getStorageString(STORAGE_KEYS.accent);
    if (savedColor) {
      setAccentColor(savedColor);
      document.documentElement.style.setProperty("--primary", savedColor);
      document.documentElement.style.setProperty("--ring", savedColor);
    } else if (legacyAccent) {
      document.documentElement.setAttribute("data-accent", legacyAccent);
    }

    const savedIcon = getStorageString(STORAGE_KEYS.iconCollectionChoice);
    if (savedIcon) {
      setIconCollection(savedIcon);
    }
  }, []);

  const handleColorChange = (hex: string) => {
    setAccentColor(hex);
    try {
      document.documentElement.style.setProperty("--primary", hex);
      document.documentElement.style.setProperty("--ring", hex);
      setStorageString(STORAGE_KEYS.accentColor, hex);
      window.dispatchEvent(new CustomEvent("markly-accent-changed", { detail: { color: hex } }));
    } catch {}
  };

  const handleIconChange = (iconName: string) => {
    setIconCollection(iconName);
    setStorageString(STORAGE_KEYS.iconCollectionChoice, iconName);
    window.dispatchEvent(new CustomEvent("markly-icon-collection-changed", { detail: { icon: iconName } }));
  };

  return (
    <div className="flex items-center gap-1">
      {/* Universal Theme Color Picker (Header Location) */}
      <UniversalColorPicker
        color={accentColor}
        onChange={handleColorChange}
        label="Theme Accent Color (Palettes, Gradients & Custom HSL)"
        contextKey="top_accent"
      />

      {/* Universal Icon Collection Picker (Header Location) */}
      <UniversalIconPicker
        icon={iconCollection}
        color={accentColor}
        onChange={handleIconChange}
        label="Icon Collection & Universal Glyphs"
        contextKey="top_icon"
      />
    </div>
  );
}
