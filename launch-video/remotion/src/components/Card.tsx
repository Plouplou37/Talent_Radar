import React from 'react';
import { C, FONT } from '../theme';
import { LockIcon } from './brand';

export type CardData = {
  overall: number;
  pos: string;
  name: string;
  sport: string;
  where: string;
  pot: number;
  delta: number;
  initials: string;
  number?: number;
  attrs: [string, number][];
  footer: string;
  anonymous?: boolean;
  tier?: string;
};

export const RAYAN: CardData = {
  overall: 77,
  pos: 'ST',
  name: 'Rayan Morel',
  sport: 'Football',
  where: 'FC Rive Dorée · U19 Men',
  pot: 88,
  delta: 3,
  initials: 'RM',
  number: 9,
  attrs: [
    ['SPD', 81],
    ['FIN', 79],
    ['VIS', 66],
    ['TEC', 76],
    ['DEF', 46],
    ['STA', 75],
  ],
  footer: 'Athlete · 6 matches',
};

/** The anonymous card a free recruiter sees. */
export const PROSPECT: CardData = {
  ...RAYAN,
  name: 'Prospect FB-4240',
  where: 'Auvergne-Rhône-Alpes · U19 Men',
  anonymous: true,
};

/**
 * Talent Radar's player card (frontend/src/entities/player/ui/PlayerCard.jsx, size lg),
 * `width` px wide; every measure scales with it. Tier: standout (gold).
 */
export const PlayerCard: React.FC<{
  data: CardData;
  width: number;
  /** Overrides the shown overall (count-up). */
  overall?: number;
  /** Replaces the name (glitch reveal). */
  nameNode?: React.ReactNode;
  showDelta?: boolean;
  sheen?: number;
  style?: React.CSSProperties;
}> = ({ data, width, overall, nameNode, showDelta = true, sheen = -1, style }) => {
  const k = width / 300;
  const tier = data.tier ?? C.gold;
  const px = (n: number) => n * k;
  return (
    <div
      style={{
        position: 'relative',
        width,
        borderRadius: px(22),
        padding: px(1.5),
        background: `linear-gradient(150deg, ${tier} 0%, ${tier}66 42%, ${tier}38 100%)`,
        boxShadow: `0 ${px(40)}px ${px(80)}px -${px(30)}px rgba(0,0,0,0.9), 0 0 ${px(90)}px -${px(30)}px ${tier}55`,
        fontFamily: FONT,
        color: C.text,
        ...style,
      }}
    >
      <div
        style={{
          position: 'relative',
          borderRadius: px(20.5),
          overflow: 'hidden',
          background: `linear-gradient(165deg, color-mix(in srgb, ${tier} 18%, #131821) 0%, #131821 46%, #0e1218 100%)`,
          padding: px(20),
        }}
      >
        {/* the corner glow */}
        <div
          style={{
            position: 'absolute',
            top: '-30%',
            right: '-35%',
            width: '85%',
            aspectRatio: '1',
            borderRadius: 9999,
            background: `radial-gradient(circle, ${tier}42 0%, transparent 68%)`,
          }}
        />
        {/* the sheen */}
        {sheen > -1 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(115deg, transparent 36%, rgba(255,255,255,0.16) 48%, rgba(255,255,255,0.03) 56%, transparent 66%)',
              transform: `translateX(${-120 + sheen * 240}%)`,
              zIndex: 3,
            }}
          />
        )}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: px(16) }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'start' }}>
            <div>
              <div
                style={{
                  fontSize: px(60),
                  fontWeight: 800,
                  lineHeight: 0.88,
                  letterSpacing: '-0.045em',
                  fontVariantNumeric: 'tabular-nums',
                  color: tier,
                }}
              >
                {overall ?? data.overall}
              </div>
              <div style={{ marginTop: px(6), fontWeight: 700, fontSize: px(16), letterSpacing: '0.03em' }}>{data.pos}</div>
            </div>
            <Avatar data={data} d={px(86)} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: px(4) }}>
              {showDelta && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: px(2),
                    padding: `0 ${px(8)}px`,
                    borderRadius: 99,
                    border: `1px solid ${C.successBorder}`,
                    background: C.successBg,
                    color: C.success,
                    fontWeight: 700,
                    fontSize: px(14),
                    lineHeight: `${px(24)}px`,
                  }}
                >
                  <span style={{ fontSize: px(10) }}>▲</span>
                  {data.delta}
                </span>
              )}
              <span style={{ fontWeight: 600, fontSize: px(12), color: C.text2, whiteSpace: 'nowrap' }}>POT {data.pot}</span>
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, fontSize: px(12), letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted }}>
              {data.sport}
            </div>
            <div style={{ fontWeight: 700, fontSize: px(20), letterSpacing: '-0.02em', marginTop: px(2), whiteSpace: 'nowrap' }}>
              {nameNode ?? data.name}
            </div>
            {data.anonymous && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: px(4),
                  fontSize: px(12),
                  color: C.muted,
                  marginTop: px(2),
                }}
              >
                <LockIcon size={px(12)} color={C.muted} />
                Identity hidden
              </div>
            )}
            <div style={{ fontSize: px(14), color: C.text2, marginTop: px(2), whiteSpace: 'nowrap' }}>{data.where}</div>
          </div>
          <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${tier}73, transparent)` }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', columnGap: px(20), rowGap: px(6) }}>
            {data.attrs.map(([a, v]) => (
              <div key={a} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: px(11), fontWeight: 600, letterSpacing: '0.08em', color: C.muted }}>{a}</span>
                <span style={{ fontSize: px(19), fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', fontSize: px(12), color: C.text2 }}>
            <b style={{ color: C.text, fontWeight: 700 }}>{data.footer.split(' · ')[0]}</b> · {data.footer.split(' · ')[1]}
          </div>
        </div>
      </div>
    </div>
  );
};

const Avatar: React.FC<{ data: CardData; d: number }> = ({ data, d }) => {
  const badge = Math.max(16, Math.round(d * 0.36));
  return (
    <span style={{ position: 'relative', display: 'inline-flex', width: d, height: d, marginTop: d * 0.05 }}>
      <span
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          fontSize: d * 0.36,
          background: data.anonymous
            ? 'linear-gradient(145deg, #2a3340, #1a212c)'
            : `linear-gradient(145deg, ${C.club}, color-mix(in srgb, ${C.club} 60%, #0b0e13))`,
          color: data.anonymous ? C.muted : '#0B0E13',
          boxShadow: `0 0 0 ${d * 0.025}px #0e1218, 0 0 0 ${d * 0.045}px ${data.anonymous ? '#5b6676a6' : C.club + 'a6'}`,
        }}
      >
        {data.anonymous ? (
          <svg width={d * 0.56} height={d * 0.56} viewBox="0 0 24 24">
            <path
              fill={C.muted}
              d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.75 20.1a8.25 8.25 0 0 1 16.5 0 .75.75 0 0 1-.44.69A18.7 18.7 0 0 1 12 22.5c-2.79 0-5.43-.61-7.81-1.71a.75.75 0 0 1-.44-.69Z"
            />
          </svg>
        ) : (
          data.initials
        )}
      </span>
      {!data.anonymous && data.number !== undefined && (
        <span
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            minWidth: badge,
            height: badge,
            borderRadius: 99,
            border: `1px solid ${C.borderHi}`,
            background: C.surface,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: badge * 0.55,
            fontWeight: 700,
          }}
        >
          {data.number}
        </span>
      )}
    </span>
  );
};
