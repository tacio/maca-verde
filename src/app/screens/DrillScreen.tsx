import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, MessagesSquare } from 'lucide-react';
import { coach } from '../../audio/coach';
import {
  ELEVATE_SECONDS,
  FREEZE_SECONDS,
  SIGH_CYCLES,
  SIGH_PHASE_MS,
  SIGH_TOTAL_MS,
  SIGH_WORD,
  STEP_COPY,
  YES_AND_INVITES,
  YES_AND_READ_MS,
  YES_AND_READY_MS,
  buildDrillLog,
  drillSteps,
  isTimed,
  nextStep,
  pickInvites,
  pickSituation,
  practised,
  replyOptions,
  sighAt,
  yesAndAt,
  yesAndLines,
  type DrillStep,
  type ReplyOption,
  type SighPhase,
} from '../../drill/drill';
import { DESVIO_HINT, DESVIO_LABEL, HARD_WORDS, URGES } from '../../data/emotions';
import type { Situation } from '../../domain/types';
import { nowMs, nowUnix } from '../../time/clock';
import { Button } from '../../ui/Button';
import { ChipGroup } from '../../ui/Chip';
import { Disclosure } from '../../ui/Disclosure';
import { FullScreen } from '../../ui/FullScreen';
import { cx, focusRing } from '../../ui/cx';
import { useApp } from '../AppContext';
import { useNav } from '../nav';
import { newLogId } from '../today';
import { useClockMs } from '../timers';

/** Dev scenarios open a step, optionally in a later state (`reply:answered`, `yes-and:answer`). */
export interface DrillDev {
  step: DrillStep;
  state?: string;
}

/**
 * The Manobra drill (J6, docs/design/05-mind.md): Situation → Elevate →
 * Notice → Freeze → Sigh → Reply → Sim, e…, full-screen; one instruction line
 * per step, the science behind "Why?". Timed steps can't be advanced early:
 * they move on when their timer ends (P12). Content is pt-BR.
 * `afterWorkout` (flow `drill:after-workout`) leaves out Elevate.
 */
export function DrillScreen(props: { afterWorkout: boolean; dev?: DrillDev }) {
  const { data } = useApp();
  return data.situations.length ? <DrillRun {...props} /> : <DrillEmpty />;
}

/** No situations yet: the app ships none, so the drill starts with writing some (J12). */
function DrillEmpty() {
  const { close, open } = useNav();
  return (
    <FullScreen
      screen="drill"
      title="Manobra drill"
      onClose={close}
      footer={
        <Button variant="primary" full icon={MessagesSquare} onClick={() => open('settings-situations')}>
          Add situations
        </Button>
      }
    >
      <div className="flex flex-col gap-2 pt-2">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">No situations yet</h2>
        <p className="text-base text-ink">The drill rehearses your own hard moments.</p>
        <p className="text-base text-ink-muted">Write them in your Google Sheet or here.</p>
      </div>
    </FullScreen>
  );
}

