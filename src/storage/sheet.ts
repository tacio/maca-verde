/**
 * The situations sheet (J12, docs/design/05-mind.md): the user's situations
 * and invites, written in a Google Sheet the app created in their Drive
 * (drive.ts → createSheet; scope drive.file only sees files the app made).
 * "Import from Drive" exports its first tab as CSV and replaces every
 * `source: 'sheet'` situation and invite; ones written in the app stay.
 *
 * One row per situation or invite; `tipo` says which (any other value, e.g.
 * the template's `exemplo` rows, is ignored). Headers are matched without
 * case or accents, in any order. Ids are a hash of the row's text, so an
 * unchanged row keeps its practice history across imports.
 *
 * Pure; unit-tested in sheet.test.ts.
 */

import { DESVIOS, type Desvio, type Invite, type Situation, type Trap } from '../domain/types';

export const SHEET_NAME = 'Maçã Verde — situações';

/** Columns, in the template's order. */
export const SHEET_COLUMNS = [
  'tipo',
  'contexto',
  'fala dela',
  'o que costumo dizer',
  'desvio',
  'manobra',
  'outra armadilha',
  'desvio da outra',
  'dica',
  'se… então…',
] as const;
type Column = (typeof SHEET_COLUMNS)[number];

/** Desvio names accepted in the sheet (pt-BR, as the drill shows them, or the English ids). */
const DESVIO_WORDS: Record<string, Desvio> = {
  controlar: 'control',
  invalidar: 'invalidate',
  julgar: 'judge',
  control: 'control',
  invalidate: 'invalidate',
  judge: 'judge',
};

/** The template's rows: the header and two examples, never imported. */
export const SHEET_TEMPLATE: string[][] = [
  [...SHEET_COLUMNS],
  [
    'exemplo',
    'Ela chega do trabalho e desabafa sobre a chefe.',
    'Não aguento mais, ela mudou tudo de novo.',
    'Você devia falar com o RH amanhã mesmo.',
    'controlar',
    'Que saco. Você quer só desabafar ou quer pensar junto no que fazer?',
    'Ah, isso acontece em todo lugar.',
    'invalidar',
    'Desabafo pede companhia, não solução.',
    'Se eu tiver vontade de resolver, então pergunto o que ela precisa.',
  ],
  ['exemplo', '', 'Tô pensando em mudar o cabelo.', '', '', '', '', '', '', ''],
];

/* --- CSV ------------------------------------------------------------------------ */

/** RFC 4180 CSV (as Drive exports it): quoted fields may hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/* --- rows → content ---------------------------------------------------------------- */

/** Lowercase, no accents, single spaces, no trailing punctuation ("Se… então…" → "se então"). */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** 32-bit FNV-1a, hex. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export type SheetProblem =
  | { row: number; kind: 'missing'; columns: Column[] }
  | { row: number; kind: 'desvio'; value: string }
  | { kind: 'no_header' };

export interface SheetContent {
  situations: Situation[];
  invites: Invite[];
  /** Rows left out, with why (1-based row numbers, as Sheets shows them). */
  problems: SheetProblem[];
}

/** The situations and invites in the sheet's CSV; rows that don't make sense are reported, the rest imported. */
export function readSheet(csv: string): SheetContent {
  const rows = parseCsv(csv);
  const out: SheetContent = { situations: [], invites: [], problems: [] };
  const header = rows[0]?.map(norm) ?? [];
  const col = new Map<Column, number>();
  for (const c of SHEET_COLUMNS) {
    const i = header.indexOf(norm(c));
    if (i >= 0) col.set(c, i);
  }
  if (!col.has('tipo')) return { ...out, problems: [{ kind: 'no_header' }] };
  const seen = new Set<string>();

  rows.slice(1).forEach((cells, i) => {
    const row = i + 2;
    const get = (c: Column) => {
      const j = col.get(c);
      return j === undefined ? '' : (cells[j] ?? '').trim();
    };
    const tipo = norm(get('tipo'));
    if (tipo === 'convite') {
      const text = get('fala dela') || get('contexto');
      if (!text) return out.problems.push({ row, kind: 'missing', columns: ['fala dela'] });
      const id = `sc-${hash(norm(text))}`;
      if (!seen.has(id)) out.invites.push({ id, source: 'sheet', text });
      seen.add(id);
      return;
    }
    if (tipo !== 'situacao') return;

    const missing = (['contexto', 'o que costumo dizer', 'desvio', 'manobra'] as const).filter((c) => !get(c));
    if (missing.length) return out.problems.push({ row, kind: 'missing', columns: missing });
    const desvio = DESVIO_WORDS[norm(get('desvio'))];
    if (!desvio) return out.problems.push({ row, kind: 'desvio', value: get('desvio') });
    const traps: Trap[] = [{ text: get('o que costumo dizer'), desvio }];
    if (get('outra armadilha')) {
      const other = DESVIO_WORDS[norm(get('desvio da outra'))];
      if (!other) return out.problems.push({ row, kind: 'desvio', value: get('desvio da outra') });
      traps.push({ text: get('outra armadilha'), desvio: other });
    }
    const id = `ss-${hash([get('contexto'), get('fala dela'), get('o que costumo dizer'), get('manobra')].map(norm).join('|'))}`;
    if (seen.has(id)) return;
    seen.add(id);
    const s: Situation = { id, source: 'sheet', context: get('contexto'), reply: get('manobra'), traps };
    if (get('fala dela')) s.herLine = get('fala dela');
    if (get('dica')) s.tip = get('dica');
    if (get('se… então…')) s.ifThen = get('se… então…');
    out.situations.push(s);
  });
  return out;
}

/** One calm line per problem (pt-BR column names, as in the sheet). */
export function sheetProblemText(p: SheetProblem): string {
  if (p.kind === 'no_header') return `The first row must name the columns (${SHEET_COLUMNS.slice(0, 3).join(', ')}…).`;
  if (p.kind === 'missing') return `Row ${p.row}: fill in ${p.columns.join(', ')}.`;
  return `Row ${p.row}: desvio “${p.value}” isn’t one of ${DESVIOS.map((d) => Object.keys(DESVIO_WORDS).find((k) => DESVIO_WORDS[k] === d)).join(', ')}.`;
}

/** The user's content with the sheet's in place of the last import (app-made entries stay). */
export function withSheet<T extends { source: string }>(current: readonly T[], fromSheet: readonly T[]): T[] {
  return [...current.filter((x) => x.source !== 'sheet'), ...fromSheet];
}
