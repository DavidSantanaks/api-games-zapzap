import { gameModeLabel } from './game-mode.js';

const integer = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
};

export class MessageConfigError extends Error {
  constructor(message) { super(message); this.name = 'MessageConfigError'; }
}

export const MESSAGE_VARIABLES = [
  { key: 'jogo', label: 'Jogo', description: 'Nome do jogo da partida.', example: 'LOL' },
  { key: 'modo', label: 'Modo de jogo', description: 'Fila ou modo da partida, como Ranqueada Solo/Duo, Flex, Normal ou ARAM.', example: 'Ranqueada Solo/Duo' },
  { key: 'resultado', label: 'Resultado', description: 'Vitória ou derrota do jogador.', example: 'DERROTA' },
  { key: 'resultado_emoji', label: 'Emoji do resultado', description: '🟢 para vitória ou 🔴 para derrota.', example: '🔴' },
  { key: 'player', label: 'Player completo', description: 'Riot ID com nick e tag.', example: 'SeuAmigo#BR1' },
  { key: 'nick', label: 'Nick', description: 'Nome do jogador, sem a tag.', example: 'SeuAmigo' },
  { key: 'tag', label: 'Tag', description: 'Tag do Riot ID, sem #.', example: 'BR1' },
  { key: 'frag', label: 'Frag', description: 'Abates, mortes e assistências juntos.', example: '1/5/9' },
  { key: 'kills', label: 'Abates', description: 'Quantidade de abates.', example: '1' },
  { key: 'deaths', label: 'Mortes', description: 'Quantidade de mortes.', example: '5' },
  { key: 'assists', label: 'Assistências', description: 'Quantidade de assistências.', example: '9' },
  { key: 'kda', label: 'KDA', description: '(Abates + assistências) dividido pelas mortes; usa 1 se não houve mortes.', example: '2,00' },
  { key: 'personagem', label: 'Personagem', description: 'Campeão utilizado pelo jogador.', example: 'Yasuo' },
  { key: 'farm', label: 'Farm / CS', description: 'Tropas e monstros neutros abatidos.', example: '124' },
  { key: 'lane', label: 'Lane', description: 'Posição do jogador: TOP, JG, MID, ADC, SUP, ARAM ou N/A.', example: 'MID' },
  { key: 'gold', label: 'Gold formatado', description: 'Ouro obtido, com separador de milhar.', example: '10.000' },
  { key: 'gold_bruto', label: 'Gold sem formato', description: 'Ouro obtido sem separadores.', example: '10000' },
  { key: 'duracao', label: 'Duração', description: 'Duração da partida em minutos e segundos.', example: '30:00' },
  { key: 'duracao_segundos', label: 'Duração em segundos', description: 'Duração total em segundos.', example: '1800' },
  { key: 'data', label: 'Data da partida', description: 'Encerramento da partida no horário de São Paulo.', example: '06/11/2026, 09:00' },
  { key: 'partida_id', label: 'ID da partida', description: 'Identificador da partida na Riot.', example: 'BR1_123456789' },
  { key: 'zoeira', label: 'Zoeira', description: 'Uma frase da categoria de desempenho desta partida.', example: 'KKKKKKKKKKKKK FEEDOU DEMAIS' },
];