function DrillRun({ afterWorkout, dev }: { afterWorkout: boolean; dev?: DrillDev }) {
  const { data, update } = useApp();
  const { close } = useNav();
  // Dev scenarios get the first situation and invites, in a fixed order, so screenshots are stable.
  const [situation] = useState<Situation>(() => (dev ? data.situations[0] : pickSituation(data.situations, practised(data.drills))));
  const [invites] = useState(() => (dev ? data.invites.slice(0, YES_AND_INVITES) : pickInvites(data.invites, practised(data.drills))));
  const lines = yesAndLines(situation, invites);
  const [steps] = useState(() => drillSteps(afterWorkout, dev?.step, lines.length > 0));
  const [step, setStep] = useState<DrillStep>(steps[0]);
  // Dev `yes-and:answer` opens the round on its first answer.
  const [stepStart, setStepStart] = useState(() => nowMs() - (dev?.state === 'answer' ? YES_AND_READY_MS + YES_AND_READ_MS : 0));
  const [freezeSeconds, setFreezeSeconds] = useState(0);
  const [options] = useState(() => replyOptions(situation, dev ? () => 0 : Math.random));
  const [choice, setChoice] = useState<number | null>(() => (dev?.state === 'answered' ? options.findIndex((o) => o.desvio !== null) : null));
  const [emotion, setEmotion] = useState<string | null>(null);
  const [urges, setUrges] = useState<string[]>([]);

  const now = useClockMs(isTimed(step));
  const elapsed = Math.max(0, now - stepStart);
  const yesAnd = step === 'yes-and' ? yesAndAt(elapsed, lines.length) : null;
  const roundDone = yesAnd?.phase === 'done';
  const timed = isTimed(step) && !roundDone;
  // Numbered within the whole drill, even when a dev scenario opens mid-way.
  const allSteps = drillSteps(afterWorkout, undefined, lines.length > 0);
  const last = nextStep(steps, step) === null;
  const index = allSteps.indexOf(step);
  const copy = STEP_COPY[step];

  const goNext = () => {
    const t = nowMs();
    if (step === 'freeze') setFreezeSeconds(Math.min(FREEZE_SECONDS, (t - stepStart) / 1000));
    const n = nextStep(steps, step);
    if (n) {
      setStep(n);
      setStepStart(t);
      window.scrollTo(0, 0);
    }
  };

  // Speak each step as it starts (deferred: StrictMode mounts effects twice in dev).
  useEffect(() => {
    const id = window.setTimeout(() => coach.announce({ beep: step === 'elevate' ? 'start' : null, text: STEP_COPY[step].say }), 0);
    return () => window.clearTimeout(id);
  }, [step]);
  useEffect(() => () => coach.stop(), []);

  // Elevate, Freeze and Sigh end on their own; 3-2-1 ticks before Elevate and Freeze do.
  const limitMs = step === 'elevate' ? ELEVATE_SECONDS * 1000 : step === 'freeze' ? FREEZE_SECONDS * 1000 : step === 'sigh' ? SIGH_TOTAL_MS : null;
  const remaining = limitMs === null ? 0 : Math.max(0, limitMs - elapsed);
  const secs = Math.ceil(remaining / 1000 - 1e-9);
  const lastSecs = useRef<number | null>(null);
  useEffect(() => {
    if (limitMs === null) return;
    if (remaining <= 0) {
      lastSecs.current = null;
      goNext();
      return;
    }
    if (step !== 'sigh' && secs !== lastSecs.current) {
      if (lastSecs.current !== null && secs >= 1 && secs <= 3) coach.tick();
      lastSecs.current = secs;
    }
  }, [now]);

  // Breathing words, one per breath phase.
  const sigh = step === 'sigh' ? sighAt(elapsed) : null;
  const sighKey = sigh ? `${sigh.cycle}:${sigh.phase}` : '';
  useEffect(() => {
    if (!sigh || sigh.phase === 'ready' || sigh.phase === 'done') return;
    coach.announce({ beep: null, text: SIGH_WORD[sigh.phase] });
  }, [sighKey]);

  // Sim, e…: a beep when it's time to answer (the lines are pt-BR; the voice is English).
  const yesAndKey = yesAnd ? `${yesAnd.line}:${yesAnd.phase}` : '';
  useEffect(() => {
    if (yesAnd?.phase === 'answer') coach.beep('start');
    if (yesAnd?.phase === 'done') coach.beep('finish');
  }, [yesAndKey]);

  const finish = () => {
    const unix = nowUnix();
    const log = buildDrillLog(
      {
        afterWorkout,
        freezeSeconds: steps.includes('freeze') ? freezeSeconds : 0,
        situationId: situation.id,
        chosen: choice === null ? null : options[choice].desvio,
        emotion: emotion ?? undefined,
        urges,
        inviteIds: invites.map((i) => i.id),
      },
      newLogId('d', unix),
      unix,
    );
    update((d) => ({ ...d, drills: [...d.drills, log] }));
    close();
  };

  // Timed steps can't be cut short (P12) and advance on their own, so they show no footer.
  const footer =
    step === 'reply' && last ? (
      <Button variant="primary" full icon={Check} disabled={choice === null} onClick={finish}>
        Finish
      </Button>
    ) : step === 'situation' || step === 'notice' || step === 'reply' ? (
      <Button
        variant="primary"
        full
        icon={ArrowRight}
        disabled={(step === 'notice' && emotion === null) || (step === 'reply' && choice === null)}
        onClick={goNext}
      >
        Next
      </Button>
    ) : roundDone ? (
      <Button variant="primary" full icon={Check} onClick={finish}>
        Finish
      </Button>
    ) : undefined;

  return (
    <FullScreen screen="drill" title="Manobra drill" onClose={close} footer={footer} autoAdvance={timed} handsFree={timed}>
      <div data-step={step} className="flex flex-col gap-1 pt-2">
        <p className="text-sm font-medium tabular-nums text-ink-muted">
          Step {index + 1} of {allSteps.length}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink">{copy.title}</h2>
        <p className="text-base text-ink">{copy.line}</p>
        <Disclosure summary="Why?">{copy.why}</Disclosure>
      </div>

      {step === 'situation' && <SituationCard situation={situation} />}

      {(step === 'elevate' || step === 'freeze') && (
        <div className="flex flex-col items-center py-10">
          <p role="timer" aria-label={`${secs} seconds left`} className="text-8xl font-semibold tabular-nums tracking-tight text-ink">
            {secs}
          </p>
          <p className="text-base text-ink-muted">{step === 'freeze' ? 'seconds of stillness' : 'seconds'}</p>
        </div>
      )}

      {step === 'notice' && (
        <div lang="pt-BR" className="flex flex-col gap-5 pt-4">
          <ChipGroup
            label="Sinto-me…"
            showLabel
            options={HARD_WORDS.map((w) => ({ value: w, label: w }))}
            value={emotion}
            onChange={setEmotion}
          />
          <ChipGroup
            label="Vontade de…"
            showLabel
            multiple
            options={URGES.map((u) => ({ value: u.id, label: u.label }))}
            value={urges}
            onChange={setUrges}
          />
        </div>
      )}

      {sigh && <Breath phase={sigh.phase} cycle={sigh.cycle} />}

      {step === 'reply' && <ReplyStep situation={situation} options={options} choice={choice} onChoose={setChoice} />}

      {yesAnd && <YesAndRound state={yesAnd} lines={lines} />}
    </FullScreen>
  );
}

