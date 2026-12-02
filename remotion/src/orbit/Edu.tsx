import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { C, F, Galaxy, Label, Mono, Stars, Wide } from "./kit";

// Education posts (ORB-023…027): what ORBIT shows in the data. Real ORBIT screens with no coin name or ticker
// and blurred wallets (tools/orbit/edu_capture.cjs). No emoji, no price calls.
type Panel = { img: string; label: string; note?: string; h?: number; w?: number; tone?: "ok" | "warn" | "bad"; fit?: boolean };
export type EduProps = { code: string; kicker: string; title: string; points: string[]; panels: Panel[]; foot?: string };

const toneCol = (t?: Panel["tone"]) => (t === "ok" ? C.up : t === "bad" ? C.down : t === "warn" ? C.gold : C.ink2);

const Shell: React.FC<{ children: React.ReactNode; code: string }> = ({ children, code }) => {
  const { width } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: C.void }}>
      <Stars density={0.9} k={width / 1400} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 10% 0%, rgba(140,120,255,0.12), rgba(0,0,0,0) 55%)" }} />
      <div style={{ position: "absolute", left: 64, right: 64, top: 40, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 84, height: 52, position: "relative" }}>
            <div style={{ position: "absolute", left: -8, top: -22 }}>
              <Galaxy size={96} t={420} glow={1.1} sat={2.5} />
            </div>
          </div>
          <Wide size={24} track={0.42} style={{ textAlign: "left", paddingLeft: 0 }}>Orbit</Wide>
        </div>
        <Label size={12} color={C.faint}>{code}</Label>
      </div>
      {children}
      <div style={{ position: "absolute", left: 64, right: 64, bottom: 34, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Mono size={24} color={C.ink}>orbitonsol.com</Mono>
          <Label size={13} color={C.gold}>Pro free for 7 days</Label>
        </div>
        <Label size={10} color={C.faint}>Data, not a signal · not financial advice</Label>
      </div>
    </AbsoluteFill>
  );
};

const Shot: React.FC<Panel> = ({ img, label, note, h = 600, w = 400, tone, fit }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 12, width: w }}>
    <Label size={14} color={toneCol(tone)}>{label}</Label>
    <div style={{ width: w, height: h, borderRadius: 16, overflow: "hidden", position: "relative", border: "1px solid rgba(255,255,255,0.16)", background: "#05060a", boxShadow: "0 30px 90px rgba(0,0,0,0.8), 0 0 60px rgba(140,120,255,0.10)" }}>
      <Img src={staticFile(`orbit/edu/${img}.png`)} style={{ width: "100%", display: "block" }} />
      {!fit && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 60, background: "linear-gradient(rgba(5,6,10,0), rgba(5,6,10,0.95))" }} />}
    </div>
    {note && <div style={{ fontFamily: F.thin, fontSize: 17, color: C.ink2, lineHeight: 1.35 }}>{note}</div>}
  </div>
);

export const XEdu: React.FC<EduProps> = ({ code, kicker, title, points, panels, foot }) => (
  <Shell code={code}>
    <div style={{ position: "absolute", left: 64, top: 130, width: 560 }}>
      <Label size={15} color={C.gold}>{kicker}</Label>
      <div style={{ fontFamily: F.thin, fontWeight: 300, fontSize: 54, lineHeight: 1.1, color: C.ink, marginTop: 14 }}>{title}</div>
      <div style={{ marginTop: 30, display: "grid", gap: 16 }}>
        {points.map((p, i) => (
          <div key={p} style={{ display: "flex", gap: 16, alignItems: "baseline" }}>
            <span style={{ fontFamily: F.mono, fontSize: 18, color: C.gold, width: 26, flex: "none" }}>{String(i + 1).padStart(2, "0")}</span>
            <span style={{ fontFamily: F.thin, fontWeight: 400, fontSize: 23, color: C.ink, lineHeight: 1.35 }}>{p}</span>
          </div>
        ))}
      </div>
      {foot && <div style={{ marginTop: 28, fontFamily: F.thin, fontSize: 17, color: C.faint, lineHeight: 1.4 }}>{foot}</div>}
    </div>
    <div style={{ position: "absolute", right: 64, top: 120, display: "flex", gap: 28, alignItems: "flex-start" }}>
      {panels.map((p) => (
        <Shot key={p.img} {...p} />
      ))}
    </div>
  </Shell>
);

/** Poll graphic: which data check first */
export const XPoll: React.FC<{ code: string; question: string; options: [string, string][] }> = ({ code, question, options }) => (
  <Shell code={code}>
    <div style={{ position: "absolute", left: 64, right: 64, top: 140, textAlign: "center" }}>
      <Label size={16} color={C.gold} style={{ textAlign: "center" }}>Poll · 24 hours</Label>
      <div style={{ fontFamily: F.thin, fontWeight: 300, fontSize: 62, lineHeight: 1.12, color: C.ink, marginTop: 16 }}>{question}</div>
    </div>
    <div style={{ position: "absolute", left: 150, right: 150, top: 380, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26 }}>
      {options.map(([a, b], i) => (
        <div key={a} style={{ display: "flex", gap: 24, alignItems: "center", padding: "30px 34px", borderRadius: 22, border: "1px solid rgba(255,255,255,0.16)", background: "rgba(10,11,18,0.88)" }}>
          <span style={{ fontFamily: F.mono, fontSize: 40, color: C.gold, width: 52 }}>{String.fromCharCode(65 + i)}</span>
          <div>
            <div style={{ fontFamily: F.thin, fontWeight: 500, fontSize: 36, color: C.ink }}>{a}</div>
            <div style={{ fontFamily: F.thin, fontSize: 20, color: C.ink2, marginTop: 6 }}>{b}</div>
          </div>
        </div>
      ))}
    </div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 760, textAlign: "center", fontFamily: F.thin, fontSize: 22, color: C.ink2 }}>
      Reply or vote. We'll walk through how that check shows up in the data.
    </div>
  </Shell>
);