const VARIABLE_KEYS = new Set(MESSAGE_VARIABLES.map(variable => variable.key));
const CATEGORIES = ['feed', 'carry', 'support', 'normal'];
// Generous character budgets for the normalized Riot fields. Check every model
// before saving so a later player or phrase cannot activate an oversized draft.
const VALUE_LENGTH_BUDGETS = {
  jogo: 10, modo: 128, resultado: 10, resultado_emoji: 2, player: 64, nick: 50, tag: 10,
  frag: 32, kills: 10, deaths: 10, assists: 10, kda: 20, personagem: 100,
  farm: 10, lane: 10, gold: 20, gold_bruto: 20, duracao: 22,
  duracao_segundos: 20, data: 25, partida_id: 64,
};
// Snapshot of the original pools for the one-time, exact-match migration.
// Never use these to overwrite phrases authored by the user.
const LEGACY_PHRASE_POOLS = {
  feed: [
    'KKKKKKKKKKKKK FEEDOU DEMAIS',
    '{{nick}} abriu uma franquia de buffet na {{lane}} KKKKK',
    '{{deaths}} mortes? O inimigo já salvou teu contato como patrocinador.',
    'Foi de {{personagem}} ou de motoboy? Só entregou KKKKK',
    'Esse {{frag}} veio com frete grátis pro time inimigo.',
    'O respawn já está te chamando de cliente fiel, {{nick}}.',
    'Jogou {{duracao}} e o destaque foi o caminho da base KKKKK',
    'A {{lane}} virou rodízio e {{nick}} bancou a conta.',
  ],
  carry: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    '{{frag}} de {{personagem}}? Pode guardar a entrevista, amanhã tem mais.',
    'Carregou hoje só pra justificar as próximas dez partidas KKKKK',
    '{{nick}} resolveu ligar o monitor. O grupo agradece.',
    'Boa partida. Já pode voltar ao desempenho habitual.',
    '{{kills}} abates e já está se achando no mundial KKKKK',
    'O {{personagem}} fez a parte dele. Agora explica as outras partidas.',
    'Com {{gold}} de gold até eu... mentira, eu não fazia isso não KKKKK',
  ],
  support: [
    'CARREGOU NA ASSISTÊNCIA E AINDA VÃO CULPAR O SUP KKKKK',
    '{{assists}} assistências e nem um obrigado. Vida de sup.',
    '{{nick}} fez {{frag}} e ainda teve que ser babá do ADC KKKKK',
    'O time levou os abates, {{personagem}} levou o trabalho.',
    'Visão de jogo, {{assists}} assistências e zero reconhecimento. Clássico.',
    'Se assistência pagasse aluguel, {{nick}} comprava o mapa.',
  ],
  normal: [
    'O IMPORTANTE É SE DIVERTIR... FOI DIVERTIDO PRA QUEM? KKKKK',
    '{{frag}}: participou da partida e do grupo, pelo menos.',
    'Nem herói, nem vilão. {{nick}} foi o figurante da {{lane}}.',
    'O {{personagem}} entrou, jogou e foi embora. Cinema.',
    '{{duracao}} de partida pra render esse print KKKKK',
    'Essa partida ficou na média. A resenha, infelizmente, não.',
  ],
};
// Frases padrão da versão das faixas de KDA, só para atualizar quem nunca editou.
const LOL_PHRASES_KDA_V1 = {
  feed: [
    'KKKKKKKKKKKKK FEEDOU DEMAIS',
    '{{nick}} abriu uma franquia de buffet na {{lane}} KKKKK',
    '{{deaths}} mortes? O inimigo já salvou teu contato como patrocinador.',
    'Foi de {{personagem}} ou de motoboy? Só entregou KKKKK',
    'Esse {{frag}} veio com frete grátis pro time inimigo.',
    'O respawn já está te chamando de cliente fiel, {{nick}}.',
    'Jogou {{duracao}} e o destaque foi o caminho da base KKKKK',
    'A {{lane}} virou rodízio e {{nick}} bancou a conta.',
  ],
  carry: [
    'JOGOU BEM, MAS SEGURA A EMOÇÃO KKKKK',
    '{{frag}} de {{personagem}} foi bonito. A entrevista fica pra outra hora.',
    'KDA {{kda}}: pode comemorar, {{nick}}, mas sem discurso de campeão.',
    'Hoje {{nick}} ajudou de verdade. Repete amanhã pra gente acreditar.',
    'Boa partida! Já pode ganhar um elogio e voltar pra fila.',
    '{{kills}} abates e uma boa atuação. Calma que ainda não é o mundial KKKKK',
    'O {{personagem}} trabalhou bem hoje. Crédito onde é devido.',
    'Mandou bem com {{frag}}. O grupo reconhece, mas não vai fazer estátua.',
  ],
  support: [
    'BOM TRABALHO, SUP. ELOGIO LIBERADO, MAS SEM SE ACHAR KKKKK',
    '{{assists}} assistências e KDA {{kda}}. Pode aceitar o obrigado, {{nick}}.',
    '{{personagem}} ajudou o time de verdade. Hoje o sup merece crédito.',
    '{{frag}} na SUP foi uma boa participação. A estátua ainda não vem.',
    'Mandou bem no apoio, {{nick}}. Amanhã tem que repetir.',
    'O grupo reconhece esse KDA {{kda}}. Só não vai pedir aumento KKKKK',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}: tá ok, {{nick}}. Fez a parte que era sua.',
    '{{frag}} de {{personagem}}. Serviço cumprido, sem faixa de MVP.',
    'Participou bem o suficiente. Pode guardar o discurso KKKKK',
    'Fez o básico na {{lane}}. O grupo agradece sem fazer festa.',
    'Tá dentro do esperado. Mais uma na conta e segue o jogo.',
  ],
};

