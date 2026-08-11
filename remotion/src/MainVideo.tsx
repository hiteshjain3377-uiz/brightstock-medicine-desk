import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, staticFile, Img } from "remotion";
import { loadFont as loadDisplay } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadBody } from "@remotion/google-fonts/Inter";
import { Background } from "./components/Background";
import { COLORS, STEPS } from "./theme";

const display = loadDisplay("normal", { weights: ["700", "900"] });
const body = loadBody("normal", { weights: ["400", "500", "600", "700"] });

const INTRO = 75;
const STEP_LEN = 90;
const OUTRO = 75;
export const TOTAL_FRAMES = INTRO + STEPS.length * STEP_LEN + OUTRO;

// ─────────────────────────── INTRO ───────────────────────────
const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const eyebrowY = spring({ frame: frame - 4, fps, config: { damping: 18 } });
  const titleProg = spring({ frame: frame - 14, fps, config: { damping: 22, stiffness: 90 } });
  const subY = spring({ frame: frame - 32, fps, config: { damping: 20 } });
  const lineProg = interpolate(frame, [20, 55], [0, 1], { extrapolateRight: "clamp" });
  const exit = interpolate(frame, [INTRO - 18, INTRO], [1, 0], { extrapolateLeft: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "center", paddingLeft: 120 }}>
        <div
          style={{
            fontFamily: body.fontFamily,
            fontWeight: 600,
            fontSize: 22,
            color: COLORS.primary,
            letterSpacing: 6,
            textTransform: "uppercase",
            transform: `translateY(${interpolate(eyebrowY, [0, 1], [30, 0])}px)`,
            opacity: eyebrowY,
            marginBottom: 18,
          }}
        >
          SALEzy · Quick Guide
        </div>

        <div
          style={{
            fontFamily: display.fontFamily,
            fontWeight: 900,
            fontSize: 130,
            lineHeight: 0.95,
            color: COLORS.ink,
            letterSpacing: -3,
            transform: `translateY(${interpolate(titleProg, [0, 1], [60, 0])}px)`,
            opacity: titleProg,
            maxWidth: 1000,
          }}
        >
          Build your catalog
          <br />
          <span style={{ color: COLORS.primary, fontStyle: "italic" }}>in 5 steps.</span>
        </div>

        <div
          style={{
            width: `${lineProg * 220}px`,
            height: 4,
            background: COLORS.accent,
            marginTop: 32,
            borderRadius: 2,
          }}
        />

        <div
          style={{
            fontFamily: body.fontFamily,
            fontWeight: 500,
            fontSize: 26,
            color: COLORS.inkSoft,
            marginTop: 24,
            transform: `translateY(${interpolate(subY, [0, 1], [20, 0])}px)`,
            opacity: subY,
          }}
        >
          From empty dashboard to live QR catalog — under a minute.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ─────────────────────────── STEP CARD ───────────────────────────