function SituationCard({ situation }: { situation: Situation }) {
  return (
    <div lang="pt-BR" className="flex flex-col gap-3 pt-4">
      <p data-allow-long className="rounded-card bg-surface-2 px-4 py-3 text-base leading-relaxed text-ink">
        {situation.context}
      </p>
      {situation.herLine && (
        <blockquote data-allow-long className="border-l-4 border-accent px-4 py-1 text-xl font-medium leading-snug text-ink">
          “{situation.herLine}”
        </blockquote>
      )}
    </div>
  );
}

/** Scale of the breathing circle per phase; the transition runs over the phase's own length. */
const BREATH: Record<SighPhase, { scale: number; ms: number; label: string }> = {
  ready: { scale: 0.62, ms: 600, label: 'Get ready' },
  inhale: { scale: 0.9, ms: SIGH_PHASE_MS.inhale, label: 'In' },
  topup: { scale: 1, ms: SIGH_PHASE_MS.topup, label: 'Once more' },
  exhale: { scale: 0.62, ms: SIGH_PHASE_MS.exhale, label: 'Out, slowly' },
  done: { scale: 0.62, ms: 600, label: 'Done' },
};

function Breath({ phase, cycle }: { phase: SighPhase; cycle: number }) {
  const b = BREATH[phase];
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <div className="relative flex size-64 items-center justify-center">
        <span
          aria-hidden
          className={cx(
            'absolute inset-0 rounded-full ease-in-out motion-reduce:transition-none',
            phase === 'exhale' ? 'bg-rest' : 'bg-accent',
          )}
          style={{ transform: `scale(${b.scale})`, transition: `transform ${b.ms}ms ease-in-out, background-color 600ms ease-in-out`, opacity: 0.18 }}
        />
        <span
          aria-hidden
          className={cx('absolute inset-0 rounded-full border-4 motion-reduce:transition-none', phase === 'exhale' ? 'border-rest' : 'border-accent')}
          style={{ transform: `scale(${b.scale})`, transition: `transform ${b.ms}ms ease-in-out` }}
        />
        <p aria-live="polite" className="relative text-2xl font-semibold text-ink">
          {b.label}
        </p>
      </div>
      <p className="text-sm tabular-nums text-ink-muted">{cycle === 0 ? `${SIGH_CYCLES} breaths` : `Breath ${cycle} of ${SIGH_CYCLES}`}</p>
    </div>
  );
}

