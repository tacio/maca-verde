import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../time/daykeep';
import { dayStartUnix } from '../domain/plan';
import { computeRecord } from '../domain/record';
import { TABATA_ROUTINE_ID } from '../domain/engine';
import type { MoodCheck } from '../domain/types';
import { buildFixture } from '../dev/fixtures';
import {
  buildJustification,
  buildMoodCheck,
  haltLine,
  itemFlow,
  justifyOutcome,
  leftText,
  primaryText,
  recoveryLine,
  stackText,
  todayPrimary,
} from './today';

const cfg = DEFAULT_CONFIG;
const T = 14355;

function rec(history: string, opts: { today?: number; nowFrac?: number; approveNext?: boolean } = {}) {
  const f = buildFixture({ history, today: opts.today ?? T, nowFrac: opts.nowFrac, approveNext: opts.approveNext });
  return { f, r: computeRecord(f.data, f.now, cfg) };
}
const since = (s: string) => '.' + 'D'.repeat(15 - (s.length - 1)) + s; // setup 14339, ends on 14355

describe('todayPrimary', () => {
  const primary = (history: string, opts?: Parameters<typeof rec>[1]) => {
    const { f, r } = rec(history, opts);
    return todayPrimary(r, f.data.cycles, f.now);
  };

  it('warm-up and nothing planned', () => {
    expect(primary('.')).toEqual({ kind: 'warmup', start: T + 1 });
  });

  it('a pending justification blocks everything, oldest first', () => {
    expect(primary(since('mmmT'))).toEqual({ kind: 'justify', days: [T - 3, T - 2, T - 1] });
    expect(primary(since('mD'))).toEqual({ kind: 'justify', days: [T - 1] });
  });

  it('then the next undone item, workouts first', () => {
    const p = primary(since('T'));
    expect(p.kind === 'item' && p.progress.item.kind).toBe('workout');
    const mid = primary(since('P'));
    expect(mid.kind === 'item' && mid.progress.item.kind).toBe('mood');
  });

  it('a mood check waiting for its spacing is never primary; alone, Today waits for it', () => {
    // 'P' at .2000: workout and the first mood check (at .0500) done; the second counts from .2500
    const { f, r } = rec(since('P'), { nowFrac: 0.2 });
    const first = f.data.moods.find((m) => m.id === `m-${T}-0`)!.unix;
    const p = todayPrimary(r, f.data.cycles, f.now);
    expect(p.kind === 'item' && p.progress.item.kind).toBe('drill');
    const drilled = {
      ...f.data,
      drills: [...f.data.drills, { id: 'd', unix: f.now - 60, drillType: 'manobra' as const, heartRateState: 'resting' as const, pauseSecondsAchieved: 5, impulseResisted: true }],
      reviews: [...f.data.reviews, { id: 'v', unix: f.now - 30, incident: false }],
    };
    const r2 = computeRecord(drilled, f.now, cfg);
    expect(todayPrimary(r2, f.data.cycles, f.now)).toMatchObject({ kind: 'wait', at: first + 0.2 * cfg.dayLength });
    const later = first + 0.2 * cfg.dayLength;
    const p3 = todayPrimary(computeRecord(drilled, later, cfg), f.data.cycles, later);
    expect(p3.kind === 'item' && p3.progress.item.kind).toBe('mood');
  });

  it("a cycle's last day ends with planning the next cycle, an item of the day", () => {
    expect(primary(since('D'))).toEqual({ kind: 'done' });
    // 14359's own items done; cycle 1436 isn't approved: planning it is the last item
    const last = primary('.' + 'D'.repeat(20), { today: 14359 });
    expect(last.kind === 'item' && last.progress.item).toEqual({ id: 'plan-cycle:1436', kind: 'plan-cycle', cycle: 1436 });
    // 2 days before the cycle: no such item yet
    expect(primary('.' + 'D'.repeat(19), { today: 14358 })).toEqual({ kind: 'done' });
    // approved already
    expect(primary('.' + 'D'.repeat(20), { today: 14359, approveNext: true })).toEqual({ kind: 'done' });
  });

  it('no plan because the cycle started unapproved: late, with the days still to save', () => {
    const { f, r } = rec('.' + 'D'.repeat(20) + 'T', { today: 14360 });
    const cycles = f.data.cycles.filter((c) => c.cycle !== 1436);
    const plans = f.data.plans.filter((p) => p.day < 14360);
    const late = computeRecord({ ...f.data, cycles, plans }, f.now, cfg);
    expect(todayPrimary({ ...late, pendingJustifications: [] }, cycles, f.now)).toEqual({ kind: 'no-plan', late: { cycle: 1436, days: 9 } });
    expect(r.todayEval.planned).toBe(true);
  });

  it('opens the right flow per item', () => {
    expect(itemFlow({ id: 'w1', kind: 'workout', routineId: TABATA_ROUTINE_ID, targets: {} })).toBe('workout:w1');
    expect(itemFlow({ id: 'r1', kind: 'rest', restKind: 'silence', durationSeconds: 900 })).toBe('rest:r1');
    expect(itemFlow({ id: 'm', kind: 'mood', count: 2 })).toBe('mood');
    expect(itemFlow({ id: 'd', kind: 'drill', count: 1 })).toBe('drill');
    expect(itemFlow({ id: 'plan-cycle:1436', kind: 'plan-cycle', cycle: 1436 })).toBe('cycle:1436');
  });

  it('labels the primary with the length in seconds (prep + work + rests, as the HUD runs it)', () => {
    expect(primaryText({ id: 'w', kind: 'workout', routineId: TABATA_ROUTINE_ID, targets: {} }, cfg)).toBe('Start Tabata · 530 s');
    expect(primaryText({ id: 'r', kind: 'rest', restKind: 'silence', durationSeconds: 900 }, cfg)).toBe('Start silence · 900 s');
    expect(primaryText({ id: 'm', kind: 'mood', count: 1 }, cfg)).toBe('Check in');
  });
});