// Frases ácidas (10/11/2026), só para atualizar quem nunca editou.
const LOL_PHRASES_ACID_V1 = {
  feed: [
    'KKKKKKKKKKKKK FEEDOU DEMAIS',
    '{{deaths}} mortes. O inimigo já salvou {{nick}} nos contatos como patrocinador.',
    'Foi de {{personagem}} ou de motoboy? Só entregou KKKKK',
    'Esse {{frag}} devia vir com aviso de conteúdo sensível.',
    'O respawn já chama {{nick}} pelo nome.',
    'A {{lane}} virou rodízio e {{nick}} bancou a conta.',
    '{{personagem}} merecia um jogador melhor. Qualquer um, na real.',
    '{{duracao}} de partida e o maior feito de {{nick}} foi decorar o caminho da base.',
    'Com {{deaths}} mortes, o time inimigo devia dividir o MVP com você, {{nick}}.',
    'Desinstala o {{personagem}}. Aliás, desinstala o jogo, {{nick}}.',
    'KDA {{kda}}. Até minion tem mais impacto no mapa.',
    '{{nick}} não jogou de {{lane}}, jogou de ouro grátis pro adversário.',
    'Tava com o monitor desligado ou foi talento mesmo, {{nick}}?',
    'O {{personagem}} vai pedir troca de dono depois dessa.',
    '{{frag}}. Seus aliados merecem indenização por danos morais.',
  ],
  carry: [
    'TÁ, FOI BEM. NÃO SE ACOSTUMA KKKKK',
    '{{frag}} de {{personagem}}. Quem tava na conta, {{nick}}? Pode falar.',
    'KDA {{kda}}. Comemora rápido que amanhã volta ao normal.',
    'Carregou hoje pra justificar as próximas dez derrotas.',
    '{{kills}} abates e já tá se achando no mundial. Desce, {{nick}}.',
    'Boa partida. Guarda esse print, que vai demorar pra ter outro.',
    'Até que o {{personagem}} funcionou. Milagre registrado.',
    '{{nick}} jogou bem. Anota a data, que é evento raro.',
    '{{gold}} de gold e {{frag}}. Respeito, mas pouco.',
    'O time inimigo devia estar muito ruim pra deixar {{nick}} fazer {{frag}}.',
    'Elogio liberado só hoje. Amanhã o grupo volta a te zoar, {{nick}}.',
    'Tá bom, {{nick}}, toma um elogio. Mas devolve amanhã.',
  ],
  support: [
    'SUP CARREGOU E O ADC VAI DIZER QUE FOI ELE KKKKK',
    '{{assists}} assistências e ninguém agradeceu. Vida de sup, {{nick}}.',
    'Fez {{frag}} e ainda trocou a fralda do ADC. Respeito, mas sem exagero.',
    'O time pegou os abates, {{personagem}} pegou o trabalho todo.',
    'Se assistência pagasse aluguel, {{nick}} já tinha casa própria.',
    'KDA {{kda}} de sup. Hoje passa, mas não vira hábito, {{nick}}.',
    'Babá de luxo: {{assists}} assistências e paciência infinita.',
    'Jogou de sup e ganhou. Agora tenta não deixar subir pra cabeça.',
    '{{personagem}} segurou o time nas costas. A coluna não aguenta toda semana.',
    'Sup bom é sup calado. Toma o elogio e volta pra ward, {{nick}}.',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}. Nem fede nem cheira, {{nick}}.',
    '{{frag}} de {{personagem}}. Serviço de estagiário: fez, mas ninguém notou.',
    'Nem herói, nem vilão. {{nick}} foi figurante na {{lane}}.',
    '{{duracao}} de partida pra render esse print sem graça.',
    'O {{personagem}} entrou, jogou e ninguém lembra. Cinema mudo.',
    'Fez o básico na {{lane}}. Quer palmas pelo mínimo, {{nick}}?',
    '{{farm}} de farm e {{frag}}. Número de quem joga no piloto automático.',
    'Partida nota 5. E nota 5 aqui é reprovação, {{nick}}.',
    'KDA {{kda}}: não atrapalhou. Esse é o elogio máximo que dá pra fazer.',
    '{{resultado}} com {{frag}}. Até o placar ficou com preguiça de comentar.',
    'Jogou pro gasto. Igual café de padaria: ninguém reclama, ninguém elogia.',
    '{{nick}} passou pela {{lane}} igual vento: ninguém sentiu nada.',
    'Bonitinho, mas ordinário. Próxima, {{nick}}.',
  ],
};

