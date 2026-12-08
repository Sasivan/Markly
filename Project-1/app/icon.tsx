import { ImageResponse } from "next/og";
import { APP_SHELL_META } from "@/lib/theme/palettes";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 18,
          background: `linear-gradient(135deg, ${APP_SHELL_META.iconGradientStart} 0%, ${APP_SHELL_META.iconGradientEnd} 100%)`,
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: APP_SHELL_META.iconForeground,
          borderRadius: 8,
          fontWeight: 900,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          boxShadow: "inset 0 1px 1px rgba(255,255,255,0.3)",
        }}
      >
        M
      </div>
    ),
    {
      ...size,
    }
  );
}
