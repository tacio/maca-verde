/**
 * Example invites for the "Sim, e…" round (docs/design/05-mind.md), pt-BR:
 * everyday bids and openers to a disagreement. Dev fixtures and a guide to
 * what to write; the app ships none. Made up and generic on purpose.
 */

import type { Invite } from '../../domain/types';

const TEXTS = [
  // Everyday bids.
  'Olha que lindo esse pôr do sol.',
  'Tô pensando em mudar o cabelo.',
  'Vi uma receita nova, quer testar no fim de semana?',
  'Sonhei uma coisa muito estranha essa noite.',
  'Queria visitar minha mãe no domingo.',
  'Tô pensando em começar a fazer aula de dança.',
  'Olha esse vídeo que eu achei.',
  'Hoje foi um dia muito puxado.',
  'Que tal a gente pedir pizza hoje?',
  'Tô com vontade de pintar a parede do quarto.',
  'Lembra daquela viagem? Queria voltar lá.',
  'Comprei uma planta nova pra sala.',
  'Tô achando que preciso de férias.',
  'Vamos adotar um cachorro?',
  'Quero reorganizar o armário esse fim de semana.',
  'Minha irmã vai passar uns dias aqui.',
  'Pensei em fazer um curso à noite.',
  'Hoje eu quero ficar sem fazer nada.',
  'Achei um apartamento lindo pra gente ver.',
  'Vamos dormir mais cedo hoje?',
  // Openers to a disagreement.
  'Acho que a gente gasta demais com delivery.',
  'Você podia me ajudar mais com a casa.',
  'Não gostei do jeito que você falou comigo agora.',
  'Acho que você trabalha demais.',
  'Queria que a gente saísse mais com os meus amigos.',
  'Você esqueceu de novo.',
  'Prefiro passar o Natal com a minha família esse ano.',
  'Acho que você foi grosso com o garçom.',
  'Não quero ir nessa festa.',
  'Quero mudar o jeito que a gente divide as contas.',
  'Tô sentindo você distante.',
  'Você nem perguntou como foi meu dia.',
  'Acho que a gente devia trocar de carro.',
  'Não concordo com o que você falou pra sua mãe.',
  'Quero voltar a estudar, mesmo que aperte o orçamento.',
  'Você corrige tudo que eu faço.',
  'Hoje eu precisava só que você me escutasse.',
  'Vou sair com as minhas amigas na sexta.',
  'Não acho que esse plano vai dar certo.',
  'Tô cansada de ser sempre eu a lembrar das coisas.',
];

export const EXAMPLE_INVITES: readonly Invite[] = TEXTS.map((text, i) => ({ id: `i${String(i + 1).padStart(2, '0')}`, source: 'sheet', text }));