function ReplyStep({
  situation,
  options,
  choice,
  onChoose,
}: {
  situation: Situation;
  options: ReplyOption[];
  choice: number | null;
  onChoose: (i: number) => void;
}) {
  const chosen = choice === null ? null : options[choice];
  const reveal = choice !== null;
  return (
    <div lang="pt-BR" className="flex flex-col gap-4 pt-4">
      {situation.herLine && (
        <blockquote data-allow-long className="border-l-4 border-accent px-4 py-1 text-base font-medium text-ink">
          “{situation.herLine}”
        </blockquote>
      )}
      <div role="radiogroup" aria-label="Sua resposta" className="flex flex-col gap-2">
        {options.map((o, i) => {
          const on = choice === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChoose(i)}
              data-allow-long
              className={cx(
                'flex min-h-14 flex-col items-start gap-1 rounded-card border px-4 py-3 text-left text-base text-ink',
                'transition-colors duration-fast ease-calm',
                // Once chosen, a trap is marked as one: the colour never says "right" for a desvio.
                on && (o.desvio === null ? 'border-accent bg-accent-soft' : 'border-caution bg-caution-soft'),
                !on && 'border-line bg-surface hover:bg-surface-2',
                focusRing,
              )}
            >
              {reveal && (
                <span className={cx('text-sm font-medium', o.desvio === null ? 'text-accent' : 'text-ink-muted')}>
                  {o.desvio === null ? 'Manobra' : `Desvio · ${DESVIO_LABEL[o.desvio]}: ${DESVIO_HINT[o.desvio]}`}
                </span>
              )}
              <span>{o.text}</span>
            </button>
          );
        })}
      </div>
      {chosen && (
        <p data-allow-long className={cx('rounded-card px-4 py-3 text-sm leading-relaxed text-ink', chosen.desvio === null ? 'bg-accent-soft' : 'bg-surface-2')}>
          {chosen.desvio === null ? 'Essa é a manobra. ' : `Essa resposta ${DESVIO_LABEL[chosen.desvio]}. A manobra é outra. `}
          {situation.tip}
        </p>
      )}
    </div>
  );
}

function YesAndRound({ state, lines }: { state: ReturnType<typeof yesAndAt>; lines: string[] }) {
  if (state.phase === 'done')
    return (
      <p className="pt-8 text-center text-lg text-ink">
        {lines.length} lines answered aloud. <span lang="pt-BR">Sim, e…</span>
      </p>
    );
  const secs = Math.ceil(state.leftMs / 1000 - 1e-9);
  return (
    <div className="flex flex-col items-center gap-5 pt-6 text-center">
      <p className="text-sm font-medium tabular-nums text-ink-muted">
        {state.phase === 'ready' ? `${lines.length} lines` : `Line ${state.line + 1} of ${lines.length}`}
      </p>
      <p lang="pt-BR" data-allow-long className="min-h-28 text-2xl font-semibold leading-snug text-ink">
        {state.phase === 'ready' ? 'Prepare-se.' : `“${lines[state.line]}”`}
      </p>
      <p className={cx('text-base font-medium', state.phase === 'answer' ? 'text-accent' : 'text-ink-muted')}>
        {state.phase === 'answer' ? (
          <>
            Answer aloud: <span lang="pt-BR">“Sim, e…”</span>
          </>
        ) : state.phase === 'read' ? (
          'Read'
        ) : (
          'Get ready'
        )}
      </p>
      <p role="timer" aria-label={`${secs} seconds left`} className="text-6xl font-semibold tabular-nums tracking-tight text-ink">
        {secs}
      </p>
    </div>
  );
}
