import React, { useState } from 'react';
import { AbsoluteFill, continueRender, delayRender } from 'remotion';
import { LightLeak } from './components/core';
import { Soundtrack } from './components/Soundtrack';
import { SceneShell } from './components/SceneShell';
import { Opening, irisCentre } from './scenes/Opening';
import { Home } from './scenes/Home';
import { Upload } from './scenes/Upload';
import { Moment } from './scenes/Moment';
import { Growth } from './scenes/Growth';
import { Scout } from './scenes/Scout';
import { Trust } from './scenes/Trust';
import { EndCard } from './scenes/EndCard';
import { C } from './theme';
import { SCENES } from './timeline';
import { useLayout } from './components/core';

/** Waits for Inter before the first frame is taken. */
const useInter = () => {
  const [handle] = useState(() => delayRender('Inter'));
  React.useEffect(() => {
    Promise.all([
      document.fonts.load('700 80px "Inter Variable"'),
      document.fonts.load('400 40px "Inter Variable"'),
      document.fonts.load('800 80px "Inter Variable"'),
    ])
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle]);
};

export const LaunchVideo: React.FC = () => {
  useInter();
  const L = useLayout();
  const S = SCENES;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Soundtrack />
      <SceneShell name="opening" {...S.opening} exit="none">
        <Opening />
      </SceneShell>
      <SceneShell name="home" {...S.home} enter="iris" exit="whipL" irisAt={irisCentre(L)}>
        <Home />
      </SceneShell>
      <SceneShell name="upload" {...S.upload} enter="whipL" exit="none">
        <Upload />
      </SceneShell>
      <SceneShell name="moment" {...S.moment} enter="wipe" exit="whipUp">
        <Moment />
      </SceneShell>
      <SceneShell name="growth" {...S.growth} enter="whipUp" exit="none">
        <Growth />
      </SceneShell>
      <SceneShell name="scout" {...S.scout} enter="split" exit="whipL">
        <Scout />
      </SceneShell>
      <SceneShell name="trust" {...S.trust} enter="whipL" exit="scale">
        <Trust />
      </SceneShell>
      <SceneShell name="end" {...S.end} enter="scale">
        <EndCard />
      </SceneShell>
      {/* volt light leaks on the big cuts */}
      <LightLeak at={S.home.from - 2} dur={20} from="center" />
      <LightLeak at={S.upload.from} from="right" />
      <LightLeak at={S.moment.from + 2} from="left" />
      <LightLeak at={S.scout.from} from="center" color="#CDBBFF" />
      <LightLeak at={S.end.from} dur={22} from="center" />
    </AbsoluteFill>
  );
};
