import { describe, expect, it } from 'vitest';
import { SHEET_COLUMNS, SHEET_TEMPLATE, parseCsv, readSheet, sheetProblemText, toCsv, withSheet } from './sheet';

const HEADER = SHEET_COLUMNS.join(',');

describe('CSV', () => {
  it('reads quoted fields with commas, quotes and line breaks; CRLF or LF', () => {
    expect(parseCsv('a,"b, c","d ""e"""\r\n"f\ng",h\n')).toEqual([
      ['a', 'b, c', 'd "e"'],
      ['f\ng', 'h'],
    ]);
    expect(parseCsv('﻿x,y')).toEqual([['x', 'y']]);
    expect(parseCsv('')).toEqual([]);
  });

  it('round-trips through toCsv', () => {
    const rows = [['tipo', 'fala dela'], ['convite', 'Olha, "isso", aqui\nó']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe('readSheet', () => {
  it('the template has only examples: nothing to import', () => {
    expect(readSheet(toCsv(SHEET_TEMPLATE))).toEqual({ situations: [], invites: [], problems: [] });
  });

  it('a situation per row, a second trap when given; invites from her line', () => {
    const csv = toCsv([
      [...SHEET_COLUMNS],
      ['Situação', 'Ela muda o plano.', 'Mudei de ideia.', 'De novo?', 'Julgar', 'Tudo bem, o que mudou?', 'Vamos manter o combinado.', 'controlar', 'Pergunte.', 'Se X, então Y'],
      ['convite', '', 'Quero viajar.', '', '', '', '', '', '', ''],
      ['', 'linha solta', '', '', '', '', '', '', '', ''],
    ]);
    const r = readSheet(csv);
    expect(r.problems).toEqual([]);
    expect(r.situations).toEqual([
      {
        id: expect.stringMatching(/^ss-[0-9a-f]{8}$/),
        source: 'sheet',
        context: 'Ela muda o plano.',
        herLine: 'Mudei de ideia.',
        reply: 'Tudo bem, o que mudou?',
        traps: [
          { text: 'De novo?', desvio: 'judge' },
          { text: 'Vamos manter o combinado.', desvio: 'control' },
        ],
        tip: 'Pergunte.',
        ifThen: 'Se X, então Y',
      },
    ]);
    expect(r.invites).toEqual([{ id: expect.stringMatching(/^sc-/), source: 'sheet', text: 'Quero viajar.' }]);
  });

  it('ids follow the text: stable across imports, new when the text changes; duplicates once', () => {
    const row = (manobra: string) => ['situacao', 'c', '', 'u', 'invalidar', manobra];
    const head = SHEET_COLUMNS.slice(0, 6) as unknown as string[];
    const a = readSheet(toCsv([head, row('r'), row('r')]));
    const b = readSheet(toCsv([head, row('r')]));
    const c = readSheet(toCsv([head, row('outra')]));
    expect(a.situations).toHaveLength(1);
    expect(a.situations[0].id).toBe(b.situations[0].id);
    expect(c.situations[0].id).not.toBe(a.situations[0].id);
  });

  it('headers in any order, without accents or case', () => {
    const r = readSheet('Manobra,TIPO,Desvio,O que costumo dizer,Contexto\r\nm,situação,JULGAR,u,c\r\n');
    expect(r.situations[0]).toMatchObject({ context: 'c', reply: 'm', traps: [{ text: 'u', desvio: 'judge' }] });
  });

  it('reports rows it leaves out, imports the rest', () => {
    const csv = [HEADER, 'situacao,c,,,julgar,m', 'situacao,c,,u,gritar,m', 'situacao,c,,u,julgar,m,outra,', 'convite', 'situacao,ok,,u,julgar,m'].join('\n');
    const r = readSheet(csv);
    expect(r.situations.map((s) => s.context)).toEqual(['ok']);
    expect(r.problems).toEqual([
      { row: 2, kind: 'missing', columns: ['o que costumo dizer'] },
      { row: 3, kind: 'desvio', value: 'gritar' },
      { row: 4, kind: 'desvio', value: '' },
      { row: 5, kind: 'missing', columns: ['fala dela'] },
    ]);
    expect(r.problems.map(sheetProblemText)).toEqual([
      'Row 2: fill in o que costumo dizer.',
      'Row 3: desvio “gritar” isn’t one of controlar, invalidar, julgar.',
      'Row 4: desvio “” isn’t one of controlar, invalidar, julgar.',
      'Row 5: fill in fala dela.',
    ]);
    expect(readSheet('a,b\r\n1,2')).toEqual({ situations: [], invites: [], problems: [{ kind: 'no_header' }] });
  });

  it('an import replaces the last one; app-made entries stay', () => {
    const cur = [
      { id: 'a', source: 'app' },
      { id: 'old', source: 'sheet' },
    ];
    expect(withSheet(cur, [{ id: 'new', source: 'sheet' }]).map((x) => x.id)).toEqual(['a', 'new']);
  });
});
