/**
 * O conteúdo das 23 Gamepasses da Champion Store (o que estava em `App.tsx`), na ordem do catálogo canônico.
 * Preço e nome vêm de `championStoreCatalog.ts`; aqui só o texto de cada oferta, a categoria e a arte local.
 */

/**
 * Arte de uma oferta: inteira na ficha (com a largura e a altura reais, a página não pula quando ela chega), miniatura
 * 176 × 176 na grade; `still` = quadro parado do Gênesis; `crop: 'top'` = a arte tem uma faixa vazia embaixo e a ficha
 * mostra só o alto dela (store-screen.css).
 */
export type StoreArt = {
  full: string;
  thumb: string;
  alt: string;
  pixel: boolean;
  width: number;
  height: number;
  still?: string;
  crop?: 'top';
};

export type StoreOffer = {
  code: string;
  category: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  /** A placa da lista de bullets: o rótulo do texto de hoje ("CONTÉM", "CONTEÚDO"…); sem ele, INCLUI. */
  bulletsTitle?: string;
  variants?: readonly { code: string; description: string }[];
  duration?: string;
  art: StoreArt | null;
};

const ROOT = '/champion-store';

/** Largura × altura reais das artes inteiras (conferidas com PIL): a `<img>` da ficha reserva o lugar certo. */
const ART_SIZES: Readonly<Record<string, readonly [number, number]>> = {
  'terastallization.jpg': [735, 545],
  'z-move.jpg': [736, 511],
  'gigantamax.jpg': [736, 490],
  'blessing-luck.jpg': [735, 413],
  'save-premium.jpg': [736, 430],
  'gym-badge.jpg': [736, 736],
  'save-red.jpg': [736, 471],
  'pokemon-egg.jpg': [783, 391],
  'double-xp.jpg': [600, 254],
  'rotomdex-ultra.webp': [512, 317],
  'save-ash.webp': [512, 288],
  'save-brock.webp': [512, 315],
  'save-cynthia.webp': [512, 288],
};
/** Os sprites das Poké Balls dos pacotes: 30 × 30. */
const SPRITE_SIZE = 30;

/** Arte de ilustração local: a inteira e a miniatura `thumbs/{nome}-176.webp`. */
function illustration(file: string, alt: string, crop?: 'top'): StoreArt {
  const name = file.replace(/\.[a-z]+$/, '');
  const [width, height] = ART_SIZES[file] ?? [0, 0];
  return {
    full: `${ROOT}/${file}`,
    thumb: `${ROOT}/thumbs/${name}-176.webp`,
    alt,
    pixel: false,
    width,
    height,
    ...(crop ? { crop } : {}),
  };
}

/** Poké Ball de pixel dos pacotes: o próprio sprite serve de miniatura. */
function sprite(file: string, alt: string): StoreArt {
  const src = `${ROOT}/sprites/${file}`;
  return { full: src, thumb: src, alt, pixel: true, width: SPRITE_SIZE, height: SPRITE_SIZE };
}

