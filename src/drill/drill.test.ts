import { describe, expect, it } from 'vitest';
import { EXAMPLE_INVITES } from '../dev/examples/invites';
import { EXAMPLE_SITUATIONS } from '../dev/examples/situations';
import type { DrillLog, Situation } from '../domain/types';
import {
  SIGH_CYCLES,
  SIGH_READY_MS,
  SIGH_TOTAL_MS,
  STEP_COPY,
  YES_AND_ANSWER_MS,
  YES_AND_READ_MS,
  YES_AND_READY_MS,
  buildDrillLog,
  drillSteps,
  nextStep,
  pickInvites,
  pickSituation,
  practised,
  replyOptions,
  sighAt,
  yesAndAt,
  yesAndLines,
  yesAndTotalMs,
} from './drill';

const sit = (id: string, source: Situation['source'] = 'app', herLine?: string): Situation => ({
  id,
  source,
  context: 'c',
  reply: 'r',
  traps: [{ text: 't', desvio: 'control' }],
  ...(herLine ? { herLine } : {}),
});

const drill = (unix: number, scenarioId: string, inviteIds: string[] = []): DrillLog => ({
  id: `d${unix}`,
  unix,
  drillType: 'manobra',
  heartRateState: 'resting',
  pauseSecondsAchieved: 20,
  impulseResisted: true,
  scenarioId,
  inviteIds,
});

describe('steps', () => {
  it('runs situation → elevate → notice → freeze → sigh → reply → yes-and; no elevate after a workout', () => {
    expect(drillSteps()).toEqual(['situation', 'elevate', 'notice', 'freeze', 'sigh', 'reply', 'yes-and']);
    expect(drillSteps(true)).toEqual(['situation', 'notice', 'freeze', 'sigh', 'reply', 'yes-and']);
    expect(drillSteps(false, 'reply')).toEqual(['reply', 'yes-and']);
    expect(drillSteps(true, undefined, false)).toEqual(['situation', 'notice', 'freeze', 'sigh', 'reply']);
    const s = drillSteps();
    expect(nextStep(s, 'situation')).toBe('elevate');
    expect(nextStep(s, 'sigh')).toBe('reply');
    expect(nextStep(s, 'yes-and')).toBeNull();
  });

  it('each step has one short instruction line, a why and words to say', () => {
    for (const c of Object.values(STEP_COPY)) {
      expect(c.line.length).toBeLessThanOrEqual(70);
      expect(c.why.length).toBeGreaterThan(c.line.length);
      expect(c.say).toBeTruthy();
    }
  });
});

describe('sighAt', () => {
  it('lead-in, then double inhale + long exhale, for each cycle, then done', () => {
    expect(sighAt(0)).toEqual({ phase: 'ready', cycle: 0 });
    expect(sighAt(SIGH_READY_MS)).toEqual({ phase: 'inhale', cycle: 1 });
    expect(sighAt(SIGH_READY_MS + 2500)).toEqual({ phase: 'topup', cycle: 1 });
    expect(sighAt(SIGH_READY_MS + 3000)).toEqual({ phase: 'exhale', cycle: 1 });
    expect(sighAt(SIGH_READY_MS + 9000)).toEqual({ phase: 'inhale', cycle: 2 });
    expect(sighAt(SIGH_TOTAL_MS - 1)).toEqual({ phase: 'exhale', cycle: SIGH_CYCLES });
    expect(sighAt(SIGH_TOTAL_MS)).toEqual({ phase: 'done', cycle: SIGH_CYCLES });
  });
});

describe('Sim, e…', () => {
  it('lead-in, then read and answer for each line, then done', () => {
    expect(yesAndAt(0, 4)).toMatchObject({ phase: 'ready', line: 0 });
    expect(yesAndAt(YES_AND_READY_MS, 4)).toEqual({ phase: 'read', line: 0, leftMs: YES_AND_READ_MS });
    expect(yesAndAt(YES_AND_READY_MS + YES_AND_READ_MS, 4)).toEqual({ phase: 'answer', line: 0, leftMs: YES_AND_ANSWER_MS });
    expect(yesAndAt(YES_AND_READY_MS + YES_AND_READ_MS + YES_AND_ANSWER_MS, 4)).toMatchObject({ phase: 'read', line: 1 });
    expect(yesAndAt(yesAndTotalMs(4) - 1, 4)).toMatchObject({ phase: 'answer', line: 3 });
    expect(yesAndAt(yesAndTotalMs(4), 4)).toMatchObject({ phase: 'done', line: 3 });
  });

  it('her line from the situation first, then the invites', () => {
    const inv = EXAMPLE_INVITES.slice(0, 3);
    expect(yesAndLines(sit('a', 'app', 'Oi'), inv)).toEqual(['Oi', ...inv.map((i) => i.text)]);
    expect(yesAndLines(sit('a'), inv)).toHaveLength(3);
  });
});

