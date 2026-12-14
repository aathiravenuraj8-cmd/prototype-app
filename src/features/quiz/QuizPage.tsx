import { AnimatePresence, m, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { CheckCircle2, RotateCcw, ShieldAlert, ShieldCheck, Trophy, XCircle } from 'lucide-react';
import { useState } from 'react';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { safetyScore } from '../../lib/safety';
import { useStore } from '../../lib/store';
import { QUIZ, type QuizCard } from './questions';

function SwipeCard({ card, onAnswer }: { card: QuizCard; onAnswer: (scam: boolean) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-160, 160], [-12, 12]);
  const scamGlow = useTransform(x, [-120, 0], [1, 0]);
  const safeGlow = useTransform(x, [0, 120], [0, 1]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -90) onAnswer(true);
    else if (info.offset.x > 90) onAnswer(false);
  };

  return (
    <m.div
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={onDragEnd}
      style={{ x, rotate }}
      initial={{ scale: 0.95, opacity: 0, y: 12 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
      className="surface relative min-h-[220px] cursor-grab touch-pan-y select-none p-5 active:cursor-grabbing"
    >
      <m.span
        style={{ opacity: scamGlow }}
        className="absolute left-4 top-4 rounded-lg border-2 border-danger px-2 py-0.5 text-sm font-bold text-danger"
        aria-hidden
      >
        SCAM
      </m.span>
      <m.span
        style={{ opacity: safeGlow }}
        className="absolute right-4 top-4 rounded-lg border-2 border-safe px-2 py-0.5 text-sm font-bold text-safe"
        aria-hidden
      >
        SAFE
      </m.span>
      <p className="mt-8 text-[16px] font-medium leading-relaxed">{card.text}</p>
      <p className="mt-4 text-xs text-muted">Swipe left for Scam, right for Safe, or use the buttons.</p>
    </m.div>
  );
}

export default function QuizPage() {
  const { state, finishQuiz } = useStore();
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; why: string } | null>(null);
  const done = i >= QUIZ.length;

  const answer = (scam: boolean) => {
    if (feedback || done) return;
    const card = QUIZ[i];
    const ok = card.scam === scam;
    if (ok) setCorrect((c) => c + 1);
    setFeedback({ ok, why: card.why });
  };

  const nextCard = () => {
    setFeedback(null);
    const ni = i + 1;
    setI(ni);
    if (ni >= QUIZ.length) finishQuiz(correct);
  };

  if (done) {
    return (
      <div className="space-y-3.5">
        <NeonCard tone="safe" className="text-center">
          <Trophy
            className="mx-auto h-12 w-12 text-caution drop-shadow-[0_0_12px_rgb(255_197_61/0.8)]"
            aria-hidden
          />
          <h1 className="mt-2 text-2xl font-bold">
            {correct} / {QUIZ.length} correct
          </h1>
          <p className="mt-1 text-sm text-muted">Best score: {Math.max(state.quizBest, correct)} / 10</p>
          <p className="mt-3 text-sm">
            Safety score now{' '}
            <span className="font-display text-xl font-bold neon-safe">{safetyScore(state.safety)}</span>
          </p>
        </NeonCard>
        <NeonButton
          onClick={() => {
            setI(0);
            setCorrect(0);
          }}
          icon={<RotateCcw className="h-4 w-4" aria-hidden />}
        >
          Play again
        </NeonButton>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[22px] font-bold">
            Scam or <span className="neon-safe">Safe?</span>
          </h1>
          <p className="text-sm text-muted">10 real-world patterns. Raise your safety score.</p>
        </div>
        <p className="font-display text-sm text-muted" aria-live="polite">
          {i + 1}/{QUIZ.length}
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
        <div
          className="h-full bg-gradient-to-r from-safe to-brand transition-[width] duration-300"
          style={{ width: `${(i / QUIZ.length) * 100}%` }}
        />
      </div>

      <AnimatePresence mode="wait">
        <SwipeCard key={QUIZ[i].id} card={QUIZ[i]} onAnswer={answer} />
      </AnimatePresence>

      {feedback ? (
        <NeonCard tone={feedback.ok ? 'safe' : 'danger'} role="status">
          <p className="flex items-center gap-2 font-semibold">
            {feedback.ok ? (
              <CheckCircle2 className="h-5 w-5 text-safe" aria-hidden />
            ) : (
              <XCircle className="h-5 w-5 text-danger" aria-hidden />
            )}
            {feedback.ok ? 'Correct!' : 'Not quite.'} It’s {QUIZ[i].scam ? 'a SCAM' : 'SAFE'}.
          </p>
          <p className="mt-1 text-sm text-muted">{feedback.why}</p>
          <div className="mt-3">
            <NeonButton onClick={nextCard}>{i + 1 === QUIZ.length ? 'See score' : 'Next card'}</NeonButton>
          </div>
        </NeonCard>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <NeonButton
            variant="danger"
            onClick={() => answer(true)}
            icon={<ShieldAlert className="h-4 w-4" aria-hidden />}
          >
            Scam
          </NeonButton>
          <NeonButton
            variant="safe"
            onClick={() => answer(false)}
            icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
          >
            Safe
          </NeonButton>
        </div>
      )}
    </div>
  );
}