// Frases tóxicas (27/12/2026), padrão atual.
const LOL_PHRASES_TOXIC = {
  feed: [
    'KKKKKKKKKKKKK FEEDOU DEMAIS',
    '{{deaths}} mortes. Nem o time inimigo aguenta mais te matar, {{nick}}.',
    'Foi de {{personagem}} ou de saco de pancada? {{frag}} KKKKK',
    'Esse {{frag}} é crime. Alguém denuncia o {{nick}} por antijogo.',
    'O respawn já tem quarto reservado pro {{nick}}.',
    'A {{lane}} virou self-service e {{nick}} era o prato principal.',
    '{{personagem}} merecia um jogador. Ganhou o {{nick}}.',
    '{{duracao}} de partida e {{nick}} passou metade olhando a tela cinza.',
    'Com {{deaths}} mortes, o inimigo devia te pagar salário, {{nick}}.',
    'Desinstala o {{personagem}}. Desinstala o jogo. Vende o PC, {{nick}}.',
    'KDA {{kda}}. Um AFK teria ajudado mais o time.',
    '{{nick}} não jogou de {{lane}}, jogou de entregador do time adversário.',
    'O {{personagem}} vai pedir medida protetiva contra você depois dessa.',
    '{{frag}}. Seus aliados vão precisar de terapia, {{nick}}.',
    'Volta pro ferro, {{nick}}. Lá pelo menos todo mundo é igual a você.',
  ],
  carry: [
    'TÁ, FOI BEM. ATÉ RELÓGIO PARADO ACERTA DUAS VEZES POR DIA KKKKK',
    '{{frag}} de {{personagem}}. Quem jogou na sua conta, {{nick}}? Fala o nome.',
    'KDA {{kda}}. Aproveita, que amanhã você volta a ser você.',
    'Carregou hoje pra compensar as últimas vinte vergonhas.',
    '{{kills}} abates e já quer ser chamado de pro player. Senta, {{nick}}.',
    'Boa partida. Emoldura esse print, que outro igual só ano que vem.',
    'O {{personagem}} funcionou sozinho. Você só segurou o mouse.',
    '{{nick}} jogou bem. Alguém chama a imprensa, é notícia.',
    '{{gold}} de gold e {{frag}}. O inimigo devia estar jogando com o pé.',
    'Fez {{frag}} contra quem? Bots no intermediário?',
    'Elogio com prazo de validade: vence na próxima fila, {{nick}}.',
    'Toma um elogio, {{nick}}. Usado, amassado, mas é o que tem.',
  ],
  support: [
    'SUP CARREGOU E O ADC JÁ TÁ CONTANDO VANTAGEM KKKKK',
    '{{assists}} assistências e quase nenhum abate. Você é a babá do time, {{nick}}.',
    'Fez {{frag}} e ainda trocou a fralda do ADC. Paciência de santo.',
    'O time pegou a glória, {{personagem}} pegou a louça pra lavar.',
    'Se assistência pagasse, {{nick}} ainda ia estar devendo. Mas foi bem.',
    'KDA {{kda}} de sup. Não se empolga, ninguém assiste sup jogar.',
    'Babá premium: {{assists}} assistências e nenhum agradecimento. Merecido.',
    'Ganhou de sup. Agora volta a carregar ward que é o seu lugar, {{nick}}.',
    '{{personagem}} carregou o time. O ADC vai dizer que foi ele, claro.',
    'Sup bom é sup calado. Pega o elogio e some, {{nick}}.',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}. Nem fede nem cheira. Tipo você, {{nick}}.',
    '{{frag}} de {{personagem}}. Se sumisse da partida, ninguém ia notar.',
    'Nem herói, nem vilão. {{nick}} foi o poste da {{lane}}.',
    '{{duracao}} da vida jogados fora pra esse {{frag}}.',
    'O {{personagem}} entrou, jogou e ninguém lembra. Igual seu elo.',
    'Fez o básico na {{lane}} e quer palmas. Ninguém vai bater, {{nick}}.',
    '{{farm}} de farm e {{frag}}. Número de quem joga vendo série.',
    'Partida nota 5. Aqui 5 é reprovação e humilhação pública, {{nick}}.',
    'KDA {{kda}}: não atrapalhou muito. Que orgulho, hein.',
    '{{resultado}} com {{frag}}. Nem pra zoeira você serve direito.',
    'Jogou pro gasto. Café de padaria frio: ninguém quer, mas tá ali.',
    '{{nick}} passou pela {{lane}} igual vento: inútil e ninguém sentiu.',
    'Medíocre com convicção. Próxima, {{nick}}.',
  ],
};