export const STORE_OFFERS: readonly StoreOffer[] = [
  {
    code: 'TERA',
    category: 'MECÂNICA',
    art: illustration(
      'terastallization.jpg',
      'Arte de Terastalização do catálogo Pokémon Beyond',
      'top',
    ),
    paragraphs: [
      'Transforme seu Pokémon em uma verdadeira jóia de batalha. Terastalização é uma transformação temporária na qual o Pokémon assume uma forma cristalizada e manifesta um Tera type. Esse tipo pode ser igual a um de seus tipos originais ou completamente diferente, permitindo criar estratégias que normalmente não seriam possíveis. Um Pokémon Água/Voador, por exemplo, pode possuir Tera Type Elétrico.',
    ],
  },
  {
    code: 'Z',
    category: 'MECÂNICA',
    art: illustration('z-move.jpg', 'Arte de Movimento Z do catálogo Pokémon Beyond'),
    paragraphs: [
      'Você poderá utilizar Z-Moves oficiais durante as batalhas elegíveis ou desenvolver um Z-Move original, criado especialmente para o seu Pokémon. Se trata de um golpe especial compartilhado entre o treinador e o Pokémon! Ao criar seu próprio Z-Move, você poderá desenvolver seu conceito, nome, aparência e funcionamento. A equipe analisará a proposta e definirá os parâmetros necessários para manter o movimento equilibrado dentro do sistema de batalhas. Também será possível utilizar Z-Moves já existentes no universo Pokémon, incluindo movimentos apresentados nos jogos e no anime.',
    ],
  },
  {
    code: 'GMAX',
    category: 'MECÂNICA',
    art: illustration('gigantamax.jpg', 'Arte de Gigantamax do catálogo Pokémon Beyond'),
    paragraphs: [
      'A Gamepass Gigantamax concede permanentemente ao seu personagem acesso à poderosa mecânica de Gigantamax em Pokémon Beyond.',
      'A partir da aquisição, você poderá utilizar o Gigantamax em um Pokémon, permitindo que ele assuma suas formas Gigantamax durante as batalhas e encontros. O acesso a mecânica permanece vinculado ao seu personagem durante toda a jornada, auxiliando em batalhas com um poder destrutivo absurdo.',
    ],
  },
  {
    code: 'LUCK',
    category: 'JORNADA',
    art: illustration('blessing-luck.jpg', 'Arte de Benção da Sorte do catálogo Pokémon Beyond'),
    paragraphs: [
      'A sorte está ao seu lado permanentemente. A Gamepass Sorte em Dobro aumenta permanentemente em 2× as chances de capturar os Pokémon durante encontros selvagens em Pokémon Beyond. A partir da aquisição, o bônus fica vinculado ao seu personagem e será aplicado automaticamente em todos os encontros elegíveis realizados durante sua jornada. Em cada encontro selvagem, o sistema realiza o sorteio normalmente. Com a sorte em Dobro, as chances correspondentes às categorias de raridade são modificadas de acordo com o multiplicador de sorte definido pelo RPG.',
    ],
  },
  {
    code: 'SAVE+',
    category: 'JORNADA',
    art: illustration('save-premium.jpg', 'Arte de Save Premium do catálogo Pokémon Beyond'),
    paragraphs: [
      'O Save Premium permite preservar o progresso elegível da sua jornada para que você possa retornar a ele futuramente.',
      'Pokémon obtidos, itens adquiridos e outros conteúdos vinculados ao Save poderão permanecer associados ao seu progresso, permitindo que você retome sua história ou utilize determinados conteúdos em uma nova etapa da sua jornada.',
    ],
  },
  {
    code: 'GEN',
    category: 'CRIAÇÃO',
    art: {
      // o GIF de hoje (523 KB) em WebP animado (277 KB), gerado com PIL do próprio GIF; o quadro parado é o mesmo
      full: `${ROOT}/thumbs/pokemon-genesis.webp`,
      thumb: `${ROOT}/thumbs/pokemon-genesis-176.webp`,
      still: `${ROOT}/thumbs/pokemon-genesis-still.webp`,
      alt: 'Arte animada de Pokémon Gênesis do catálogo Pokémon Beyond',
      pixel: false,
      width: 500,
      height: 259,
    },
    paragraphs: [
      'Crie um Pokémon que nunca existiu.',
      'Já imaginou encontrar um Pokémon e saber que foi você quem criou aquela espécie? Com o Pokémon Gênesis, você recebe o direito de desenvolver uma espécie Pokémon completamente original para fazer parte de Pokémon Beyond.',
    ],
    bulletsTitle: 'VOCÊ PODERÁ DEFINIR',
    bullets: [
      'Nome • Aparência • Tipos • Habilidades • Personalidade • Características • Conceito • Linha evolutiva',
      'É possível desenvolver uma linha evolutiva de até 3 estágios, criando desde a forma básica até sua evolução final.',
    ],
  },
  {
    code: 'GYM',
    category: 'FUNÇÃO',
    art: illustration('gym-badge.jpg', 'Arte de Insígnia de Ginásio do catálogo Pokémon Beyond'),
    paragraphs: [
      'A Insígnia de Ginásio concede ao seu portador o direito de assumir o cargo de Líder de Ginásio em Pokémon Beyond. O portador poderá escolher, junto a equipe de cinco Pokémons, o tipo do Ginásio, desenvolver sua identidade e participar da construção de seus desafios, tornando-se responsável por uma das principais instituições da região. O cargo estará sujeito à aprovação da equipe e às regras administrativas do RPG.',
    ],
  },
  {
    code: 'RED',
    category: 'SAVE',
    art: illustration('save-red.jpg', 'Arte de Save Red do catálogo Pokémon Beyond'),
    paragraphs: [
      'Red é um dos maiores nomes da história Pokémon, agora, parte de seu legado pode acompanhar você desde o começo da sua própria jornada.',
      'O Save Red é um pacote especial contendo conteúdos inspirados na trajetória de Red, reunindo Pokémon e itens selecionados para jogadores que querem começar sua aventura carregando um legado diferente.',
    ],
    bulletsTitle: 'CONTÉM',
    bullets: [
      'Pokémons da jornada de Red em nível inicial para desbloquear.',
      'Conteúdos exclusivos do Save',
      'Recursos destinados ao início da jornada',
    ],
  },
  {
    code: 'EGG',
    category: 'POKÉMON',
    art: illustration('pokemon-egg.jpg', 'Arte de Ovo Pokémon do catálogo Pokémon Beyond'),
    paragraphs: [
      'Os Ovos Pokémon desta categoria contêm Fakemon: Pokémon originais criados pela administração e pela equipe do RPG.',
      'Receba um Ovo Pokémon misterioso e descubra qual Pokémon está esperando para nascer. Após receber o ovo, será necessário cuidar dele e percorrer a distância necessária para que aconteça a eclosão. O Pokémon que nascer poderá ser definido ou aleatório, de acordo com a categoria do ovo adquirido. Cada ovo possui possibilidades e raridades próprias, tornando cada eclosão uma nova descoberta.',
    ],
    variants: [
      {
        code: 'COMUM',
        description:
          'Pokémon encontrados com maior frequência, ideal para quem quer adicionar uma nova descoberta a sua equipe sem gastar muito.',
      },
      {
        code: 'RARO',
        description:
          'Possibilidades mais incomuns e Pokémon de maior raridade, uma opção para quem quer correr um risco maior em busca de uma recompensa melhor.',
      },
      {
        code: 'ESPECIAL',
        description:
          'A categoria mais exclusiva disponível. Possui acesso a possibilidades que não aparecem nos ovos comuns e raros, tornando cada eclosão muito mais valiosa.',
      },
    ],
  },
  {
    code: '2XP',
    category: 'PROGRESSÃO',
    art: illustration('double-xp.jpg', 'Arte de XP em Dobro do catálogo Pokémon Beyond'),
    duration: '7 DIAS',
    paragraphs: [
      // O texto que a cola por DOM já punha na tela (ChampionStoreCanonicalDisplaySync), no lugar do antigo.
      'Durante 7 dias, os Pokémon recebem 2× a experiência das batalhas automáticas elegíveis. O bônus não dobra experiência do Treinador, dinheiro, itens, Pokédex, capturas ou sorte.',
      'O bônus será aplicado à experiência recebida pelas atividades elegíveis durante o período de duração da Gamepass.',
    ],
  },
  {
    code: 'RDX',
    category: 'TECNOLOGIA',
    art: illustration(
      'rotomdex-ultra.webp',
      'Rotom representando a Rotomdex Ultra do catálogo Pokémon Beyond',
    ),
    paragraphs: [
      'A Rotomdex Ultra acompanha combates, pessoas e rotas e transmite ao treinador uma quantidade incomparável de informações. Seus sensores analisam continuamente o campo, os Pokémon e os treinadores envolvidos, revelando informações que normalmente permaneceriam ocultas. Ela é capaz até mesmo de calcular porcentagens de batalha e ler caminhos ocultos.',
    ],
  },
  {
    code: 'P-U',
    category: 'POKÉ BALLS',
    art: sprite('ultra-ball.png', 'Sprite de Ultra Ball representando o Pack Ultra'),
    paragraphs: [
      '3× Ultra Balls.',
      'Um reforço direto para treinadores que querem aumentar suas chances em capturas mais difíceis.',
    ],
  },
  {
    code: 'P-E',
    category: 'POKÉ BALLS',
    art: sprite('luxury-ball.png', 'Sprite de Luxury Ball representando o Pack Especial'),
    paragraphs: [
      '5× Poké Balls Especiais.',
      'Cinco Poké Balls selecionadas entre diferentes categorias disponíveis no sistema.',
    ],
  },
  {
    code: 'CAP',
    category: 'POKÉ BALLS',
    art: sprite('great-ball.png', 'Sprite de Great Ball representando o Pack do Capturador'),
    paragraphs: ['7× Poké Balls variadas.', 'Um conjunto equilibrado para exploração e captura.'],
    bulletsTitle: 'CONTEÚDO',
    bullets: ['2× Great Ball', '2× Ultra Ball', '3× Poké Balls especiais'],
  },
  {
    code: 'NOITE',
    category: 'POKÉ BALLS',
    art: sprite('dusk-ball.png', 'Sprite de Dusk Ball representando o Pack Noturno'),
    paragraphs: [
      '4× Dusk Balls.',
      'Ideal para treinadores que exploram áreas durante a noite ou em ambientes de pouca luminosidade.',
    ],
  },
  {
    code: 'AQUA',
    category: 'POKÉ BALLS',
    art: sprite('dive-ball.png', 'Sprite de Dive Ball representando o Pack Aquático'),
    paragraphs: [
      '4× Poké Balls temáticas.',
      'Uma seleção voltada para exploração de rios, lagos, mares e outras áreas aquáticas.',
    ],
  },
  {
    code: 'CUSTOM',
    category: 'POKÉ BALLS',
    art: null,
    paragraphs: [
      'Personalize uma Poké Ball de um Pokémon seu.',
      'Escolha cores, símbolos, padrões e outros elementos visuais para criar uma Ball exclusiva.',
      'Efeito: principalmente visual. Algumas personalizações podem receber uma pequena regra especial de captura aprovada pela administração.',
    ],
  },
  {
    code: 'COL',
    category: 'POKÉ BALLS',
    art: sprite('premier-ball.png', 'Sprite de Premier Ball representando a Caixa do Colecionador'),
    paragraphs: ['8× Poké Balls + 1 Ball exclusiva.', 'Uma caixa especial para colecionadores.'],
    bulletsTitle: 'CONTEÚDO',
    bullets: [
      '4× Poké Balls especiais',
      '4× Poké Balls de categorias variadas',
      '1× Poké Ball exclusiva da Caixa do Colecionador',
    ],
  },
  {
    code: 'KIT',
    category: 'POKÉ BALLS',
    art: null,
    paragraphs: [],
    bulletsTitle: 'CONTEÚDO',
    bullets: [
      '4× Great Ball',
      '4× Ultra Ball',
      '4× Poké Balls especiais',
      '2× Poké Ball Personalizada',
    ],
  },
  {
    code: 'MASTER',
    category: 'CAPTURA',
    // `master-ball.webp` está truncado no repositório (commit 5817f3e: 2017 de 2586 bytes) e aparece como um
    // quadrado vazio: fica sem arte (Poké Ball de pixel, como CUSTOM e KIT) até existir uma arte íntegra.
    art: null,
    paragraphs: [
      'A Poké Ball de maior prestígio entre os treinadores. Desenvolvida para realizar capturas sem margem para falhas, sua tecnologia garante que o Pokémon encontrado seja capturado imediatamente. Concede a captura garantida de qualquer Pokémon.',
    ],
  },
  {
    code: 'ASH',
    category: 'SAVE',
    art: illustration(
      'save-ash.webp',
      'Ash e Pikachu representando o Save Ash do catálogo Pokémon Beyond',
    ),
    paragraphs: [
      'Ash Ketchum percorreu regiões inteiras, enfrentou alguns dos maiores treinadores do mundo e construiu seu próprio caminho até o topo. Agora, parte dessa trajetória pode acompanhar você desde o primeiro passo da sua jornada.',
      'O Save Ash é um pacote especial contendo conteúdos inspirados na trajetória de Ash, reunindo Pokémon e itens associados às suas principais aventuras para jogadores que querem começar sua jornada carregando o legado de um verdadeiro viajante.',
    ],
    bulletsTitle: 'CONTÉM',
    bullets: [
      'Pokémon da jornada de Ash em nível inicial para desbloquear.',
      'Conteúdos exclusivos do Save Ash.',
      'Recursos destinados ao início da jornada.',
      'Elementos especiais inspirados nas aventuras de Ash.',
    ],
  },
  {
    code: 'BROCK',
    category: 'SAVE',
    art: illustration(
      'save-brock.webp',
      'Brock e Onix representando o Save Brock do catálogo Pokémon Beyond',
    ),
    paragraphs: [
      'Brock é um dos grandes nomes de Kanto, conhecido por sua experiência e determinação como Líder de Ginásio. Agora, parte de seu legado pode acompanhar você desde o início da sua própria jornada.',
      'O Save Brock reúne Pokémon e conteúdos inspirados em sua trajetória, perfeito para treinadores que desejam começar sua aventura carregando a força de uma verdadeira rocha.',
    ],
    bulletsTitle: 'CONTÉM',
    bullets: [
      'Pokémon da jornada de Brock em nível inicial.',
      'Conteúdos exclusivos do Save.',
      'Recursos especiais para o início da jornada.',
    ],
  },
  {
    code: 'CYN',
    category: 'SAVE',
    art: illustration(
      'save-cynthia.webp',
      'Cynthia representando o Save Cynthia do catálogo Pokémon Beyond',
    ),
    paragraphs: [
      'Cynthia é uma das maiores Campeãs da história Pokémon, reconhecida por sua experiência, conhecimento e uma das equipes mais poderosas de Sinnoh. Agora, parte de seu legado pode acompanhar você desde o início da sua própria jornada.',
      'O Save Cynthia reúne Pokémon e conteúdos inspirados em sua trajetória como Campeã, para aqueles que desejam começar sua aventura seguindo os passos de uma verdadeira lenda.',
    ],
    bulletsTitle: 'CONTÉM',
    bullets: [
      'Pokémon da jornada de Cynthia em nível inicial.',
      'Conteúdos exclusivos do Save.',
      'Recursos especiais para o início da jornada.',
    ],
  },
];

