import { calculateKda, createMessageEngine, formatKda, formatMatchDate, MessageConfigError } from './message.js';

// Mensagens do Counter-Strike 2: variáveis, modelos e zoeiras próprios. A validação, a escolha
// determinística e a renderização vêm do motor comum em message.js.
const integer = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
};

export const CS2_MESSAGE_VARIABLES = [
  { key: 'jogo', label: 'Jogo', description: 'Nome do jogo da partida.', example: 'CS2' },
  { key: 'modo', label: 'Modo de jogo', description: 'Premier ou Competitivo.', example: 'Premier' },
  { key: 'resultado', label: 'Resultado', description: 'Vitória, derrota ou empate do jogador.', example: 'DERROTA' },
  { key: 'resultado_emoji', label: 'Emoji do resultado', description: '🟢 para vitória, 🔴 para derrota ou 🟡 para empate.', example: '🔴' },
  { key: 'player', label: 'Player', description: 'Nome do jogador na Steam.', example: 'SeuAmigo' },
  { key: 'nick', label: 'Nick', description: 'Mesmo nome do jogador, para frases e textos curtos.', example: 'SeuAmigo' },
  { key: 'frag', label: 'Frag', description: 'Abates, mortes e assistências juntos.', example: '8/17/3' },
  { key: 'kills', label: 'Abates', description: 'Quantidade de abates.', example: '8' },
  { key: 'deaths', label: 'Mortes', description: 'Quantidade de mortes.', example: '17' },
  { key: 'assists', label: 'Assistências', description: 'Quantidade de assistências.', example: '3' },
  { key: 'kda', label: 'KDA', description: '(Abates + assistências) dividido pelas mortes; usa 1 se não houve mortes.', example: '0,65' },
  { key: 'mapa', label: 'Mapa', description: 'Nome do mapa, como Mirage ou Inferno.', example: 'Inferno' },
  { key: 'placar', label: 'Placar', description: 'Rounds da equipe do jogador × rounds do adversário.', example: '7 x 13' },
  { key: 'adr', label: 'ADR', description: 'Dano médio por round, informado pelo Leetify.', example: '54,3' },
  { key: 'dano', label: 'Dano total', description: 'Dano total causado na partida.', example: '1.086' },
  { key: 'rounds', label: 'Rounds', description: 'Quantidade de rounds jogados.', example: '20' },
  { key: 'mvps', label: 'MVPs', description: 'Estrelas de MVP conquistadas.', example: '1' },
  { key: 'hs', label: 'Headshots', description: 'Percentual de abates com tiro na cabeça.', example: '38%' },
  { key: 'data', label: 'Data da partida', description: 'Encerramento da partida no horário de São Paulo.', example: '06/11/2026, 09:00' },
  { key: 'partida_id', label: 'Código da partida', description: 'Código de compartilhamento da partida na Valve.', example: 'CSGO-AAAAA-BBBBB-CCCCC-DDDDD-EEEEE' },
  { key: 'zoeira', label: 'Zoeira', description: 'Uma frase da categoria de desempenho desta partida.', example: 'KKKKKKKKKKKKK FOI FIGURANTE EM INFERNO' },
];

const CATEGORIES = ['feed', 'normal', 'carry'];
const VALUE_LENGTH_BUDGETS = {
  jogo: 10, modo: 20, resultado: 10, resultado_emoji: 2, player: 64, nick: 64, frag: 32, kills: 10,
  deaths: 10, assists: 10, kda: 20, mapa: 40, placar: 20, adr: 20, dano: 20, rounds: 10, mvps: 10,
  hs: 10, data: 25, partida_id: 64,
};