const DEFAULT_CONFIG = {
  templates: [
    {
      id: 'resumo-completo', name: 'Resumo completo', enabled: true,
      text: [
        '🎮 Jogo: {{jogo}}', 'Modo: {{modo}}', 'Resultado: {{resultado}} {{resultado_emoji}}',
        'Player: {{player}}', 'Frag: {{frag}}', 'Personagem: {{personagem}}',
        'Farm: {{farm}} CS', 'Lane: {{lane}}', 'GOLD: {{gold}}', '', '{{zoeira}}',
      ].join('\n'),
    },
    {
      id: 'placar-do-grupo', name: 'Placar do grupo', enabled: false,
      text: [
        '📣 SAIU O PLACAR DO {{jogo}}!', 'Modo: {{modo}}', '{{resultado_emoji}} {{player}}: {{resultado}}',
        '⚔️ {{personagem}} na {{lane}} — {{frag}}',
        '🌾 {{farm}} CS · 💰 {{gold}} de gold · ⏱️ {{duracao}}', '', '{{zoeira}}',
      ].join('\n'),
    },
    {
      id: 'pos-game', name: 'Resenha pós-game', enabled: false,
      text: [
        '🗞️ Boletim do pós-game | {{jogo}}', 'Modo: {{modo}}',
        '{{nick}} escolheu {{personagem}}, foi de {{lane}} e terminou {{frag}}.',
        '{{resultado}} {{resultado_emoji}} em {{duracao}}.',
        'Farm: {{farm}} CS | Gold: {{gold}} | KDA: {{kda}}', '', '{{zoeira}}',
      ].join('\n'),
    },
  ],
  phrases: LOL_PHRASES_TOXIC,
};

