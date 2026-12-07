/**
 * Example situations for the Manobra drill (docs/design/05-mind.md), pt-BR:
 * dev fixtures and a guide to what to write in the sheet. Not content: the
 * app ships none, the drill rehearses only the user's own situations. Made
 * up and generic on purpose (the repository is public).
 *
 * Each has the manobra (`reply`) and two traps, labelled by desvio.
 */

import type { Situation, Trap } from '../../domain/types';

type Seed = Omit<Situation, 'source' | 'traps'> & { traps: [Trap, Trap] };

const SEEDS: Seed[] = [
  {
    id: 'desabafo-trabalho',
    context: 'Ela chega do trabalho e desabafa sobre a chefe.',
    herLine: 'Não aguento mais, ela mudou tudo de novo em cima da hora.',
    reply: 'Que saco, mudar tudo em cima da hora. Você quer só desabafar ou quer pensar junto no que fazer?',
    traps: [
      { text: 'Ah, isso acontece em todo lugar, não esquenta.', desvio: 'invalidate' },
      { text: 'Você devia falar com o RH amanhã mesmo.', desvio: 'control' },
    ],
    tip: 'Desabafo pede companhia, não solução. Pergunte antes de resolver.',
  },
  {
    id: 'roupa-saida',
    context: 'Vocês vão sair e ela escolheu uma roupa que você acha que não combina com o lugar.',
    herLine: 'Vou com essa, tá bom?',
    reply: 'Se você se sente bem nela, tá ótimo. Vamos?',
    traps: [
      { text: 'Com isso? Vai ficar estranho lá.', desvio: 'judge' },
      { text: 'Põe aquela outra, fica melhor.', desvio: 'control' },
    ],
    tip: 'A roupa é dela. Opinião só se ela pedir, e como gosto seu, não como regra.',
  },
  {
    id: 'louca-maquina',
    context: 'Ela está colocando a louça na máquina de um jeito diferente do seu.',
    reply: 'Valeu por colocar a louça.',
    traps: [
      { text: 'Deixa que eu faço, assim não cabe.', desvio: 'control' },
      { text: 'Nossa, quem coloca prato assim?', desvio: 'judge' },
    ],
    tip: 'Jeito diferente não é jeito errado. Isso importa daqui a uma semana?',
  },
  {
    id: 'compra-cara',
    context: 'Ela comprou algo que você achou caro.',
    herLine: 'Olha o que eu comprei! Gostou?',
    reply: 'Ficou bonito! Você gostou? Outra hora, com calma, queria conversar sobre o orçamento do mês, pode ser?',
    traps: [
      { text: 'Quanto foi isso? Precisava?', desvio: 'judge' },
      { text: 'Da próxima vez me fala antes de comprar.', desvio: 'control' },
    ],
    tip: 'Separe a alegria dela do assunto dinheiro. Assunto difícil tem hora marcada, não emboscada.',
  },
  {
    id: 'lembrar-de-tudo',
    context: 'Ela diz que está cansada de cuidar de tudo em casa.',
    herLine: 'Eu sempre tenho que lembrar de tudo nessa casa.',
    reply: 'Faz sentido você estar cansada de carregar tudo na cabeça. O que eu posso assumir por inteiro, sem você precisar lembrar?',
    traps: [
      { text: 'Sempre não, eu fiz o mercado ontem.', desvio: 'invalidate' },
      { text: 'É que você é perfeccionista e não deixa ninguém ajudar.', desvio: 'judge' },
    ],
    tip: 'Antes de defender o placar, reconheça o peso. Retrovisor primeiro.',
  },
  {
    id: 'atraso-saida',
    context: 'Vocês combinaram sair às 19h. São 19h20 e ela ainda está se arrumando.',
    herLine: 'Só mais cinco minutinhos!',
    reply: 'Tá. Eu tô ficando ansioso com o horário. Vou avisar que a gente chega às 19h45, pode ser?',
    traps: [
      { text: 'Você sempre atrasa, toda vez a mesma coisa.', desvio: 'judge' },
      { text: 'Se não sair agora, eu vou sozinho.', desvio: 'control' },
    ],
    tip: 'Fale do que você sente e proponha um ajuste. "Sempre" transforma um atraso num julgamento.',
  },
  {
    id: 'domingo-familia',
    context: 'Ela combinou o almoço de domingo com a família dela sem falar com você.',
    herLine: 'Falei pra minha mãe que a gente vai almoçar lá domingo.',
    reply: 'Tá bom, eu vou. Da próxima vez me pergunta antes de confirmar? Eu gosto de participar da decisão.',
    traps: [
      { text: 'Você nunca me pergunta nada, decide tudo sozinha.', desvio: 'judge' },
      { text: 'De novo? Lá é sempre a mesma coisa.', desvio: 'invalidate' },
    ],
    tip: 'Dá para aceitar o domingo e pedir para participar da próxima vez. Pedido para o futuro, sem acusação do passado.',
  },
  {
    id: 'medo-exame',
    context: 'Ela está preocupada com o resultado de um exame.',
    herLine: 'Tô com medo desse resultado.',
    reply: 'Faz sentido ter medo, esperar é angustiante. Tô aqui com você. Quer que eu vá junto buscar?',
    traps: [
      { text: 'Não vai dar nada, para de pensar nisso.', desvio: 'invalidate' },
      { text: 'Você tem que parar de pesquisar no Google.', desvio: 'control' },
    ],
    tip: '"Não vai dar nada" fecha a conversa. Validar não aumenta o medo: acompanha.',
  },
  {
    id: 'direcao',
    context: 'Você está dirigindo e ela comenta sobre a velocidade.',
    herLine: 'Vai mais devagar, por favor.',
    reply: 'Tá, vou mais devagar. Você ficou tensa?',
    traps: [
      { text: 'Eu tô a 60, tá tranquilo.', desvio: 'invalidate' },
      { text: 'Você é muito medrosa no carro.', desvio: 'judge' },
    ],
    tip: 'Aceitar um pedido pequeno custa pouco e vale muito.',
  },
  {
    id: 'praia-feriado',
    context: 'Ela propõe uma viagem que você acha cara.',
    herLine: 'E se a gente fosse pra praia no feriado?',
    reply: 'Sim, e eu adoraria descansar com você. E fico preocupado com o preço no feriado. Topa a gente olhar opções juntos hoje à noite?',
    traps: [
      { text: 'Sim, mas no feriado vai estar tudo lotado e caro.', desvio: 'invalidate' },
      { text: 'Não, no feriado a gente fica em casa, já decidi.', desvio: 'control' },
    ],
    tip: '"Sim, mas" apaga o que veio antes. "Sim, e" soma a sua preocupação sem matar a ideia dela.',
  },
  {
    id: 'caminho-errado',
    context: 'Ela está dirigindo e pegou a saída errada.',
    herLine: 'Acho que errei a entrada…',
    reply: 'Acontece. A gente faz o retorno ali na frente.',
    traps: [
      { text: 'Eu falei pra virar lá atrás.', desvio: 'judge' },
      { text: 'Encosta que eu dirijo.', desvio: 'control' },
    ],
    tip: '"Eu falei" é placar. Ninguém ganha placar dentro de casa.',
  },
  {
    id: 'amiga-aniversario',
    context: 'Ela conta de uma amiga que não a convidou para o aniversário.',
    herLine: 'Minha amiga não me chamou pro aniversário dela, acredita?',
    reply: 'Puxa, isso deve ter doído. Como você tá com isso?',
    traps: [
      { text: 'Vai ver ela esqueceu, não é nada.', desvio: 'invalidate' },
      { text: 'Também, você sumiu o ano todo.', desvio: 'judge' },
    ],
    tip: 'Primeiro o que ela sente. A análise do caso pode esperar, ou nem vir.',
  },
  {
    id: 'cortar-acucar',
    context: 'Ela anuncia uma mudança de hábito que você duvida que dure.',
    herLine: 'Vou cortar açúcar a partir de hoje!',
    reply: 'Que legal! Quer que eu te acompanhe? Posso não comprar doce essa semana.',
    traps: [
      { text: 'Até semana que vem, né?', desvio: 'judge' },
      { text: 'Isso não funciona. Faz do jeito que eu faço.', desvio: 'control' },
    ],
    tip: 'Ironia é julgamento disfarçado de piada. Apoie a intenção dela.',
  },
  {
    id: 'moveis-sala',
    context: 'Ela mudou os móveis da sala de lugar.',
    herLine: 'Mudei os móveis, o que achou?',
    reply: 'Ficou diferente! Me conta o que você pensou. Eu senti falta da luz da janela, dá pra ajustar isso juntos?',
    traps: [
      { text: 'Ficou estranho, o sofá não fica bem aí.', desvio: 'judge' },
      { text: 'Amanhã a gente volta como estava.', desvio: 'control' },
    ],
    tip: 'Pergunte a intenção antes de avaliar. Curiosidade no lugar de veredito.',
  },
  {
    id: 'conta-esquecida',
    context: 'Ela está irritada porque você esqueceu de pagar uma conta.',
    herLine: 'Você esqueceu de novo de pagar a conta.',
    reply: 'Você tem razão, esqueci. Desculpa. Vou pagar agora e colocar no débito automático.',
    traps: [
      { text: 'Foi só um dia de atraso, não é o fim do mundo.', desvio: 'invalidate' },
      { text: 'E você, que esqueceu o que eu pedi semana passada?', desvio: 'judge' },
    ],
    tip: 'Quando a crítica é justa, a manobra é assumir rápido. Contra-ataque vira batida.',
  },
  {
    id: 'celular-jantar',
    context: 'No jantar, ela está no celular há vários minutos.',
    reply: 'Sinto falta de conversar com você no jantar. Topa a gente deixar os celulares longe na hora de comer?',
    traps: [
      { text: 'Você não larga esse celular.', desvio: 'judge' },
      { text: 'Celular na mesa não. Guarda isso.', desvio: 'control' },
    ],
    tip: '"Eu sinto" + o que eu gostaria. Sem "você sempre".',
  },
  {
    id: 'pedir-demissao',
    context: 'Ela pensa em largar o emprego e você acha arriscado.',
    herLine: 'Tô pensando seriamente em pedir demissão.',
    reply: 'Uau. Me conta mais: o que tá te fazendo pensar nisso? Quero entender, e depois a gente pensa junto nas contas.',
    traps: [
      { text: 'Nem pensar, agora não é hora.', desvio: 'control' },
      { text: 'Sim, mas e as contas?', desvio: 'invalidate' },
    ],
    tip: 'A decisão sobre a vida dela é dela. A sua parte é ser parceiro e trazer suas preocupações como suas.',
  },
  {
    id: 'choro-bobagem',
    context: 'Ela está chorando por algo que parece pequeno para você.',
    herLine: 'Desculpa, eu sei que é bobagem…',
    reply: 'Não precisa pedir desculpa. Se te fez chorar, importa. Tô aqui.',
    traps: [
      { text: 'É bobagem mesmo, não precisa chorar.', desvio: 'invalidate' },
      { text: 'Respira, para de chorar e me conta.', desvio: 'control' },
    ],
    tip: 'Quem mede o tamanho do problema é quem sente.',
  },
  {
    id: 'ajuda-agora',
    context: 'Ela pede ajuda e você está no meio de uma tarefa.',
    herLine: 'Você pode me ajudar aqui um minutinho?',
    reply: 'Posso sim. Me dá cinco minutos pra terminar isso e já vou.',
    traps: [
      { text: 'Agora? Você não vê que eu tô ocupado?', desvio: 'judge' },
      { text: 'Isso aí você consegue sozinha.', desvio: 'invalidate' },
    ],
    tip: 'Dizer quando você vai é dar seta: ela sabe o que vem.',
  },
  {
    id: 'faxina',
    context: 'Vocês discordam sobre a frequência da faxina.',
    herLine: 'Acho que a casa precisa de faxina toda semana.',
    reply: 'Pra você a casa limpa faz diferença, né? Pra mim a cada 15 dias tá bom. Vamos achar um meio-termo?',
    traps: [
      { text: 'Que exagero, a casa tá limpa.', desvio: 'invalidate' },
      { text: 'Você é neurótica com limpeza.', desvio: 'judge' },
    ],
    tip: 'Retrovisor (o que importa pra ela), depois a sua posição, depois uma proposta. Manobra, não batida.',
  },
  {
    id: 'meu-gasto',
    context: 'Ela critica uma compra sua.',
    herLine: 'Você gastou muito com aquela compra.',
    reply: 'Faz sentido você se preocupar. Pra mim era importante. Quer olhar o mês juntos e ver se cabe?',
    traps: [
      { text: 'E você, com roupa todo mês?', desvio: 'judge' },
      { text: 'Não é nada demais, relaxa.', desvio: 'invalidate' },
    ],
    tip: 'Responder crítica com crítica é bater de frente. Valide a preocupação e explique a sua.',
  },
  {
    id: 'cabelo-curto',
    context: 'Ela quer mudar o visual.',
    herLine: 'Tô pensando em cortar o cabelo bem curto.',
    reply: 'Sim, e acho que você vai ficar linda. O que tá te dando vontade de mudar?',
    traps: [
      { text: 'Não corta, eu gosto comprido.', desvio: 'control' },
      { text: 'Curto não combina com você.', desvio: 'judge' },
    ],
    tip: 'O cabelo é dela. Curiosidade e apoio; preferência só se ela pedir.',
  },
  {
    id: 'esqueceu-pao',
    context: 'Ela esqueceu de comprar o que você pediu.',
    herLine: 'Ih, esqueci o pão.',
    reply: 'Tranquilo, a gente come outra coisa ou eu passo lá depois.',
    traps: [
      { text: 'Sério? Era a única coisa.', desvio: 'judge' },
      { text: 'Da próxima vez anota, igual eu faço.', desvio: 'control' },
    ],
    tip: 'Erro pequeno pede leveza. Corrigir o método dela é controle.',
  },
  {
    id: 'conversa-cansado',
    context: 'Você chegou exausto e ela quer conversar sobre um assunto sério.',
    herLine: 'Precisamos conversar sobre as férias.',
    reply: 'Quero conversar sobre isso direito. Tô sem bateria agora. Pode ser depois do jantar, às 21h?',
    traps: [
      { text: 'Agora não dá, isso não é urgente.', desvio: 'invalidate' },
      { text: 'Você sempre escolhe a pior hora.', desvio: 'judge' },
    ],
    tip: 'Encostar com hora de volta não é fugir: é garantir que a conversa aconteça bem.',
  },
  {
    id: 'discussao-inundado',
    context: 'Uma discussão está esquentando e seu coração disparou.',
    herLine: 'Você nunca me escuta!',
    reply: 'Eu quero te escutar de verdade, e agora tô inundado. Me dá 20 minutos pra me acalmar e eu volto pra gente conversar?',
    traps: [
      { text: 'Eu escuto sim, você que não explica direito.', desvio: 'invalidate' },
      { text: 'Lá vem você com drama.', desvio: 'judge' },
    ],
    tip: 'Coração disparado: hora de encostar, com hora de volta. Combine esse sinal com ela antes.',
  },
  {
    id: 'projeto-aprovado',
    context: 'Ela conta, animada, uma conquista no trabalho.',
    herLine: 'Adivinha! Meu projeto foi aprovado!',
    reply: 'Que demais! Me conta tudo, como foi?',
    traps: [
      { text: 'Hum, legal. (sem tirar o olho do celular)', desvio: 'invalidate' },
      { text: 'Agora você precisa negociar um aumento.', desvio: 'control' },
    ],
    tip: 'Um convite é um pedido de conexão. Virar para ela vale mais que qualquer conselho.',
  },
  {
    id: 'avisar-atraso',
    context: 'Ela pede que você mude um hábito.',
    herLine: 'Queria que você avisasse quando vai chegar tarde.',
    reply: 'Faz sentido, você fica esperando sem saber. Vou avisar, sim.',
    traps: [
      { text: 'Mas eu quase nunca chego tarde.', desvio: 'invalidate' },
      { text: 'Agora você quer controlar meus horários?', desvio: 'judge' },
    ],
    tip: 'Aceitar influência: quando o pedido é razoável, o caminho mais curto é o sim.',
  },
  {
    id: 'restaurante',
    context: 'Ela pediu que você escolhesse o restaurante e agora reclama da escolha.',
    herLine: 'Hum, esse lugar de novo?',
    reply: 'Tá sem vontade daqui? Me fala o que você quer comer que a gente muda.',
    traps: [
      { text: 'Você pediu pra eu escolher e agora reclama?', desvio: 'judge' },
      { text: 'Ué, todo mundo gosta daqui.', desvio: 'invalidate' },
    ],
    tip: 'Pergunte o que há por trás da reclamação antes de defender a sua escolha.',
  },
  {
    id: 'calca-apertada',
    context: 'Ela se olha no espelho, chateada com o corpo.',
    herLine: 'Me sinto horrível nessa calça.',
    reply: 'Que chato se sentir assim. Quer me contar o que tá pegando?',
    traps: [
      { text: 'Para com isso, você tá ótima.', desvio: 'invalidate' },
      { text: 'Então vamos começar a correr juntos amanhã.', desvio: 'control' },
    ],
    tip: 'Até um elogio invalida quando apressa o sentimento dela a passar.',
  },
  {
    id: 'jantar-sexta',
    context: 'Ela convidou amigos dela para jantar em casa na sexta.',
    herLine: 'Chamei o pessoal pra jantar sexta.',
    reply: 'Ok! Eu tava contando com uma sexta tranquila. Me ajuda a combinar até que horas? Assim fico bem pra receber.',
    traps: [
      { text: 'Desmarca, eu não quero gente aqui sexta.', desvio: 'control' },
      { text: 'Aqueles chatos de novo?', desvio: 'judge' },
    ],
    tip: 'Diga a sua necessidade e proponha um ajuste. Julgar os amigos dela vira ataque a ela.',
  },
];

export const EXAMPLE_SITUATIONS: readonly Situation[] = SEEDS.map((s) => ({ ...s, source: 'sheet' }));
