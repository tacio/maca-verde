/**
 * Emotion words and urges, in pt-BR (docs/design/05-mind.md, "Perceber").
 * Naming a feeling precisely dampens it (Lieberman 2007; Kashdan et al. 2015);
 * the urge ("vontade de…") is the thought about to become a sentence.
 */

import type { Desvio, GoodThing, Noticed, Repaired, ValenceType } from '../domain/types';

/** Words per valence: the stored value is the word itself. */
export const EMOTION_WORDS: Record<ValenceType, readonly string[]> = {
  great: ['animado', 'grato', 'orgulhoso', 'próximo dela', 'em paz', 'confiante'],
  good: ['calmo', 'contente', 'tranquilo', 'conectado', 'esperançoso', 'aliviado'],
  neutral: ['no automático', 'disperso', 'pensativo', 'entediado', 'indiferente'],
  frustrated: ['irritado', 'impaciente', 'contrariado', 'desrespeitado', 'ignorado', 'injustiçado', 'decepcionado', 'ressentido'],
  exhausted: ['esgotado', 'sem paciência', 'drenado', 'desanimado', 'sobrecarregado', 'com sono'],
  anxious: ['preocupado', 'inseguro', 'pressionado', 'com medo', 'tenso', 'culpado', 'envergonhado'],
};

/** Words for a hard moment (drill, review): a dozen, so the urges fit on the same screen. */
export const HARD_WORDS: readonly string[] = [
  'irritado',
  'impaciente',
  'desrespeitado',
  'ignorado',
  'injustiçado',
  'decepcionado',
  'preocupado',
  'inseguro',
  'pressionado',
  'culpado',
  'esgotado',
  'sobrecarregado',
];

export interface Urge {
  id: string;
  /** "Vontade de …" */
  label: string;
  /** The desvio it leads to, when it leads to one. */
  desvio?: Desvio;
}

export const URGES: readonly Urge[] = [
  { id: 'decide', label: 'decidir por ela', desvio: 'control' },
  { id: 'advise', label: 'dar conselho', desvio: 'control' },
  { id: 'insist', label: 'insistir no meu jeito', desvio: 'control' },
  { id: 'minimize', label: 'minimizar', desvio: 'invalidate' },
  { id: 'fix', label: 'resolver logo', desvio: 'invalidate' },
  { id: 'prove', label: 'provar que tenho razão', desvio: 'invalidate' },
  { id: 'correct', label: 'corrigir', desvio: 'judge' },
  { id: 'criticize', label: 'criticar', desvio: 'judge' },
  { id: 'irony', label: 'ironizar', desvio: 'judge' },
  { id: 'defend', label: 'me defender' },
  { id: 'withdraw', label: 'me fechar' },
  { id: 'give-in', label: 'ceder pra acabar' },
];

export const urgeLabel = (id: string): string => URGES.find((u) => u.id === id)?.label ?? id;

export const DESVIO_LABEL: Record<Desvio, string> = {
  control: 'controlar',
  invalidate: 'invalidar',
  judge: 'julgar',
};

/** What each desvio does, in one line (shown after a reply is chosen). */
export const DESVIO_HINT: Record<Desvio, string> = {
  control: 'decide por ela ou diz como ela deve fazer',
  invalidate: 'diminui o que ela sente ou pensa',
  judge: 'avalia ela em vez de descrever o que houve',
};

export const NOTICED_LABEL: Record<Noticed, string> = {
  before: 'antes de falar',
  during: 'no meio',
  after: 'depois',
  told: 'só quando ela falou',
};

export const REPAIRED_LABEL: Record<Repaired, string> = {
  yes: 'sim',
  no: 'não',
  later: 'ainda vou',
};

export const GOOD_THING_LABEL: Record<GoodThing, string> = {
  validated: 'validei o que ela sentiu',
  asked: 'perguntei antes de opinar',
  accepted: 'aceitei a ideia dela',
  apologized: 'pedi desculpa',
  other: 'outra coisa',
};
