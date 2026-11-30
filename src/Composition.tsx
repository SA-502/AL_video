import {
  AbsoluteFill,
  Composition,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const MyComposition = () => {
  return (
    <Composition
      id="TitleCard"
      component={MyComponent}
      durationInFrames={300}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};

export const MyComponent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 30% 20%, #1e3a8a 0%, #0b1020 65%)",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "'Segoe UI', Inter, Helvetica, Arial, sans-serif",
      }}
    >
      <Interactive.Div
        name="Glow"
        style={{
          position: "absolute",
          width: 1000,
          height: 1000,
          borderRadius: 500,
          background:
            "radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(56,189,248,0) 70%)",
          scale: interpolate(frame, [0, durationInFrames], [0.8, 1.25], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            output: "perceptual-scale",
          }),
          opacity: interpolate(
            frame,
            [0, 1 * fps, durationInFrames - 30, durationInFrames],
            [0, 1, 1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          ),
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Interactive.Div
          name="Title"
          style={{
            fontSize: 150,
            fontWeight: 800,
            color: "white",
            letterSpacing: -3,
            opacity: interpolate(
              frame,
              [0, 1 * fps, durationInFrames - 30, durationInFrames],
              [0, 1, 1, 0],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              },
            ),
            translate: interpolate(frame, [0, 1 * fps], ["0px 80px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 200 }),
            }),
          }}
        >
          Hello, Remotion
        </Interactive.Div>
        <Interactive.Div
          name="Accent bar"
          style={{
            height: 10,
            borderRadius: 5,
            marginTop: 36,
            marginBottom: 40,
            backgroundColor: "#38bdf8",
            width: interpolate(frame, [1 * fps, 2 * fps], [0, 320], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
            opacity: interpolate(
              frame,
              [durationInFrames - 30, durationInFrames],
              [1, 0],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              },
            ),
          }}
        />
        <Interactive.Div
          name="Subtitle"
          style={{
            fontSize: 72,
            fontWeight: 400,
            color: "#bae6fd",
            opacity: interpolate(
              frame,
              [1.5 * fps, 2.5 * fps, durationInFrames - 30, durationInFrames],
              [0, 1, 1, 0],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              },
            ),
            translate: interpolate(
              frame,
              [1.5 * fps, 2.5 * fps],
              ["0px 40px", "0px 0px"],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 200 }),
              },
            ),
          }}
        >
          My first video
        </Interactive.Div>
      </div>
    </AbsoluteFill>
  );
};
