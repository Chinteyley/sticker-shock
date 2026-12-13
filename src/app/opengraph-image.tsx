import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Sticker Shock — $29 to $1,827 (+6,200%)";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#06070A",
          color: "#F8FAFC",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              fontSize: "28px",
              fontWeight: 700,
            }}
          >
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #F43F5E, #D946EF)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "22px",
              }}
            >
              $!
            </div>
            <span>Sticker Shock</span>
          </div>
          <div
            style={{
              fontSize: "18px",
              color: "#94A3B8",
              border: "1px solid rgba(255,255,255,0.18)",
              padding: "8px 16px",
              borderRadius: "999px",
            }}
          >
            Factory Primitives · Vercel Board · OpenUI
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "26px", color: "#FDA4AF", fontWeight: 600 }}>
            We changed one line on our pricing page: $29/mo → $29/seat/mo
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "24px" }}>
            <span style={{ fontSize: "84px", fontWeight: 800, color: "#64748B", textDecoration: "line-through" }}>
              $29
            </span>
            <span style={{ fontSize: "64px", color: "#F43F5E" }}>→</span>
            <span style={{ fontSize: "96px", fontWeight: 900, color: "#FFFFFF" }}>$1,827</span>
            <span
              style={{
                fontSize: "42px",
                fontWeight: 800,
                color: "#FDA4AF",
                backgroundColor: "rgba(244,63,94,0.2)",
                border: "2px solid rgba(244,63,94,0.6)",
                padding: "10px 22px",
                borderRadius: "16px",
              }}
            >
              +6,200%
            </span>
          </div>
          <div style={{ fontSize: "24px", color: "#CBD5E1" }}>
            Rehearse pricing migrations across 1,000 accounts with independent invoice auditing &amp; MSA contract gates.
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", color: "#64748B" }}>
          <span>Acme Ops (acct-0042 · 63 seats)</span>
          <span>Sleigh the Backlog · Vercel × Factory × Orion</span>
        </div>
      </div>
    ),
    size,
  );
}
