import React from 'react';
import { Composition, CalculateMetadataFunction, staticFile } from 'remotion';
import { getAudioDurationInSeconds } from '@remotion/media-utils';
import { VisualTrack, StoryProps } from './VisualTrack';
import storyData from './story.json';

const calculateMetadata: CalculateMetadataFunction<StoryProps> = async ({ props }) => {
  const fps = props.fps || 30;
  let totalSeconds = 0;

  try {
    totalSeconds = await getAudioDurationInSeconds(staticFile(props.audio));
  } catch {
    const lastScene = props.scenes[props.scenes.length - 1];
    totalSeconds = lastScene ? lastScene.end : 10;
  }

  const lastSceneEnd = props.scenes.reduce((max, s) => Math.max(max, s.end), 0);
  const finalSeconds = Math.max(totalSeconds, lastSceneEnd);

  return {
    durationInFrames: Math.max(1, Math.ceil(finalSeconds * fps)),
    fps,
    width: props.width || 1920,
    height: props.height || 1080,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="VisualTrack"
      component={VisualTrack}
      durationInFrames={300}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={storyData as unknown as StoryProps}
      calculateMetadata={calculateMetadata}
    />
  );
};
