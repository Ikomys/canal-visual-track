import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from 'remotion';

export type Scene = {
  start: number;
  end: number;
  media: string;
  text?: string;
  effect?: 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'none';
};

export type StoryProps = {
  fps: number;
  width: number;
  height: number;
  audio: string;
  scenes: Scene[];
};

const isVideo = (path: string) => /\.(mp4|webm|mov|m4v)$/i.test(path);

const SceneMedia: React.FC<{ scene: Scene; durationInFrames: number }> = ({
  scene,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const progress = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  let scale = 1;
  let translateX = 0;

  if (scene.effect === 'zoom-in') scale = interpolate(progress, [0, 1], [1, 1.12]);
  if (scene.effect === 'zoom-out') scale = interpolate(progress, [0, 1], [1.12, 1]);
  if (scene.effect === 'pan-left') translateX = interpolate(progress, [0, 1], [60, -60]);
  if (scene.effect === 'pan-right') translateX = interpolate(progress, [0, 1], [-60, 60]);

  const mediaStyle: React.CSSProperties = {
    width,
    height,
    objectFit: 'cover',
    transform: `scale(${scale}) translateX(${translateX}px)`,
  };

  const opacity = interpolate(
    frame,
    [0, 8, Math.max(9, durationInFrames - 8), durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ opacity }}>
      {isVideo(scene.media) ? (
        <OffthreadVideo src={staticFile(scene.media)} muted style={mediaStyle} />
      ) : (
        <Img src={staticFile(scene.media)} style={mediaStyle} />
      )}

      {scene.text ? (
        <>
          <AbsoluteFill
            style={{
              background:
                'linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0) 45%)',
            }}
          />
          <AbsoluteFill
            style={{
              justifyContent: 'flex-end',
              alignItems: 'center',
              padding: '6% 8%',
            }}
          >
            <div
              style={{
                color: 'white',
                fontSize: Math.round(height * 0.045),
                fontWeight: 800,
                textAlign: 'center',
                fontFamily: 'Arial, sans-serif',
                textShadow: '0 3px 12px rgba(0,0,0,0.9)',
                lineHeight: 1.25,
              }}
            >
              {scene.text}
            </div>
          </AbsoluteFill>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

export const VisualTrack: React.FC<StoryProps> = (props) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: 'black' }}>
      <Audio src={staticFile(props.audio)} />

      {props.scenes.map((scene, index) => {
        const from = Math.round(scene.start * fps);
        const end = Math.round(scene.end * fps);
        const durationInFrames = Math.max(1, end - from);

        return (
          <Sequence key={index} from={from} durationInFrames={durationInFrames}>
            <SceneMedia scene={scene} durationInFrames={durationInFrames} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