describe('recoveryLine', () => {
  it('frames a recovery day, warns after a reserve, and celebrates when done', () => {
    expect(recoveryLine(rec(since('T')).r)).toBeNull();
    expect(recoveryLine(rec(since('MT')).r)).toBe('Recovery day — finish today to get back on track; next miss would break the streak');
    expect(recoveryLine(rec(since('MMT')).r)).toBe('Recovery day — finish today to get back on track');
    expect(recoveryLine(rec(since('MD')).r)).toBe('Back on track');
  });
});

describe('haltLine', () => {
  const check = (unix: number, halt: Partial<MoodCheck['halt']>): MoodCheck => ({
    id: String(unix),
    unix,
    valence: 'neutral',
    halt: { hungry: false, angry: false, lonely: false, tired: false, ...halt },
  });
  const at = (frac: number) => dayStartUnix(T, cfg) + Math.floor(frac * cfg.dayLength);

  it('uses only the latest check of the day', () => {
    expect(haltLine([check(at(0.1), { tired: true })], T, cfg)).toBe('HALT: tired — pause 5 s before replying.');
    expect(haltLine([check(at(0.1), { tired: true }), check(at(0.2), {})], T, cfg)).toBeNull();
    expect(haltLine([check(at(0.3), { tired: true, hungry: true }), check(at(0.2), {})], T, cfg)).toBe(
      'HALT: hungry, tired — pause 5 s before replying.',
    );
  });

  it('ignores other days and no checks', () => {
    expect(haltLine([], T, cfg)).toBeNull();
    expect(haltLine([check(dayStartUnix(T - 1, cfg) + 10, { angry: true })], T, cfg)).toBeNull();
  });
});

describe('buildMoodCheck', () => {
  it('needs a valence', () => {
    expect(buildMoodCheck({ valence: null, halt: [] }, 'x', 1)).toBeNull();
  });

  it('the default path stores only valence and HALT', () => {
    const m = buildMoodCheck({ valence: 'good', halt: ['tired'] }, 'x', 100);
    expect(m).toEqual({ id: 'x', unix: 100, valence: 'good', halt: { hungry: false, angry: false, lonely: false, tired: true } });
    expect(Object.keys(m!)).toEqual(['id', 'unix', 'valence', 'halt']);
  });

  it('stores the emotion word and urges when named (05-mind)', () => {
    const m = buildMoodCheck({ valence: 'frustrated', halt: [], emotion: 'ignorado', urges: ['correct'] }, 'x', 1);
    expect(m).toMatchObject({ emotion: 'ignorado', urges: ['correct'] });
    const none = buildMoodCheck({ valence: 'good', halt: [], emotion: null, urges: [] }, 'x', 1)!;
    expect('emotion' in none || 'urges' in none).toBe(false);
  });

  it('keeps touched optional fields and drops empty ones', () => {
    const m = buildMoodCheck({ valence: 'anxious', halt: [], energy: 0.333, tension: ['jaw'], speakingRating: 0.8, notes: '  call went well ' }, 'x', 1);
    expect(m).toMatchObject({ energy: 0.33, tension: ['jaw'], speakingRating: 0.8, notes: 'call went well' });
    const empty = buildMoodCheck({ valence: 'anxious', halt: [], tension: [], notes: '   ' }, 'x', 1)!;
    expect('tension' in empty || 'notes' in empty).toBe(false);
  });
});

describe('justification', () => {
  it('lists what was left on the day', () => {
    const { r } = rec(since('mT'));
    expect(leftText(r.days.find((d) => d.day === T - 1)!)).toMatch(/^0 of 4 done · \w+, 2 mood checks, 1 Manobra drill and the evening review left$/);
  });

  it('kept with a reserve, and today is a recovery day', () => {
    const { r } = rec(since('mT'));
    expect(justifyOutcome(T - 1, r)).toEqual({ kind: 'kept', text: 'Streak kept with protection — the day still counts as missed', recoveryToday: true });
  });

  it('reset keeps the average in view and never blames', () => {
    const { r } = rec(since('mmmT'));
    expect(justifyOutcome(T - 3, r)).toMatchObject({ kind: 'kept', recoveryToday: false });
    const o = justifyOutcome(T - 1, r);
    expect(o).toMatchObject({ kind: 'reset', recoveryToday: true });
    expect(o.text).toBe(`Streak reset — 80% of last 15 days stays`);
    expect(o.text).not.toMatch(/\byou\b/i);
  });

  it('needs a reason and a sentence', () => {
    expect(buildJustification(1, null, 'x', 5)).toBeNull();
    expect(buildJustification(1, 'time', '   ', 5)).toBeNull();
    expect(buildJustification(1, 'time', ' Late meeting ', 5)).toEqual({ day: 1, reason: 'time', text: 'Late meeting', unix: 5 });
  });

  it('shows stack progress only for several days', () => {
    expect(stackText(1, 1)).toBeNull();
    expect(stackText(3, 3)).toBe('1 of 3');
    expect(stackText(3, 1)).toBe('3 of 3');
  });
});
