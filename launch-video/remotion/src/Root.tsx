import '@fontsource-variable/inter/index.css';
import React from 'react';
import { Composition } from 'remotion';
import { LaunchVideo } from './LaunchVideo';
import { DURATION, FPS } from './timeline';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Launch16x9" component={LaunchVideo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Composition id="Launch9x16" component={LaunchVideo} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
  </>
);