// Frases padrão da primeira versão do CS2, só para atualizar quem nunca editou.
const CS2_PHRASES_V1 = {
  feed: [
    'KKKKKKKKKKKKK {{nick}} FOI FIGURANTE EM {{mapa}}',
    '{{deaths}} mortes? O inimigo já te chama de loja de conveniência, {{nick}}.',
    '{{adr}} de ADR em {{mapa}}. Era pra ser dano ou cócegas? KKKKK',
    '{{frag}} no {{modo}}. Vai treinar spray no deathmatch, {{nick}}.',
    'O {{mapa}} agradece o buffet que {{nick}} serviu pro time inimigo.',
    'KDA {{kda}}: o time jogou com um a menos e ainda deu pra ouvir você no chat KKKKK',
    '{{nick}} entrou no bomb site só pra dar bom dia pro adversário.',
    'Com {{adr}} de ADR até o bot do casual joga melhor KKKKK',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}: tá ok, {{nick}}. Fez a parte que era sua em {{mapa}}.',
    '{{frag}} e {{adr}} de ADR. Serviço cumprido, sem faixa de MVP.',
    'Nem herói, nem vilão. {{nick}} foi o figurante em {{mapa}}.',
    'Placar {{placar}}. A resenha foi mais disputada que a partida KKKKK',
    'Tá dentro do esperado. Mais uma na conta e segue o jogo.',
  ],
  carry: [
    'JOGOU BEM, MAS SEGURA A EMOÇÃO KKKKK',
    '{{frag}} em {{mapa}} foi bonito. A entrevista fica pra outra hora.',
    'KDA {{kda}} e {{adr}} de ADR: pode comemorar, {{nick}}, mas sem discurso de campeão.',
    'Hoje {{nick}} carregou de verdade. Repete amanhã pra gente acreditar.',
    '{{kills}} abates e uma boa atuação. Calma que ainda não é o Major KKKKK',
    'Mandou bem com {{frag}}. O grupo reconhece, mas não vai fazer estátua.',
    '{{dano}} de dano em {{mapa}}. O time agradece e o adversário nem tanto.',
    'Boa partida! Já pode ganhar um elogio e voltar pra fila.',
  ],
};

// Frases ácidas (10/11/2026), só para atualizar quem nunca editou.
const CS2_PHRASES_ACID_V1 = {
  feed: [
    'KKKKKKKKKKKKK {{nick}} FOI FIGURANTE EM {{mapa}}',
    '{{deaths}} mortes. O inimigo já chama {{nick}} de caixa eletrônico.',
    '{{adr}} de ADR. Era pra causar dano ou fazer cosquinha?',
    '{{frag}} no {{modo}}. Deathmatch existe pra isso, {{nick}}. Usa.',
    'O {{mapa}} agradece o buffet que {{nick}} serviu pro time inimigo.',
    'KDA {{kda}}. O time jogou 4 contra 5 e ainda teve que te ouvir no chat.',
    '{{nick}} entrou no bomb só pra dar bom dia pro adversário.',
    'Com {{adr}} de ADR até bot do casual tem mais impacto.',
    'Comprou arma pra quê? Era só dropar direto pro inimigo, {{nick}}.',
    '{{deaths}} mortes em {{mapa}}. Tá treinando pra ser alvo de treino?',
    'Mira no chão, cabeça no mundo da lua. {{frag}}.',
    '{{nick}} rushou sozinho, morreu sozinho e vai chorar sozinho.',
    'Esse {{frag}} merece ser apagado do histórico e da memória do grupo.',
    'Seu mouse pediu demissão no meio da partida, {{nick}}?',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}. Nem fede nem cheira, {{nick}}.',
    '{{frag}} e {{adr}} de ADR. Serviço de estagiário: fez, mas ninguém notou.',
    'Nem herói, nem vilão. {{nick}} foi figurante em {{mapa}}.',
    'Placar {{placar}}. A resenha foi mais disputada que a partida.',
    'Jogou pro gasto. Igual café de padaria: ninguém reclama, ninguém elogia.',
    '{{adr}} de ADR. Dano de quem fica escondido no fundo do bomb.',
    'KDA {{kda}}: não atrapalhou. Esse é o elogio máximo que dá pra fazer.',
    'Partida nota 5 em {{mapa}}. E nota 5 aqui é reprovação, {{nick}}.',
    '{{nick}} trocou um por um a partida inteira. Isso é jogar ou contabilidade?',
    'Esperou o time morrer primeiro pra pegar os frags? Esse {{frag}} entrega.',
    '{{resultado}} em {{mapa}} e ninguém vai lembrar da sua participação.',
    '{{hs}} de HS. Mirou no peito igual quem tem medo de acertar.',
  ],
  carry: [
    'TÁ, FOI BEM. NÃO SE ACOSTUMA KKKKK',
    '{{frag}} em {{mapa}}. Quem tava na conta, {{nick}}? Pode falar.',
    'KDA {{kda}} e {{adr}} de ADR. Comemora rápido que amanhã volta ao normal.',
    '{{kills}} abates e já tá se achando no Major. Desce, {{nick}}.',
    'Boa partida. Guarda esse print, que vai demorar pra ter outro.',
    '{{dano}} de dano em {{mapa}}. O adversário vai pedir revisão de demo.',
    '{{nick}} jogou bem. Anota a data, que é evento raro.',
    '{{mvps}} MVPs. Tá bom, toma um elogio, mas devolve amanhã.',
    'O time inimigo devia estar de olho fechado pra deixar {{nick}} fazer {{frag}}.',
    'Elogio liberado só hoje. Amanhã o grupo volta a te zoar, {{nick}}.',
    '{{hs}} de HS. Suspeito. Alguém confere essa config aí.',
    'Carregou hoje pra justificar as próximas dez derrotas.',
  ],
};

