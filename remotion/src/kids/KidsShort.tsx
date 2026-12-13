// "Count the Balloons with Momo" — original kids' short (YouTube Shorts, 1080x1920, 32 s loop).
// Own character (Momo), own song (tools/make_kids_song.py), no words spoken -> works for kids worldwide.
import React from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const KFPS = 30;
const BEAT = 0.5; // 120 BPM, must match tools/make_kids_song.py
const fr = (beats: number) => Math.round(beats * BEAT * KFPS);
export const KIDS_FRAMES = fr(64);

const fredoka = "FredokaLocal";
{
  const h = delayRender("fredoka");
  const face = new FontFace(fredoka, `url(${staticFile("fonts/Fredoka.ttf")})`, { weight: "300 700" });
  face.load().then((ff) => { document.fonts.add(ff); continueRender(h); }).catch(() => continueRender(h));
}

const BALLOONS = [
  { color: "#FF4D4D", dark: "#C62828", word: "RED" },
  { color: "#FF9F1C", dark: "#D9770B", word: "ORANGE" },
  { color: "#FFD93D", dark: "#D4A90F", word: "YELLOW" },
  { color: "#5CCB5F", dark: "#2E8B36", word: "GREEN" },
  { color: "#3FA9F5", dark: "#1B6FB5", word: "BLUE" },
];
const NUM_WORDS = ["ONE", "TWO", "THREE", "FOUR", "FIVE"];
const startBeat = (k: number) => 8 + k * 8; // balloon k inflates here
const RECAP = 48;
const AWAY = 56;

// row slots near the top (inside the YouTube/TikTok safe zone: x 60..940, y >= 220)
const slotX = (k: number) => 140 + k * 170;
const SLOT_Y = 520;
const CENTER = { x: 500, y: 860 };

const outline = (px: number, c = "#3B2A5A") => ({ WebkitTextStroke: `${px}px ${c}`, paintOrder: "stroke fill" as const });

// ---------- background ----------
const Sky: React.FC<{ frame: number }> = ({ frame }) => {
  const sunRot = Math.sin(frame / 25) * 6;
  const cloud = (x0: number, y: number, s: number, speed: number) => {
    const x = ((x0 + frame * speed) % 1400) - 200;
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx="0" cy="0" rx="90" ry="50" fill="#fff" />
        <ellipse cx="70" cy="-20" rx="70" ry="55" fill="#fff" />
        <ellipse cx="-60" cy="10" rx="60" ry="40" fill="#fff" />
        <ellipse cx="130" cy="10" rx="55" ry="38" fill="#fff" />
      </g>
    );
  };
  return (
    <svg width="1080" height="1920" style={{ position: "absolute" }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FD3FF" />
          <stop offset="0.7" stopColor="#CDEFFF" />
        </linearGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#sky)" />
      {/* sun with a friendly face */}
      <g transform={`translate(150 175) rotate(${sunRot}) scale(0.7)`}>
        {Array.from({ length: 12 }).map((_, i) => (
          <rect key={i} x="-10" y="-150" width="20" height="45" rx="10" fill="#FFC93C" transform={`rotate(${i * 30})`} />
        ))}
        <circle r="95" fill="#FFD84D" />
        <circle cx="-30" cy="-12" r="9" fill="#5A3E2B" />
        <circle cx="30" cy="-12" r="9" fill="#5A3E2B" />
        <path d="M -30 25 Q 0 50 30 25" stroke="#5A3E2B" strokeWidth="7" fill="none" strokeLinecap="round" />
        <circle cx="-55" cy="18" r="12" fill="#FF9E80" opacity="0.6" />
        <circle cx="55" cy="18" r="12" fill="#FF9E80" opacity="0.6" />
      </g>
      {cloud(100, 330, 0.9, 0.6)}
      {cloud(800, 720, 0.7, 0.4)}
      {cloud(450, 1040, 0.6, 0.8)}
      {/* hills */}
      <path d="M -50 1500 Q 250 1300 600 1480 T 1150 1420 L 1150 1920 L -50 1920 Z" fill="#8EDB6A" />
      <path d="M -50 1600 Q 350 1470 700 1590 T 1150 1560 L 1150 1920 L -50 1920 Z" fill="#6CC24A" />
      {/* flowers that sway */}
      {[120, 330, 560, 760, 980].map((x, i) => {
        const sway = Math.sin(frame / 12 + i) * 6;
        const c = BALLOONS[i].color;
        return (
          <g key={i} transform={`translate(${x} ${1640 + (i % 2) * 60}) rotate(${sway})`}>
            <path d="M 0 0 L 0 -60" stroke="#3E8E2F" strokeWidth="8" strokeLinecap="round" />
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 18} cy={-70 + Math.sin((a * Math.PI) / 180) * 18} r="14" fill={c} />
            ))}
            <circle cx="0" cy="-70" r="11" fill="#FFF3B0" />
          </g>
        );
      })}
    </svg>
  );
};