export function getDefaultMessageConfig() { return structuredClone(DEFAULT_CONFIG); }
export function getLegacyPhrasePools() { return structuredClone(LEGACY_PHRASE_POOLS); }
function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function assertKeys(value, expected, label) {
  if (!record(value)) throw new MessageConfigError(`${label} deve ser um objeto.`);
  const keys = Object.keys(value);
  if (keys.length !== expected.length || keys.some(key => !expected.includes(key))) {
    throw new MessageConfigError(`${label} tem campos ausentes ou não permitidos.`);
  }
}
export function validateText(text, { label, max, phrase = false }, allowedKeys = VARIABLE_KEYS) {
  if (typeof text !== 'string' || !text.trim() || text.length > max) {
    throw new MessageConfigError(`${label} deve ter entre 1 e ${max} caracteres.`);
  }
  if (phrase && /[\r\n\u2028\u2029]/.test(text)) throw new MessageConfigError(`${label} deve ocupar uma única linha.`);
  const tokens = /\{\{([\s\S]*?)\}\}/g;
  let token;
  while ((token = tokens.exec(text)) !== null) {
    const key = token[1].trim();
    if (!/^[a-z][a-z0-9_]*$/.test(key) || !allowedKeys.has(key)) {
      throw new MessageConfigError(`${label}: variável não permitida: ${token[0]}. Use os campos da lista.`);
    }
    if (phrase && key === 'zoeira') throw new MessageConfigError(`${label}: {{zoeira}} só pode ser usado no modelo da mensagem.`);
  }
  const remaining = text.replace(tokens, '');
  if (remaining.includes('{{') || remaining.includes('}}')) {
    throw new MessageConfigError(`${label}: variável incompleta. Use o formato {{lane}}.`);
  }
  return text;
}

function estimatedLength(text, budgets) {
  let length = text.length;
  for (const token of text.matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g)) {
    length += budgets[token[1]] - token[0].length;
  }
  return length;
}

/** Fórmula única de KDA, compartilhada por todos os jogos: (abates + assistências) / máx(1, mortes). */
export function calculateKda(match = {}) {
  return (integer(match.kills) + integer(match.assists)) / Math.max(1, integer(match.deaths));
}
export const formatKda = match => calculateKda(match).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function formatMatchDate(value) {
  const end = new Date(value);
  return Number.isNaN(end.getTime()) ? 'N/A' : new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(end);
}
export function splitPlayerName(value) {
  const player = String(value || 'Jogador');
  const separator = player.lastIndexOf('#');
  return { player, nick: separator < 0 ? player : player.slice(0, separator), tag: separator < 0 ? '' : player.slice(separator + 1) };
}

/** Elogio na partida do LoL: KDA de pelo menos 4 e vitória. Derrota com KDA alto fica em obrigação. */
export const LOL_PRAISE_MIN_KDA = 4;
export function classifyPerformance(match) {
  const kda = calculateKda(match);
  if (kda < 1) return 'feed';
  if (kda < LOL_PRAISE_MIN_KDA || match.win !== true) return 'normal';
  return match.lane === 'SUP' ? 'support' : 'carry';
}