// Frases tóxicas (27/12/2026), padrão atual.
const CS2_PHRASES_TOXIC = {
  feed: [
    'KKKKKKKKKKKKK {{nick}} FOI DECORAÇÃO EM {{mapa}}',
    '{{deaths}} mortes. O inimigo farmou {{nick}} igual bot de treino.',
    '{{adr}} de ADR. Tava atirando ou só fazendo barulho, {{nick}}?',
    '{{frag}} no {{modo}}. Volta pro Deathmatch e não sai de lá até aprender.',
    'O {{mapa}} inteiro sabe onde {{nick}} morre. Inclusive o time inimigo.',
    'KDA {{kda}}. Seu time jogou 4 contra 6, contando você do lado de lá.',
    '{{nick}} entrou no bomb, deu bom dia e morreu. Educado e inútil.',
    'Com {{adr}} de ADR, um bot no Fácil te dá aula.',
    'Comprou arma pra quê? Entrega direto no spawn deles, economiza tempo.',
    '{{deaths}} mortes em {{mapa}}. Você é o alvo de treino oficial do servidor.',
    'Mira no chão, cérebro desligado. {{frag}}. Que vergonha, {{nick}}.',
    '{{nick}} rushou sozinho, morreu sozinho e ainda culpou o time.',
    'Esse {{frag}} tinha que ser apagado do histórico por pena.',
    'Teu mouse pediu demissão ou é ruim assim de fábrica, {{nick}}?',
  ],
  normal: [
    'NÃO FEZ MAIS QUE A OBRIGAÇÃO',
    'KDA {{kda}}. Nem fede nem cheira. Tipo você, {{nick}}.',
    '{{frag}} e {{adr}} de ADR. Se fosse um bot, ninguém ia notar diferença.',
    'Nem herói, nem vilão. {{nick}} foi um poste em {{mapa}}.',
    'Placar {{placar}}. A partida foi chata e você ajudou nisso.',
    'Jogou pro gasto. Café de padaria frio: ninguém quer, mas tá ali.',
    '{{adr}} de ADR. Dano de quem passa o round escondido no fundo do bomb.',
    'KDA {{kda}}: não atrapalhou muito. Que orgulho, hein.',
    'Partida nota 5 em {{mapa}}. Aqui 5 é reprovação e humilhação pública.',
    '{{nick}} trocou um por um a partida inteira. Contador, não jogador.',
    'Esperou o time morrer pra pegar frag de saída. Esse {{frag}} não engana ninguém.',
    '{{resultado}} em {{mapa}} e sua participação foi decorativa.',
    '{{hs}} de HS. Mira no peito de quem tem medo de acertar a cabeça.',
  ],
  carry: [
    'TÁ, FOI BEM. ATÉ RELÓGIO PARADO ACERTA DUAS VEZES POR DIA KKKKK',
    '{{frag}} em {{mapa}}. Quem jogou na sua conta, {{nick}}? Fala o nome.',
    'KDA {{kda}} e {{adr}} de ADR. Aproveita, que amanhã você volta a ser você.',
    '{{kills}} abates e já quer convite pro Major. Senta, {{nick}}.',
    'Boa partida. Emoldura esse print, que outro igual só ano que vem.',
    '{{dano}} de dano em {{mapa}}. O adversário tá pedindo Overwatch na sua conta.',
    '{{nick}} jogou bem. Alguém chama a imprensa, é notícia.',
    '{{mvps}} MVPs. Elogio com prazo de validade: vence na próxima fila.',
    'Fez {{frag}} contra quem? Os caras estavam de monitor desligado?',
    'Carregou hoje pra compensar as últimas vinte vergonhas.',
    '{{hs}} de HS. Suspeito. Alguém confere esse PC aí.',
    'Toma um elogio, {{nick}}. Usado, amassado, mas é o que tem.',
  ],
};