// ---------- Momo: a round, fluffy sky-blue friend (original design) ----------
const Momo: React.FC<{ frame: number; x: number; y: number; scale?: number; cheer?: number; look?: number }> = ({ frame, x, y, scale = 1, cheer = 0, look = 0 }) => {
  const beatPhase = (frame % fr(1)) / fr(1);
  const bounce = Math.abs(Math.sin(beatPhase * Math.PI)) * 18 * (1 + cheer);
  const squash = 1 + Math.sin(beatPhase * Math.PI * 2) * 0.03;
  const blink = frame % 90 > 84 ? 0.15 : 1;
  const mouthOpen = cheer > 0.3 ? 1 : 0.35 + 0.35 * Math.abs(Math.sin(beatPhase * Math.PI));
  const arm = -20 - cheer * 110 + Math.sin(frame / 5) * 10 * (1 + cheer);
  return (
    <svg width="420" height="460" viewBox="-210 -260 420 460" style={{ position: "absolute", left: x - 210 * scale, top: y - 260 * scale - bounce, transform: `scale(${scale})`, transformOrigin: "0 0", overflow: "visible" }}>
      <ellipse cx="0" cy="185" rx={120 - bounce} ry="16" fill="#000" opacity="0.13" />
      <g transform={`scale(${2 - squash} ${squash})`}>
        {/* feet */}
        <ellipse cx="-60" cy="160" rx="48" ry="26" fill="#2C8FD6" />
        <ellipse cx="60" cy="160" rx="48" ry="26" fill="#2C8FD6" />
        {/* arms */}
        <g transform={`translate(-150 40) rotate(${arm})`}>
          <rect x="-24" y="-18" width="80" height="40" rx="20" fill="#4FB3F6" transform="rotate(180 16 2)" />
        </g>
        <g transform={`translate(150 40) rotate(${-arm})`}>
          <rect x="-24" y="-18" width="80" height="40" rx="20" fill="#4FB3F6" />
        </g>
        {/* ears / tufts */}
        <circle cx="-95" cy="-130" r="38" fill="#4FB3F6" />
        <circle cx="95" cy="-130" r="38" fill="#4FB3F6" />
        <circle cx="-95" cy="-130" r="20" fill="#FFB3C7" />
        <circle cx="95" cy="-130" r="20" fill="#FFB3C7" />
        {/* body */}
        <circle cx="0" cy="0" r="165" fill="#4FB3F6" />
        <ellipse cx="0" cy="60" rx="105" ry="85" fill="#BFE6FF" />
        {/* face */}
        <g transform={`translate(${look * 14} 0)`}>
          <ellipse cx="-55" cy="-45" rx="30" ry={36 * blink} fill="#fff" />
          <ellipse cx="55" cy="-45" rx="30" ry={36 * blink} fill="#fff" />
          {blink > 0.5 && (
            <>
              <circle cx={-52 + look * 6} cy="-40" r="19" fill="#2B1D3F" />
              <circle cx={58 + look * 6} cy="-40" r="19" fill="#2B1D3F" />
              <circle cx={-46 + look * 6} cy="-48" r="7" fill="#fff" />
              <circle cx={64 + look * 6} cy="-48" r="7" fill="#fff" />
            </>
          )}
          <circle cx="-100" cy="5" r="20" fill="#FF8FB1" opacity="0.7" />
          <circle cx="100" cy="5" r="20" fill="#FF8FB1" opacity="0.7" />
          <path d={`M -38 5 Q 0 ${10 + 55 * mouthOpen} 38 5 Z`} fill="#7A2E4A" />
          <ellipse cx="0" cy={8 + 30 * mouthOpen} rx="16" ry={6 * mouthOpen + 1} fill="#FF7A9C" />
        </g>
        {/* tiny sprout on top */}
        <path d="M 0 -165 Q 5 -205 -10 -225" stroke="#3E8E2F" strokeWidth="8" fill="none" strokeLinecap="round" />
        <ellipse cx="-28" cy="-228" rx="22" ry="12" fill="#6CC24A" transform="rotate(-25 -28 -228)" />
        <ellipse cx="10" cy="-232" rx="22" ry="12" fill="#8EDB6A" transform="rotate(20 10 -232)" />
      </g>
    </svg>
  );
};

