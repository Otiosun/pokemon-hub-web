/**
 * O conteúdo dos Sistemas (o que estava em `SystemsPage.tsx`), palavra por palavra. Só mudam os preços premium
 * ("35 $" → "R$ 35,00", Decisão 13) e os números perdem o zero à esquerda. Cada guia vira uma lista de páginas
 * (blocos do conteúdo, nunca pedaços medidos da tela): a abertura, depois um bloco por página.
 */

/**
 * Arte de uma página: `src` inteira (o GIF só carrega na página aberta e nunca em movimento reduzido), `still` =
 * 1º quadro do GIF em webp (`null` para `.jpg`), `anim` = o mesmo GIF em WebP animado leve (até 720px de largura,
 * gerado localmente; `null` quando não fica menor), `thumb` = miniatura 88 × 88 do cartão.
 */
export type SystemsArt = {
  src: string;
  still: string | null;
  anim: string | null;
  thumb: string;
  alt: string;
};

export type SystemsPageBlock = {
  id: string;
  plate: string;
  title: string;
  art: SystemsArt | null;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  facts?: readonly { term: string; value: string }[];
  callout?: string;
  xp?: readonly { from: number; to: number; xp: number }[];
};

export type SystemsGuideKey = 'profissoes' | 'progressao' | 'treinamentos';

export type SystemsGuide = {
  key: SystemsGuideKey;
  route: string;
  title: string;
  plate: string;
  summary: string;
  cover: SystemsArt;
  pages: readonly SystemsPageBlock[];
};

const ROOT = '/systems-doc';

/** Os GIFs com versão em WebP animado bem mais leve (`public/systems-doc/anim/`); os outros ficam no GIF. */
const LIGHT_ANIM = new Set([
  '01-crie-seu-treinador',
  '30-progressao-abertura',
  '32-progressao-treinador',
  '37-progressao-xp',
  '40-treinamentos-abertura',
  '44-treino-resistencia',
]);

/** Arte local de `public/systems-doc/`: o quadro parado só existe para GIF. */
function art(file: string, alt: string): SystemsArt {
  const name = file.replace(/\.[a-z]+$/, '');
  return {
    src: `${ROOT}/${file}`,
    still: file.endsWith('.gif') ? `${ROOT}/still/${name}.webp` : null,
    anim: LIGHT_ANIM.has(name) ? `${ROOT}/anim/${name}.webp` : null,
    thumb: `${ROOT}/thumbs/${name}-88.webp`,
    alt,
  };
}

export const SYSTEMS_INTRO: {
  plate: string;
  title: string;
  paragraphs: readonly string[];
  art: SystemsArt;
  trainer: SystemsPageBlock;
} = {
  plate: 'POKÉMON BEYOND',
  title: 'SISTEMAS DA JORNADA',
  paragraphs: [
    'Bem-vindo a Pokémon Beyond, um RPG ambientado no universo Pokémon onde cada jogador constrói sua própria jornada. Explore regiões, conheça novos lugares, encontre Pokémon, forme sua equipe e viva histórias construídas a partir das suas próprias escolhas.',
    'O RPG combina narrativa, exploração e sistemas automatizados. A história acontece através das interações entre jogadores e narradores, enquanto o sistema registra sua jornada, Pokémon, itens, batalhas e progressão.',
  ],
  art: art('00-beyond-intro.jpg', 'Arte de abertura de Pokémon Beyond'),
  trainer: {
    id: 'crie-seu-treinador',
    plate: 'ANTES DA JORNADA',
    title: 'CRIE SEU TREINADOR',
    art: art('01-crie-seu-treinador.gif', 'Arte de criação do treinador em Pokémon Beyond'),
    paragraphs: [
      'Antes de começar sua jornada, crie o seu próprio treinador. Escolha seu nome, defina quem você será nesse mundo e prepare-se para escolher seu primeiro Pokémon.',
    ],
  },
};

type Profession = {
  id: string;
  name: string;
  tier: 'COMUM' | 'PREMIUM';
  ability?: string;
  description: string;
  details: readonly string[];
  file: string;
  price?: string;
};

