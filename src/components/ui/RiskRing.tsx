import { animate, m, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decision, RiskLevel } from '../../lib/types';
import { toneForLevel, toneRgb, toneText } from './tone';

interface Props {
  score: number;
  level: RiskLevel;
  decision: Decision;
  size?: number;
  label?: string;
}

const R = 64;

/**
 * Animated 0–100 ring: the number counts up from 0 and the stroke draws in.
 * Glow strength follows the risk level, and the level is always also spelled out.
 */
export function RiskRing({ score, level, decision, size = 172, label }: Props) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const tone = toneForLevel(level);
  const color = `rgb(${toneRgb[tone === 'none' ? 'brand' : tone]})`;
  const mv = useMotionValue(reduce ? score : 0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  const progress = useTransform(mv, (v) => Math.max(0.005, v / 100));
  // A zero score shows no arc at all (the round cap would otherwise leave a dot).
  const arcOpacity = useTransform(mv, (v) => (v < 0.5 ? 0 : 1));
  const glow = level === 'HIGH' ? 0.55 : level === 'MEDIUM' ? 0.4 : 0.28;

  useEffect(() => {
    if (reduce) {
      mv.set(score);
      return;
    }
    const controls = animate(mv, score, { duration: 1.1, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [score, mv, reduce]);

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative grid place-items-center rounded-full"
        style={{
          width: size,
          height: size,
          boxShadow: `0 0 ${level === 'HIGH' ? 46 : 32}px rgb(${toneRgb[tone === 'none' ? 'brand' : tone]} / ${glow})`,
        }}
        role="img"
        aria-label={t('ring.aria', {
          score,
          level: t(`level.${level}`),
          decision: t(`decision.${decision}`),
        })}
      >
        <svg viewBox="0 0 160 160" width={size} height={size} className="-rotate-90" aria-hidden>
          <circle cx="80" cy="80" r={R} fill="#090c22" stroke="rgb(26 31 69)" strokeWidth="14" />
          <m.circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth="14"
            strokeLinecap="round"
            style={{ pathLength: progress, opacity: arcOpacity }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center" aria-hidden>
          <div>
            <m.div className={`font-display text-[44px] font-bold leading-none ${toneText[tone]}`}>
              {rounded}
            </m.div>
            <div className="lbl mt-1.5">{label ?? t('ring.of100')}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