// ---------- balloon ----------
const Balloon: React.FC<{ k: number; x: number; y: number; s: number; frame: number; face?: boolean }> = ({ k, x, y, s, frame, face }) => {
  const b = BALLOONS[k];
  const sway = Math.sin(frame / 14 + k) * 4;
  const w = 150;
  return (
    <svg width="300" height="560" viewBox="-150 -200 300 560" style={{ position: "absolute", left: x - 150, top: y - 200, transform: `scale(${s}) rotate(${sway}deg)`, transformOrigin: "150px 200px", overflow: "visible" }}>
      <path d={`M 0 ${w + 30} q 30 50 0 100 q -30 50 0 100`} stroke="#6B5B7B" strokeWidth="5" fill="none" />
      <ellipse cx="0" cy="0" rx={w * 0.85} ry={w} fill={b.color} stroke={b.dark} strokeWidth="6" />
      <path d={`M -14 ${w - 4} L 14 ${w - 4} L 0 ${w + 30} Z`} fill={b.dark} />
      <ellipse cx="-50" cy="-60" rx="22" ry="44" fill="#fff" opacity="0.55" transform="rotate(25 -50 -60)" />
      {face && (
        <g>
          <circle cx="-35" cy="-5" r="11" fill="#3B2A5A" />
          <circle cx="35" cy="-5" r="11" fill="#3B2A5A" />
          <path d="M -28 30 Q 0 55 28 30" stroke="#3B2A5A" strokeWidth="8" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};

// big bouncy text
const Pop: React.FC<{ frame: number; at: number; children: React.ReactNode; y: number; size: number; color: string; dur?: number }> = ({ frame, at, children, y, size, color, dur }) => {
  const { fps } = useVideoConfig();
  if (frame < at || (dur !== undefined && frame > at + dur)) return null;
  const s = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 160 } });
  const out = dur !== undefined ? interpolate(frame, [at + dur - 6, at + dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  return (
    <div style={{ position: "absolute", left: 60, width: 880, top: y, textAlign: "center", transform: `scale(${s * out})`, fontFamily: fredoka, fontWeight: 700, fontSize: size, color, lineHeight: 1, ...outline(size / 7), textShadow: "0 10px 0 rgba(59,42,90,0.25)" }}>
      {children}
    </div>
  );
};

const Sparkles: React.FC<{ frame: number; at: number; x: number; y: number; color: string }> = ({ frame, at, x, y, color }) => {
  const t = frame - at;
  if (t < 0 || t > 20) return null;
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", left: 0, top: 0 }}>
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const r = 40 + t * 14;
        return <circle key={i} cx={x + Math.cos(a) * r} cy={y + Math.sin(a) * r} r={Math.max(0, 14 - t * 0.6)} fill={i % 2 ? color : "#fff"} />;
      })}
    </svg>
  );
};

const sfx = (name: string, beat: number, vol = 0.5) => (
  <Sequence key={`${name}${beat}`} from={fr(beat)} durationInFrames={fr(4)}>
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} />
  </Sequence>
);