/** As 10 profissões, na ordem de hoje: 7 comuns e 3 premium. */
export const PROFESSIONS: readonly Profession[] = [
  {
    id: 'criador',
    name: 'Criador',
    tier: 'COMUM',
    ability: 'Criador Pokémon',
    description:
      'Treinadores especializados nos cuidados e desenvolvimento dos Pokémon. Possuem maior experiência em criação, alimentação e manutenção de Pokémon.',
    details: ['Possui +10 espaços no Box, aumentando seu limite inicial de 30 para 40 Pokémon.'],
    file: '10-profissao-criador.jpg',
  },
  {
    id: 'pesquisador',
    name: 'Pesquisador',
    tier: 'COMUM',
    ability: 'Pesquisa de Campo',
    description:
      'Treinadores dedicados ao estudo e registro das espécies Pokémon. Conhecem melhor seus comportamentos, habitats e características.',
    details: [
      'Pode realizar 2 Pesquisas Pokédex por semana, escolhendo um Pokémon encontrado durante suas aventuras.',
      'Cada pesquisa consiste em uma pequena missão de observação, interação ou investigação relacionada ao Pokémon escolhido.',
      'Ao concluir, registra novas informações na Pokédex e recebe +50 XP.',
    ],
    file: '11-profissao-pesquisador.jpg',
  },
  {
    id: 'explorador',
    name: 'Explorador',
    tier: 'COMUM',
    ability: 'Exploração',
    description:
      'Treinadores que dedicam sua jornada à descoberta de regiões, cavernas, ruínas e áreas desconhecidas.',
    details: [
      'Permite acessar áreas secundárias e locais secretos que não ficam disponíveis para outros treinadores.',
      'O acesso depende de requisitos específicos, como Pokémon, missões concluídas ou passagens ocultas.',
      'Essas áreas podem conter Pokémon exclusivos, itens raros, missões e eventos especiais.',
    ],
    file: '12-profissao-explorador.jpg',
  },
  {
    id: 'ranger',
    name: 'Ranger',
    tier: 'COMUM',
    ability: 'Missões Ranger',
    description:
      'Treinadores especializados em proteger Pokémon e preservar áreas naturais. Atuam em resgates, investigações e ocorrências envolvendo Pokémon selvagens.',
    details: [
      'Recebe acesso ao Sistema de Missões Ranger, com missões exclusivas de resgate, proteção e investigação.',
    ],
    file: '13-profissao-ranger.jpg',
  },
  {
    id: 'pescador',
    name: 'Pescador',
    tier: 'COMUM',
    ability: 'Pesca',
    description:
      'Treinadores especializados em pesca e na captura de Pokémon encontrados em rios, lagos e mares.',
    details: [
      'A pesca utiliza um D20 para determinar o resultado de cada tentativa.',
      '1 tentativa por atividade de pesca.',
      'D20: 1–9 comum · 10–14 incomum · 15–17 raro · 18–19 muito raro · 20 especial.',
      'Cada ponto de pesca possui sua própria tabela de Pokémon e recompensas.',
    ],
    file: '14-profissao-pescador.jpg',
  },
  {
    id: 'artesao',
    name: 'Artesão',
    tier: 'COMUM',
    ability: 'Fabricação',
    description:
      'Treinadores especializados na fabricação e aprimoramento de objetos utilizados durante a jornada.',
    details: [
      'Possui acesso ao Sistema de Fabricação, transformando materiais em itens, equipamentos e Poké Bolas.',
      'No nível inicial, pode realizar 1 cena de fabricação de até 100 linhas por semana.',
      'Cada cena pode fabricar até 3 itens, desde que possua materiais e receita.',
    ],
    file: '15-profissao-artesao.gif',
  },
  {
    id: 'coordenador',
    name: 'Coordenador',
    tier: 'COMUM',
    ability: 'Contest',
    description:
      'Treinadores que dominam apresentações Pokémon, utilizando movimentos e estratégias para criar performances.',
    details: [
      'Possui acesso ao Sistema de Contests.',
      'No nível inicial, pode participar de 1 Contest por semana, em uma cena de até 100 linhas.',
      'A avaliação considera criatividade, movimentos, combinação entre treinador e Pokémon e proposta do Contest.',
      'Vitórias podem render Fitas, itens especiais, dinheiro e novas categorias.',
    ],
    file: '16-profissao-coordenador.jpg',
  },
  {
    id: 'fotografo',
    name: 'Fotógrafo',
    tier: 'PREMIUM',
    description:
      'Uma profissão exclusiva para treinadores que desejam registrar aquilo que normalmente passa despercebido.',
    details: [
      'Desbloqueia o Sistema de Fotografia, com mecânicas próprias, registros especiais e descobertas ao longo da aventura.',
      'Os registros podem revelar informações ocultas, acontecimentos raros e detalhes descobertos através da câmera.',
      'As fotografias podem ser adicionadas ao Álbum do Treinador.',
    ],
    file: '19-profissao-fotografo.jpg',
    price: 'R$ 35,00',
  },
  {
    id: 'campeao',
    name: 'Campeão',
    tier: 'PREMIUM',
    description: 'Forjado para a conquista e para a batalha desde o início de sua jornada.',
    details: [
      'Inicia sua jornada com 2 Pokémon iniciais de sua escolha.',
      'Desbloqueia vantagens especiais voltadas à evolução e ao combate.',
      'O documento prevê itens exclusivos, treinamentos especiais e acesso privilegiado a áreas e oportunidades de alto nível.',
    ],
    file: '20-profissao-campeao.jpg',
    price: 'R$ 40,00',
  },
  {
    id: 'colecionador-tcg',
    name: 'Colecionador — TCG',
    tier: 'PREMIUM',
    description:
      'Tenha acesso ao Sistema de Pokémon TCG, transformando a coleção de cartas em uma nova forma de progressão dentro do RPG.',
    details: [
      'Colecione cartas, participe de competições, realize trocas e expanda sua coleção.',
      'Determinadas quantidades ou combinações de cartas podem ser convertidas em Pokémon.',
      'Cartas raras e coleções avançadas podem desbloquear trocas e recompensas especiais.',
    ],
    file: '21-profissao-colecionador-tcg.jpg',
    price: 'R$ 35,00',
  },
];