export function selectIndex(seed, size) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  return (hash >>> 0) % size;
}
export function render(text, values) {
  // Substitute authored tokens once. Braces inside API values remain literal text.
  return text.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (_token, key) => values[key]);
}
function matchValues(match) {
  const kills = integer(match.kills), deaths = integer(match.deaths), assists = integer(match.assists);
  const seconds = integer(match.durationSeconds);
  const { player, nick, tag } = splitPlayerName(match.playerName);
  return {
    jogo: 'LOL', modo: gameModeLabel(match), resultado: match.win ? 'VITÓRIA' : 'DERROTA', resultado_emoji: match.win ? '🟢' : '🔴',
    player, nick, tag,
    frag: `${kills}/${deaths}/${assists}`, kills: String(kills), deaths: String(deaths), assists: String(assists),
    kda: formatKda(match),
    personagem: String(match.champion || 'Desconhecido'), farm: String(integer(match.cs)), lane: String(match.lane || 'N/A'),
    gold: integer(match.gold).toLocaleString('pt-BR'), gold_bruto: String(integer(match.gold)),
    duracao: `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
    duracao_segundos: String(seconds), data: formatMatchDate(match.endedAt), partida_id: String(match.riotMatchId || match.id || 'N/A'),
  };
}

function lolPreviewMatch(scenario) {
  const scenarios = {
    feed: { champion: 'Yasuo', kills: 1, deaths: 8, assists: 3, cs: 124, gold: 10_000, lane: 'MID', win: false },
    carry: { champion: 'Jinx', kills: 15, deaths: 2, assists: 8, cs: 242, gold: 18_500, lane: 'ADC', win: true },
    support: { champion: 'Lulu', kills: 1, deaths: 3, assists: 24, cs: 32, gold: 9_850, lane: 'SUP', win: true },
    normal: { champion: 'Yasuo', kills: 1, deaths: 5, assists: 9, cs: 124, gold: 10_000, lane: 'MID', win: false },
  };
  if (!Object.hasOwn(scenarios, scenario)) throw new MessageConfigError('Escolha uma prévia: feed, carry, support ou normal.');
  return {
    id: `preview-${scenario}`, playerName: 'SeuAmigo#BR1',
    durationSeconds: 1800, endedAt: new Date().toISOString(), queueId: 420, gameMode: 'CLASSIC',
    ...scenarios[scenario],
  };
}

/**
 * Motor de mensagens de um jogo. Cada jogo fornece o próprio perfil (variáveis, categorias de zoeira,
 * modelos padrão, valores da partida e prévias); validação, escolha determinística e renderização são comuns.
 */
export function createMessageEngine(profile) {
  const { game, variables, categories, budgets, defaults, values: valuesFor, classify, previewMatch, ui, previousPhrases = [], footer = '' } = profile;
  // Rodapé fixo exigido por um provedor de dados (ex.: crédito da stats.cc): fica fora do editor e não pode ser removido.
  const suffix = footer ? `\n\n${footer}` : '';
  const keys = new Set(variables.map(variable => variable.key));

  function validateExpansionLengths(templates, phrases) {
    const phraseBudgets = Object.fromEntries(categories.map(category => [
      category, Math.max(...phrases[category].map(phrase => estimatedLength(phrase, budgets))),
    ]));
    for (const template of templates) {
      for (const category of categories) {
        if (estimatedLength(template.text, { ...budgets, zoeira: phraseBudgets[category] }) + suffix.length > 10000) {
          throw new MessageConfigError(`A variação “${template.name}” pode ultrapassar 10.000 caracteres ao preencher os dados e a zoeira. Reduza a repetição de campos ou frases.`);
        }
      }
    }
  }

  function validateConfig(config) {
    assertKeys(config, ['templates', 'phrases'], 'A configuração das mensagens');
    if (!Array.isArray(config.templates) || config.templates.length < 1 || config.templates.length > 10) {
      throw new MessageConfigError('Cadastre entre 1 e 10 variações de mensagem.');
    }
    const ids = new Set();
    const templates = config.templates.map((template, index) => {
      const label = `A variação ${index + 1}`;
      assertKeys(template, ['id', 'name', 'enabled', 'text'], label);
      if (typeof template.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(template.id) || ids.has(template.id)) {
        throw new MessageConfigError(`${label} precisa de um identificador válido e exclusivo.`);
      }
      ids.add(template.id);
      if (typeof template.name !== 'string' || !template.name.trim() || template.name.trim().length > 60) {
        throw new MessageConfigError(`${label} precisa de um nome com até 60 caracteres.`);
      }
      if (typeof template.enabled !== 'boolean') throw new MessageConfigError(`${label} precisa informar se está ativa.`);
      return {
        id: template.id, name: template.name.trim(), enabled: template.enabled,
        text: validateText(template.text, { label: `O texto de “${template.name.trim()}”`, max: 3000 }, keys),
      };
    });
    if (!templates.some(template => template.enabled)) throw new MessageConfigError('Mantenha pelo menos uma variação de mensagem ativa.');
    assertKeys(config.phrases, categories, 'As categorias de zoeira');
    const phrases = {};
    for (const category of categories) {
      const pool = config.phrases[category];
      if (!Array.isArray(pool) || pool.length < 1 || pool.length > 30) {
        throw new MessageConfigError(`A categoria ${category} deve ter entre 1 e 30 frases.`);
      }
      phrases[category] = pool.map((phrase, index) => validateText(phrase, {
        label: `A frase ${index + 1} da categoria ${category}`, max: 300, phrase: true,
      }, keys).trim());
    }
    validateExpansionLengths(templates, phrases);
    return { templates, phrases };
  }

  function formatMessage(match, { config, phrase, templateId, phraseIndex } = {}) {
    const selectedConfig = validateConfig(config === undefined ? structuredClone(defaults) : config);
    const category = classify(match);
    const seed = String(match.riotMatchId || match.id || match.playerName || 'partida');
    const enabled = selectedConfig.templates.filter(template => template.enabled);
    const template = templateId === undefined
      ? enabled[config === undefined ? 0 : selectIndex(`modelo:${seed}`, enabled.length)]
      : selectedConfig.templates.find(template => template.id === templateId);
    if (!template) throw new MessageConfigError('Variação de mensagem não encontrada.');
    const pool = selectedConfig.phrases[category];
    if (phraseIndex !== undefined && (!Number.isInteger(phraseIndex) || phraseIndex < 0 || phraseIndex >= pool.length)) {
      throw new MessageConfigError('Escolha uma frase válida para a categoria desta partida.');
    }
    const selectedPhraseIndex = phraseIndex ?? (config === undefined ? 0 : selectIndex(`frase:${category}:${seed}`, pool.length));
    const phraseText = phrase === undefined ? pool[selectedPhraseIndex]
      : validateText(phrase, { label: 'A frase personalizada', max: 300, phrase: true }, keys);
    const values = valuesFor(match);
    values.zoeira = render(phraseText, values);
    const message = render(template.text, values) + suffix;
    if (message.length > 10000) throw new MessageConfigError('A mensagem pronta excede 10.000 caracteres. Reduza o modelo ou a frase.');
    return { message, category, templateId: template.id, templateName: template.name, phraseIndex: selectedPhraseIndex, values };
  }

  function createPreview(scenario = 'feed', options = {}) {
    const match = previewMatch(scenario);
    return { match, ...formatMessage(match, options) };
  }

  return {
    game, variables, categories, ui, classify, validateConfig, formatMessage, createPreview, footer,
    defaultConfig: () => structuredClone(defaults),
    /** Versões antigas das frases padrão; só servem para atualizar categorias nunca editadas. */
    previousPhrasePools: () => structuredClone(previousPhrases),
  };
}

const lolEngine = createMessageEngine({
  game: 'lol', variables: MESSAGE_VARIABLES, categories: CATEGORIES, budgets: VALUE_LENGTH_BUDGETS,
  defaults: DEFAULT_CONFIG, values: matchValues, classify: classifyPerformance, previewMatch: lolPreviewMatch,
  previousPhrases: [LOL_PHRASES_KDA_V1, LEGACY_PHRASE_POOLS, LOL_PHRASES_ACID_V1],
  ui: {
    categories: [
      { key: 'feed', label: 'Zoeira', range: 'KDA < 1', band: 'feed' },
      { key: 'normal', label: 'Obrigação', range: 'KDA ≥ 1 sem elogio (KDA < 4 ou derrota)', band: 'normal' },
      { key: 'carry', label: 'Elogio', range: 'KDA ≥ 4 e vitória', band: 'carry' },
      { key: 'support', label: 'Elogio ao suporte', range: 'KDA ≥ 4 e vitória · SUP', band: 'carry' },
    ],
    scenarios: [
      { key: 'feed', label: 'Zoeira · 1/8/3 · KDA 0,50' },
      { key: 'normal', label: 'Obrigação · 1/5/9 · KDA 2,00' },
      { key: 'carry', label: 'Elogio · 15/2/8 · KDA 11,50' },
      { key: 'support', label: 'Elogio ao suporte · 1/3/24 · KDA 8,33' },
    ],
  },
});

export const lolMessages = lolEngine;
export const validateMessageConfig = lolEngine.validateConfig;
export const formatMessage = lolEngine.formatMessage;
export const createPreview = lolEngine.createPreview;
