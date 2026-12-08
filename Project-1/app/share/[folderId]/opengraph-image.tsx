import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function ShareOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#1c1917",
          color: "#fafaf9",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              background: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            M
          </div>
          <span style={{ fontSize: "28px", fontWeight: 600, letterSpacing: "-0.02em" }}>
            Markly
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span
            style={{
              fontSize: "20px",
              color: "#a8a29e",
              letterSpacing: "0.08em",
            }}
          >
            Shared Bookmark Collection
          </span>
          <span style={{ fontSize: "54px", fontWeight: 700, lineHeight: 1.15 }}>
            Curated Links & Knowledge
          </span>
        </div>

        <div style={{ fontSize: "22px", color: "#d6d3d1" }}>
          Open read-only collection view or save directly into your workspace
        </div>
      </div>
    ),
    { ...size }
  );
}