function professionPage(profession: Profession): SystemsPageBlock {
  const fact = profession.price
    ? { term: 'PREÇO', value: profession.price }
    : profession.ability
      ? { term: 'HABILIDADE', value: profession.ability }
      : null;
  return {
    id: profession.id,
    plate: profession.tier,
    title: profession.name,
    art: art(profession.file, `Arte da profissão ${profession.name}`),
    paragraphs: [profession.description],
    bullets: profession.details,
    ...(fact ? { facts: [fact] } : {}),
  };
}

const XP_LEVELS = [
  { from: 1, to: 2, xp: 100 },
  { from: 2, to: 3, xp: 150 },
  { from: 3, to: 4, xp: 200 },
  { from: 4, to: 5, xp: 250 },
  { from: 5, to: 6, xp: 300 },
  { from: 6, to: 7, xp: 350 },
  { from: 7, to: 8, xp: 400 },
  { from: 8, to: 9, xp: 450 },
  { from: 9, to: 10, xp: 500 },
] as const;

/** Os 7 tipos de treinamento, na ordem de hoje. */
export const TRAININGS = [
  {
    id: 'combate',
    name: 'Treinamento de Combate',
    description:
      'Focado em estratégias, esquivas, posicionamento, leitura do adversário e tomada de decisão durante as batalhas.',
  },
  {
    id: 'movimentos',
    name: 'Treinamento de Movimentos',
    description:
      'Permite praticar e aperfeiçoar movimentos já conhecidos, trabalhando precisão, controle, potência e combinações.',
  },
  {
    id: 'resistencia',
    name: 'Treinamento de Resistência',
    description:
      'Voltado para suportar esforços prolongados e melhorar a capacidade do Pokémon de continuar lutando em situações difíceis.',
  },
  {
    id: 'velocidade',
    name: 'Treinamento de Velocidade',
    description: 'Exercícios de movimentação, reflexos, perseguição e reação a estímulos.',
  },
  {
    id: 'tecnica',
    name: 'Treinamento de Técnica',
    description:
      'Desenvolve o domínio de habilidades específicas do Pokémon e permite explorar novas maneiras de utilizá-las.',
  },
  {
    id: 'vinculo',
    name: 'Treinamento de Vínculo',
    description:
      'Cenas focadas na relação entre treinador e Pokémon, fortalecendo a cooperação e a confiança entre ambos.',
  },
  {
    id: 'especial',
    name: 'Treinamento Especial',
    description:
      'Métodos incomuns que exigem condições específicas, como locais, itens, NPCs ou acontecimentos da história.',
  },
] as const;

/** O cabeçalho de hoje da lista de tipos (a tela pode usá-lo sobre as 7 páginas de tipo). */
export const TRAININGS_HEADING = {
  plate: 'TIPOS DE TREINAMENTO',
  title: 'SETE FORMAS DE DESENVOLVER',
} as const;

/** As 3 artes da galeria de hoje vão para Combate, Resistência e Velocidade (Decisão 14); os outros 4, sem arte. */
const TRAINING_ART: Readonly<Record<string, SystemsArt>> = {
  combate: art('43-treino-combate-movimentos.gif', 'Arte de treinamento de combate e movimentos'),
  resistencia: art('44-treino-resistencia.gif', 'Arte de treinamento de resistência'),
  velocidade: art('45-treino-velocidade.gif', 'Arte de treinamento de velocidade'),
};