export const KidsShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = frame / fr(1);

  // title (frame 0 already has text)
  const titleOut = interpolate(frame, [fr(7), fr(8)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const titleIn = frame === 0 ? 1 : spring({ frame, fps, config: { damping: 10 } });

  // Momo moves to the side while the balloons are counted, cheers in the recap
  const momoX = interpolate(beat, [6, 8, AWAY - 2, AWAY], [500, 760, 760, 500], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const momoY = interpolate(beat, [6, 8], [1180, 1290], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const momoS = interpolate(beat, [6, 8], [1, 0.75], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cheer = beat >= RECAP + 6 ? 1 : beat >= RECAP ? 0.4 : 0;

  const balloons = BALLOONS.map((_, k) => {
    const s0 = startBeat(k);
    if (beat < s0) return null;
    const lf = frame - fr(s0);
    const inflate = spring({ frame: lf, fps, config: { damping: 7, stiffness: 120 } });
    // move from the centre to its row slot when the next balloon starts (or at the recap for the last one)
    const moveAt = fr(s0 + 7);
    const m = spring({ frame: frame - moveAt, fps, config: { damping: 14 } });
    let x = interpolate(m, [0, 1], [CENTER.x, slotX(k)]);
    let y = interpolate(m, [0, 1], [CENTER.y, SLOT_Y]);
    let s = interpolate(m, [0, 1], [1.35 * inflate, 0.5]);
    // recap: each one hops on its count
    const hopAt = fr(RECAP + k);
    if (frame >= hopAt) {
      const h = spring({ frame: frame - hopAt, fps, config: { damping: 8 } });
      s = 0.5 + 0.18 * Math.sin(Math.min(1, h) * Math.PI) + 0.1 * Math.min(1, h);
    }
    // fly away
    if (beat >= AWAY) {
      const fly = interpolate(frame, [fr(AWAY + k * 0.4), fr(AWAY + 5 + k * 0.4)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      y -= fly * 900;
      x += Math.sin(fly * 6 + k) * 40 * fly;
    }
    return <Balloon key={k} k={k} x={x} y={y} s={s} frame={frame} face={beat >= RECAP} />;
  });

  // current number + colour word
  const labels = BALLOONS.map((b, k) => {
    const s0 = startBeat(k);
    return (
      <React.Fragment key={k}>
        <Pop frame={frame} at={fr(s0 + 4)} dur={fr(3)} y={CENTER.y - 150} size={260} color="#fff">{k + 1}</Pop>
        <Pop frame={frame} at={fr(s0 + 1)} dur={fr(6.5)} y={290} size={150} color={b.color}>{b.word}</Pop>
        <Sparkles frame={frame} at={fr(s0 + 4)} x={CENTER.x} y={CENTER.y} color={b.color} />
      </React.Fragment>
    );
  });

  // recap counter "1 2 3 4 5"
  const recap = beat >= RECAP && beat < AWAY && (
    <div style={{ position: "absolute", left: 60, width: 880, top: 790, display: "flex", justifyContent: "center", gap: 26 }}>
      {BALLOONS.map((b, k) => {
        const at = fr(RECAP + k);
        if (frame < at) return <div key={k} style={{ width: 130 }} />;
        const s = spring({ frame: frame - at, fps, config: { damping: 8 } });
        return (
          <div key={k} style={{ width: 130, textAlign: "center", transform: `scale(${s})`, fontFamily: fredoka, fontWeight: 700, fontSize: 170, color: b.color, ...outline(22) }}>
            {k + 1}
          </div>
        );
      })}
    </div>
  );

  // progress dots (which balloon we are on) — small, top of the safe zone
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Sky frame={frame} />
      <Momo frame={frame} x={momoX} y={momoY} scale={momoS} cheer={cheer} look={beat >= 8 && beat < RECAP ? -1 : 0} />
      {balloons}
      {labels}
      {recap}
      <Pop frame={frame} at={fr(RECAP + 6)} dur={fr(2)} y={270} size={170} color="#FFD93D">YAY!</Pop>
      <Pop frame={frame} at={fr(AWAY + 1)} y={820} size={110} color="#fff">BYE-BYE<br />BALLOONS!</Pop>
      {titleOut > 0 && (
        <div style={{ position: "absolute", left: 60, width: 880, top: 300, textAlign: "center", transform: `scale(${titleIn * titleOut}) rotate(${Math.sin(frame / 8) * 2}deg)`, fontFamily: fredoka, fontWeight: 700, lineHeight: 1 }}>
          <div style={{ fontSize: 100, color: "#fff", ...outline(16) }}>LET'S COUNT</div>
          <div style={{ fontSize: 150, color: "#FFD93D", ...outline(22), marginTop: 10 }}>BALLOONS!</div>
          <div style={{ fontSize: 80, marginTop: 30, letterSpacing: 10 }}>
            {BALLOONS.map((b, k) => (
              <span key={k} style={{ color: b.color, ...outline(12) }}>{k + 1} </span>
            ))}
          </div>
        </div>
      )}

      <Audio src={staticFile("kids/song.wav")} volume={0.9} />
      {BALLOONS.map((_, k) => sfx(k % 2 ? "pop2" : "pop", startBeat(k), 0.35))}
      {BALLOONS.map((_, k) => sfx("sparkle", startBeat(k) + 4, 0.18))}
      {sfx("whoosh", 6, 0.3)}
      {sfx("chime", RECAP + 6, 0.25)}
      {sfx("whoosh_fast", AWAY, 0.3)}
    </AbsoluteFill>
  );
};

// thumbnail / cover
export const KidsCover: React.FC = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Sky frame={0} />
    {BALLOONS.map((_, k) => (
      <Balloon key={k} k={k} x={slotX(k)} y={SLOT_Y + 230 + (k % 2) * 60} s={0.62} frame={0} face />
    ))}
    <Momo frame={6} x={540} y={1300} scale={0.95} cheer={1} />
    <div style={{ position: "absolute", left: 60, width: 880, top: 240, textAlign: "center", fontFamily: fredoka, fontWeight: 700, lineHeight: 1 }}>
      <div style={{ fontSize: 110, color: "#fff", ...outline(16) }}>LET'S COUNT</div>
      <div style={{ fontSize: 160, color: "#FFD93D", ...outline(22) }}>BALLOONS!</div>
    </div>
  </AbsoluteFill>
);