const StepScene: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = STEPS[index];

  const cardIn = spring({ frame, fps, config: { damping: 22, stiffness: 110 } });
  const numIn = spring({ frame: frame - 6, fps, config: { damping: 14 } });
  const titleIn = spring({ frame: frame - 14, fps, config: { damping: 20 } });
  const subIn = spring({ frame: frame - 22, fps, config: { damping: 20 } });
  const imgIn = spring({ frame: frame - 18, fps, config: { damping: 22, stiffness: 90 } });
  const exit = interpolate(frame, [STEP_LEN - 14, STEP_LEN], [1, 0], { extrapolateLeft: "clamp" });

  // Subtle parallax drift on image
  const drift = Math.sin(frame / 25) * 8;

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: 80, gap: 70 }}>
        {/* Left text column */}
        <div style={{ flex: 1, maxWidth: 480 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "10px 20px",
              borderRadius: 999,
              background: step.color + "15",
              border: `1.5px solid ${step.color}40`,
              transform: `scale(${numIn})`,
              opacity: numIn,
              marginBottom: 28,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: step.color,
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: body.fontFamily,
                fontWeight: 700,
                fontSize: 18,
              }}
            >
              {step.n}
            </div>
            <div
              style={{
                fontFamily: body.fontFamily,
                fontWeight: 600,
                fontSize: 18,
                color: step.color,
                letterSpacing: 2,
                textTransform: "uppercase",
              }}
            >
              Step {step.n} of {STEPS.length}
            </div>
          </div>

          <div
            style={{
              fontFamily: display.fontFamily,
              fontWeight: 900,
              fontSize: 78,
              lineHeight: 1,
              color: COLORS.ink,
              letterSpacing: -2,
              transform: `translateY(${interpolate(titleIn, [0, 1], [40, 0])}px)`,
              opacity: titleIn,
            }}
          >
            {step.title}
          </div>

          <div
            style={{
              fontFamily: body.fontFamily,
              fontWeight: 500,
              fontSize: 28,
              color: COLORS.inkSoft,
              marginTop: 24,
              lineHeight: 1.4,
              transform: `translateY(${interpolate(subIn, [0, 1], [20, 0])}px)`,
              opacity: subIn,
              maxWidth: 460,
            }}
          >
            {step.sub}
          </div>
        </div>

        {/* Right image column */}
        <div
          style={{
            flex: 1.2,
            transform: `translateX(${interpolate(imgIn, [0, 1], [80, 0])}px) translateY(${drift}px) scale(${interpolate(imgIn, [0, 1], [0.92, 1])})`,
            opacity: imgIn,
          }}
        >
          <div
            style={{
              borderRadius: 24,
              overflow: "hidden",
              background: COLORS.surface,
              boxShadow: `0 30px 80px -20px ${step.color}55, 0 10px 30px -10px ${COLORS.ink}22`,
              border: `1px solid ${COLORS.line}`,
              padding: 12,
            }}
          >
            <div style={{ borderRadius: 14, overflow: "hidden", position: "relative" }}>
              <Img src={staticFile(step.image)} style={{ width: "100%", display: "block" }} />
            </div>
          </div>
        </div>
      </AbsoluteFill>

      {/* Bottom progress bar */}
      <div
        style={{
          position: "absolute",
          bottom: 50,
          left: 80,
          right: 80,
          display: "flex",
          gap: 10,
        }}
      >
        {STEPS.map((s, i) => {
          const fillIn = i < index ? 1 : i === index ? interpolate(frame, [0, 30], [0, 1], { extrapolateRight: "clamp" }) : 0;
          return (
            <div key={s.n} style={{ flex: 1, height: 4, background: COLORS.line, borderRadius: 2, overflow: "hidden" }}>
              <div style={{ width: `${fillIn * 100}%`, height: "100%", background: i === index ? step.color : COLORS.ink }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ─────────────────────────── OUTRO ───────────────────────────
const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleIn = spring({ frame, fps, config: { damping: 20 } });
  const subIn = spring({ frame: frame - 14, fps, config: { damping: 20 } });
  const lineIn = interpolate(frame, [10, 40], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          fontFamily: body.fontFamily,
          fontWeight: 600,
          fontSize: 22,
          color: COLORS.primary,
          letterSpacing: 6,
          textTransform: "uppercase",
          opacity: titleIn,
          marginBottom: 24,
        }}
      >
        That's it.
      </div>

      <div
        style={{
          fontFamily: display.fontFamily,
          fontWeight: 900,
          fontSize: 140,
          color: COLORS.ink,
          letterSpacing: -4,
          textAlign: "center",
          lineHeight: 0.9,
          transform: `scale(${interpolate(titleIn, [0, 1], [0.85, 1])})`,
          opacity: titleIn,
        }}
      >
        You're <span style={{ color: COLORS.primary, fontStyle: "italic" }}>live</span>.
      </div>

      <div style={{ width: `${lineIn * 180}px`, height: 4, background: COLORS.accent, marginTop: 36, borderRadius: 2 }} />

      <div
        style={{
          fontFamily: body.fontFamily,
          fontWeight: 500,
          fontSize: 26,
          color: COLORS.inkSoft,
          marginTop: 28,
          opacity: subIn,
          transform: `translateY(${interpolate(subIn, [0, 1], [20, 0])}px)`,
        }}
      >
        Open the Catalog tab and start adding your first item.
      </div>
    </AbsoluteFill>
  );
};

// ─────────────────────────── MAIN ───────────────────────────
export const MainVideo: React.FC = () => {
  return (
    <AbsoluteFill>
      <Background />

      <Sequence from={0} durationInFrames={INTRO}>
        <Intro />
      </Sequence>

      {STEPS.map((_, i) => (
        <Sequence key={i} from={INTRO + i * STEP_LEN} durationInFrames={STEP_LEN}>
          <StepScene index={i} />
        </Sequence>
      ))}

      <Sequence from={INTRO + STEPS.length * STEP_LEN} durationInFrames={OUTRO}>
        <Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