const DEFAULT_CONFIG = {
  templates: [
    {
      id: 'resumo-completo', name: 'Resumo completo', enabled: true,
      text: [
        '🎮 Jogo: {{jogo}}', 'Modo: {{modo}}', 'Resultado: {{resultado}} {{resultado_emoji}}',
        'Mapa: {{mapa}}', 'Placar: {{placar}}', 'Player: {{player}}', 'Frag: {{frag}}',
        'KDA: {{kda}}', 'ADR: {{adr}}', '', '{{zoeira}}',
      ].join('\n'),
    },
    {
      id: 'placar-do-grupo', name: 'Placar do grupo', enabled: false,
      text: [
        '📣 SAIU O PLACAR DO {{jogo}}!', 'Modo: {{modo}} · {{mapa}}',
        '{{resultado_emoji}} {{player}}: {{resultado}} ({{placar}})', '⚔️ {{frag}} · KDA {{kda}}',
        '💥 ADR {{adr}} · {{dano}} de dano em {{rounds}} rounds', '', '{{zoeira}}',
      ].join('\n'),
    },
    {
      id: 'pos-game', name: 'Resenha pós-game', enabled: false,
      text: [
        '🗞️ Boletim do pós-game | {{jogo}}', 'Modo: {{modo}}',
        '{{nick}} jogou {{mapa}} e terminou {{frag}}.', '{{resultado}} {{resultado_emoji}} no placar {{placar}}.',
        'ADR: {{adr}} | HS: {{hs}} | MVPs: {{mvps}} | KDA: {{kda}}', '', '{{zoeira}}',
      ].join('\n'),
    },
  ],
  phrases: CS2_PHRASES_TOXIC,
};

/** Nome legível do mapa: `de_mirage` vira `Mirage`. */
export function mapLabel(map) {
  const name = String(map || '').trim().replace(/^(?:de|cs|ar|gd|dz)_/i, '').replace(/_/g, ' ');
  return name ? name.replace(/\b\p{L}/gu, letter => letter.toUpperCase()) : 'Desconhecido';
}

/** Elogio na partida do CS2: KDA de pelo menos 3 e vitória. Derrota ou empate com KDA alto fica em obrigação. */
export const CS2_PRAISE_MIN_KDA = 3;
export function classifyCs2Performance(match) {
  const kda = calculateKda(match);
  if (kda < 1) return 'feed';
  const won = match.result === 'win' || (match.result === undefined && match.win === true);
  return kda >= CS2_PRAISE_MIN_KDA && won ? 'carry' : 'normal';
}