const PROFESSIONS_GUIDE: SystemsGuide = {
  key: 'profissoes',
  route: '/sistemas/profissoes',
  title: 'PROFISSÕES',
  plate: 'ESPECIALIZAÇÃO',
  summary: 'Escolha uma especialização e transforme sua profissão em parte real da jornada.',
  cover: art('18-profissoes-premium.jpg', ''),
  pages: [
    {
      id: 'abertura',
      plate: 'ESPECIALIZAÇÃO DO TREINADOR',
      // a frase do próprio texto ("caminhos próprios dentro de Pokémon Beyond"), como "Desenvolvimento em cena" nos
      // Treinamentos: o nome do guia já está na barra (portão r2 da etapa 6, B4)
      title: 'CAMINHOS PRÓPRIOS NO BEYOND',
      art: art('17-profissoes-transicao.jpg', 'Arte de abertura das profissões de Pokémon Beyond'),
      paragraphs: [
        'As profissões definem caminhos próprios dentro de Pokémon Beyond. Cada uma abre uma forma diferente de participar do mundo, com atividades, regras e sistemas ligados à especialização escolhida.',
      ],
    },
    ...PROFESSIONS.filter((profession) => profession.tier === 'COMUM').map(professionPage),
    {
      id: 'premium',
      plate: 'PROFISSÕES PREMIUM',
      title: 'UMA MECÂNICA PRÓPRIA NA JORNADA',
      art: art('18-profissoes-premium.jpg', 'Arte de introdução das profissões Premium'),
      paragraphs: [
        'Assuma uma profissão exclusiva dentro de Pokémon Beyond e desbloqueie sistemas que mudam a forma como você joga. Cada profissão oferece atividades exclusivas, recompensas adicionais e oportunidades que não estão disponíveis para treinadores comuns.',
      ],
    },
    ...PROFESSIONS.filter((profession) => profession.tier === 'PREMIUM').map(professionPage),
  ],
};

const PROGRESSION_GUIDE: SystemsGuide = {
  key: 'progressao',
  route: '/sistemas/progressao',
  title: 'PROGRESSÃO',
  plate: 'DESENVOLVIMENTO',
  summary: 'Insígnias do treinador, XP individual dos Pokémon, níveis e evolução.',
  cover: art('30-progressao-abertura.gif', ''),
  pages: [
    {
      id: 'abertura',
      plate: 'PROGRESSÃO',
      title: 'SISTEMA DE PROGRESSÃO',
      art: art('30-progressao-abertura.gif', 'Arte de abertura da progressão'),
      paragraphs: [
        'A progressão em Pokémon Beyond é dividida entre Treinador e Pokémon. O treinador evolui através de Insígnias, enquanto cada Pokémon possui sua própria progressão através de XP.',
      ],
    },
    {
      id: 'treinador',
      plate: 'TREINADOR',
      title: 'PROGRESSÃO DO TREINADOR',
      art: art('32-progressao-treinador.gif', ''),
      paragraphs: [
        'As Insígnias representam o nível de experiência e desenvolvimento do treinador. Elas são conquistadas naturalmente durante a jornada, não ficando limitadas às batalhas de Ginásio.',
        'O treinador pode receber Insígnias ao participar de missões, concluir objetivos, explorar a região, participar de eventos, vencer batalhas, evoluir Pokémon e realizar atividades especiais.',
      ],
    },
    {
      id: 'nivel',
      plate: 'NÍVEL',
      title: '1.000 INSÍGNIAS = +1 NÍVEL',
      art: art('33-progressao-nivel.jpg', ''),
      paragraphs: [
        'O nível determina o estágio de progressão do treinador e pode ser utilizado como requisito para liberar novas áreas, sistemas, missões, competições, funcionalidades e desafios.',
        'As Insígnias continuam sendo acumuladas após o jogador subir de nível. Um treinador com 2.500 Insígnias está no Nível 2, com 500 Insígnias acumuladas para o próximo nível.',
      ],
    },
    {
      id: 'insignias',
      plate: 'INSÍGNIAS',
      title: 'COMO GANHAR',
      art: art('34-progressao-insignias.gif', ''),
      paragraphs: [],
      bullets: [
        'Missões: recompensa de acordo com dificuldade e importância.',
        'Batalhas: Insígnias por participação e conquistas relevantes.',
        'Evolução: recompensa pela evolução de Pokémon.',
        'Exploração: Insígnias por descobrir locais e completar objetivos.',
        'Eventos: recompensas especiais de acordo com o evento.',
        'Pesca, Contest, Pesquisa e TCG também podem conceder Insígnias.',
      ],
    },
    {
      id: 'pokemon',
      plate: 'POKÉMON',
      title: 'PROGRESSÃO DOS POKÉMON',
      art: art('35-progressao-pokemon.gif', ''),
      paragraphs: [
        'Cada Pokémon possui seu próprio XP, separado das Insígnias do treinador. O XP é individual e determina o nível de cada Pokémon.',
        'Pokémon recebem XP principalmente em batalhas, mas determinadas missões, treinamentos e atividades também podem conceder experiência.',
      ],
    },
    {
      id: 'evolucao',
      plate: 'EVOLUÇÃO',
      title: 'CONDIÇÕES DA ESPÉCIE',
      art: art('36-progressao-evolucao.gif', ''),
      paragraphs: [
        'A evolução não depende apenas do nível. Cada espécie possui suas próprias condições, podendo exigir nível, item, amizade, horário, local, movimento específico ou outras condições especiais.',
        // Hoje o "Treinador:" e o "Pokémon:" vinham em negrito; o texto é o mesmo.
        'Treinador: Insígnias → Nível → novos conteúdos e acessos.',
        'Pokémon: XP → Nível → movimentos, evolução e desenvolvimento individual.',
      ],
    },
    {
      id: 'xp',
      plate: 'XP',
      title: 'PROGRESSÃO DE XP',
      art: art('37-progressao-xp.gif', ''),
      paragraphs: [
        'Cada Pokémon começa no Nível 1 com 0 XP. Para subir de nível, precisa acumular a quantidade necessária de experiência.',
        'O XP é acumulativo: ao atingir o requisito, o Pokémon sobe de nível e qualquer XP excedente é mantido.',
      ],
    },
    {
      id: 'tabela',
      plate: 'TABELA OFICIAL',
      title: 'XP PARA O PRÓXIMO NÍVEL',
      art: null,
      paragraphs: [],
      xp: XP_LEVELS,
    },
  ],
};