describe('choosing', () => {
  it('never the latest situation', () => {
    const all = [sit('a'), sit('b')];
    const p = practised([drill(10, 'a')]);
    for (const r of [0, 0.5, 0.99]) expect(pickSituation(all, p, () => r).id).toBe('b');
  });

  it('only among the least recently practised, never-practised ones included', () => {
    const all = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => sit(id));
    // a..d practised (a oldest); e, f, g never.
    const p = practised([drill(1, 'a'), drill(2, 'b'), drill(3, 'c'), drill(4, 'd')]);
    const drawn = new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((r) => pickSituation(all, p, () => r).id));
    expect([...drawn].sort()).toEqual(['e', 'f', 'g']);
  });

  it('a single situation is always the one; sheet and app ones draw alike', () => {
    expect(pickSituation([sit('a')], practised([drill(1, 'a')]), () => 0.5).id).toBe('a');
    const all = [sit('x', 'sheet'), sit('y', 'app'), sit('z', 'sheet')];
    expect([0, 0.4, 0.9].map((r) => pickSituation(all, practised([]), () => r).id)).toEqual(['x', 'y', 'z']);
  });

  it('invites: distinct, avoiding the latest drill’s', () => {
    const p = practised([drill(5, 'a', ['i01', 'i02', 'i03'])]);
    const picked = pickInvites(EXAMPLE_INVITES, p, 3, () => 0);
    expect(new Set(picked.map((i) => i.id)).size).toBe(3);
    expect(picked.some((i) => ['i01', 'i02', 'i03'].includes(i.id))).toBe(false);
  });
});

describe('content', () => {
  it('the examples (dev fixtures, a guide for the sheet): unique ids, a manobra and two traps each', () => {
    const ids = EXAMPLE_SITUATIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(EXAMPLE_SITUATIONS.length).toBeGreaterThanOrEqual(30);
    for (const s of EXAMPLE_SITUATIONS) {
      expect(s.reply.trim()).toBeTruthy();
      expect(s.traps).toHaveLength(2);
      for (const t of s.traps) expect(t.text).not.toBe(s.reply);
    }
    expect(EXAMPLE_INVITES.length).toBeGreaterThanOrEqual(40);
  });
});

describe('replyOptions', () => {
  it('the manobra and every trap, in a shuffled order', () => {
    const s = EXAMPLE_SITUATIONS[0];
    const a = replyOptions(s, () => 0);
    const b = replyOptions(s, () => 0.99);
    expect(a).toHaveLength(3);
    expect(a.filter((o) => o.desvio === null).map((o) => o.text)).toEqual([s.reply]);
    expect(a.map((o) => o.text)).not.toEqual(b.map((o) => o.text));
  });
});

describe('buildDrillLog', () => {
  it('after a workout: elevated pulse, freeze time, situation, the manobra, feeling and invites', () => {
    expect(
      buildDrillLog(
        { afterWorkout: true, freezeSeconds: 19.6, situationId: 'x', chosen: null, emotion: 'irritado', urges: ['correct'], inviteIds: ['i01'] },
        'd1',
        500,
      ),
    ).toEqual({
      id: 'd1',
      unix: 500,
      drillType: 'manobra',
      heartRateState: 'elevated_post_hiit',
      pauseSecondsAchieved: 20,
      scenarioId: 'x',
      impulseResisted: true,
      emotion: 'irritado',
      urges: ['correct'],
      inviteIds: ['i01'],
    });
  });

  it('on its own: resting baseline; choosing a trap is recorded honestly, with its desvio', () => {
    const log = buildDrillLog({ afterWorkout: false, freezeSeconds: 8, situationId: 'y', chosen: 'judge' }, 'd', 1);
    expect(log).toMatchObject({ heartRateState: 'resting', pauseSecondsAchieved: 8, impulseResisted: false, chosenDesvio: 'judge' });
    expect(log).not.toHaveProperty('urges');
  });
});