/** O texto e as 3 artes de abertura da loja de hoje ("Sobre as Gamepasses"); `card` = a miniatura do cartão da grade. */
export const STORE_INTRO: {
  title: string;
  howTitle: string;
  about: readonly string[];
  how: readonly string[];
  arts: readonly { src: string; alt: string }[];
  /** A arte do cartão "Sobre as Gamepasses" na grade: a 1ª arte em WebP de 560px (a inteira fica para a página). */
  card: { src: string; width: number; height: number };
} = {
  title: 'GAMEPASS — POKÉMON BEYOND',
  howTitle: 'COMO FUNCIONAM?',
  about: [
    'As Gamepasses são pacotes especiais disponibilizados em Pokémon Beyond que concedem ao jogador acesso a conteúdos, recursos e benefícios exclusivos dentro do RPG.',
    'Cada Gamepass possui uma proposta própria e pode incluir Pokémon exclusivos, itens especiais, espaços adicionais, acessos, recursos de exploração, cosméticos, recompensas e outras funcionalidades que não estão disponíveis normalmente para jogadores sem a respectiva Gamepass.',
  ],
  how: [
    'Ao adquirir uma Gamepass, o jogador recebe todos os benefícios descritos na página correspondente. Alguns conteúdos podem ser entregues imediatamente após a confirmação da compra, enquanto outros podem representar acessos permanentes a sistemas ou áreas específicas do RPG. Após a compra, os itens geralmente são entregues em até 64 horas após o pagamento.',
  ],
  arts: [
    {
      src: `${ROOT}/intro-community.jpg`,
      alt: 'Rayquaza voando entre as nuvens sobre um treinador de bicicleta à beira-mar, em pixel art',
    },
    {
      src: `${ROOT}/intro-world.jpg`,
      alt: 'Rayquaza diante do planeta visto do espaço, com meteoros cruzando o céu',
    },
    {
      src: `${ROOT}/intro-journey.jpg`,
      alt: 'Treinadores e muitos Pokémon reunidos numa rua da cidade',
    },
  ],
  card: { src: `${ROOT}/thumbs/intro-community-560.webp`, width: 560, height: 315 },
};