const TRAINING_GUIDE: SystemsGuide = {
  key: 'treinamentos',
  route: '/sistemas/treinamentos',
  title: 'TREINAMENTOS',
  plate: 'CENAS',
  summary: 'Desenvolvimento por cenas, limites semanais e tipos de treinamento.',
  cover: art('40-treinamentos-abertura.gif', ''),
  pages: [
    {
      id: 'abertura',
      plate: 'GUIA DO TREINADOR',
      title: 'DESENVOLVIMENTO EM CENA',
      art: art('40-treinamentos-abertura.gif', 'Arte de abertura dos treinamentos'),
      paragraphs: [
        'Os treinamentos permitem que o jogador desenvolva seus Pokémon através de cenas próprias, sem depender exclusivamente de batalhas para obter XP.',
      ],
    },
    {
      id: 'regra',
      plate: 'REGRA BASE',
      title: 'TREINAR É UMA CENA',
      art: art('41-treinamentos-intro.gif', ''),
      paragraphs: [
        'O treinador pode criar uma cena de treinamento e trabalhar aspectos específicos do Pokémon, como movimentos, estratégia, resistência, controle e domínio de habilidades.',
        'Cada treinamento deve possuir um objetivo claro e ser narrado de forma coerente com o Pokémon e sua espécie.',
      ],
      callout: 'LIMITE · 3 TREINAMENTOS POR SEMANA · ATÉ 2 POKÉMON POR CENA',
    },
    {
      id: 'recompensa',
      plate: 'AVALIAÇÃO',
      title: 'RECOMPENSA DO TREINO',
      art: art('42-treinamentos-tipos.gif', ''),
      paragraphs: [
        'Ao concluir a cena, o narrador determina a recompensa de acordo com a qualidade, dificuldade e desenvolvimento apresentado.',
      ],
    },
    ...TRAININGS.map(
      (training): SystemsPageBlock => ({
        id: training.id,
        plate: 'TIPO DE TREINO',
        title: training.name,
        art: TRAINING_ART[training.id] ?? null,
        paragraphs: [training.description],
      }),
    ),
  ],
};

/** Os nomes acessíveis de hoje: a lista de guias do índice e a tabela de XP. */
export const SYSTEMS_LABELS = {
  index: 'Sistemas disponíveis',
  xpTable: 'XP por nível',
} as const;

/** Os 3 guias do índice, na ordem de hoje. */
export const SYSTEMS_GUIDES: readonly SystemsGuide[] = [
  PROFESSIONS_GUIDE,
  PROGRESSION_GUIDE,
  TRAINING_GUIDE,
];