function matchValues(match) {
  const kills = integer(match.kills), deaths = integer(match.deaths), assists = integer(match.assists);
  const player = String(match.playerName || 'Jogador');
  const result = match.result === 'win' || match.win === true ? 'win' : match.result === 'draw' ? 'draw' : 'loss';
  const adr = Number(match.adr);
  const hs = Number(match.headshotPercent);
  return {
    jogo: 'CS2', modo: String(match.mode || 'Premier'),
    resultado: { win: 'VITÓRIA', loss: 'DERROTA', draw: 'EMPATE' }[result],
    resultado_emoji: { win: '🟢', loss: '🔴', draw: '🟡' }[result],
    player, nick: player,
    frag: `${kills}/${deaths}/${assists}`, kills: String(kills), deaths: String(deaths), assists: String(assists),
    kda: formatKda(match), mapa: mapLabel(match.map), placar: String(match.score || 'N/A'),
    // Valores que a fonte não informou aparecem como N/A: nada é estimado.
    adr: Number.isFinite(adr) && match.adr !== null ? adr.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : 'N/A',
    dano: match.damage === null || match.damage === undefined ? 'N/A' : integer(match.damage).toLocaleString('pt-BR'),
    rounds: match.rounds === null || match.rounds === undefined ? 'N/A' : String(integer(match.rounds)),
    mvps: match.mvps === null || match.mvps === undefined ? 'N/A' : String(integer(match.mvps)),
    hs: Number.isFinite(hs) && match.headshotPercent !== null ? `${Math.round(hs)}%` : 'N/A',
    data: formatMatchDate(match.endedAt), partida_id: String(match.riotMatchId || match.id || 'N/A'),
  };
}

function previewMatch(scenario) {
  const scenarios = {
    feed: { map: 'de_inferno', kills: 8, deaths: 17, assists: 3, adr: 54.3, damage: 1086, rounds: 20, mvps: 1, headshotPercent: 38, score: '7 x 13', result: 'loss', win: false },
    normal: { map: 'de_mirage', kills: 15, deaths: 14, assists: 4, adr: 78.2, damage: 1877, rounds: 24, mvps: 3, headshotPercent: 44, score: '13 x 11', result: 'win', win: true },
    carry: { map: 'de_ancient', kills: 28, deaths: 11, assists: 6, adr: 112.4, damage: 2248, rounds: 20, mvps: 6, headshotPercent: 52, score: '13 x 7', result: 'win', win: true },
  };
  if (!Object.hasOwn(scenarios, scenario)) throw new MessageConfigError('Escolha uma prévia: feed, normal ou carry.');
  return {
    id: `preview-${scenario}`, game: 'cs2', playerName: 'SeuAmigo', mode: 'Premier',
    endedAt: new Date().toISOString(), ...scenarios[scenario],
  };
}

/** Campos da partida salva que alimentam a prévia (rota /api/message-preview com matchId). */
export const CS2_MATCH_FIELDS = ['playerName', 'map', 'mode', 'kills', 'deaths', 'assists', 'adr', 'damage', 'rounds',
  'mvps', 'headshotPercent', 'score', 'result', 'win', 'endedAt'];

export const cs2Messages = createMessageEngine({
  game: 'cs2', variables: CS2_MESSAGE_VARIABLES, categories: CATEGORIES, budgets: VALUE_LENGTH_BUDGETS,
  defaults: DEFAULT_CONFIG, values: matchValues, classify: classifyCs2Performance, previewMatch,
  previousPhrases: [CS2_PHRASES_V1, CS2_PHRASES_ACID_V1],
  ui: {
    categories: [
      { key: 'feed', label: 'Zoeira', range: 'KDA < 1', band: 'feed' },
      { key: 'normal', label: 'Obrigação', range: 'KDA ≥ 1 sem elogio (KDA < 3, derrota ou empate)', band: 'normal' },
      { key: 'carry', label: 'Elogio', range: 'KDA ≥ 3 e vitória', band: 'carry' },
    ],
    scenarios: [
      { key: 'feed', label: 'Zoeira · 8/17/3 · KDA 0,65' },
      { key: 'normal', label: 'Obrigação · 15/14/4 · KDA 1,36' },
      { key: 'carry', label: 'Elogio · 28/11/6 · KDA 3,09' },
    ],
  },
});
