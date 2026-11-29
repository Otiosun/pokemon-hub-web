import { useState } from 'react';
import { PlateText } from '../../console/PlateText';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import '../../professor/admin.css';

type GuideCommand = {
  command: string;
  aliases?: readonly string[];
  title: string;
  description: string;
  section: 'ADM' | 'RECEPÇÃO' | 'NARRAÇÃO' | 'CONFIGURAÇÃO' | 'JOGADOR';
  required?: readonly string[];
  note?: string;
};

type GuideModule = {
  title: string;
  href: string | null;
  detail: string;
  steps: readonly string[];
  prefixes: readonly string[];
  ownerOnly?: boolean;
};

export type GuideSection = 'TODOS' | GuideCommand['section'];

/*
 * Os comandos e os módulos são os de hoje. Só o texto de leitura mudou: "preview" virou "prévia", e as siglas de
 * máquina (PVP, PVE, UAT, DRAFT, release, party, roster) viraram palavras. Os comandos (`/adm …`) ficam como se
 * digitam: são a exceção permitida.
 */
const ADMIN_COMMANDS: readonly GuideCommand[] = [
  {
    command: '/adm dinheiro +500 para @jogador | motivo',
    aliases: ['/admin dinheiro …'],
    title: 'Dar ou retirar dinheiro',
    description:
      'Cria uma prévia auditada para um ou vários jogadores. Nada muda antes da confirmação.',
    section: 'ADM',
    required: [
      'wallet.adjust',
      'economy.read',
      'player.read',
      'batch.preview',
      'batch.execute.low_risk',
    ],
    note: 'Responda à prévia com /adm confirmar para aplicar.',
  },
  {
    command: '/adm xp +50 para @jogador | motivo',
    title: 'Ajustar progressão',
    description: 'Soma ou remove pontos de progressão de um ou vários jogadores.',
    section: 'ADM',
    required: ['progression.adjust', 'player.read', 'batch.preview', 'batch.execute.low_risk'],
    note: 'Aceita nomes separados por vírgula e menções reais.',
  },
  {
    command: '/adm item potion +2 para @jogador | motivo',
    title: 'Dar ou retirar item',
    description: 'Resolve o item pelo catálogo atual e mostra a prévia antes de executar.',
    section: 'ADM',
    required: [
      'inventory.adjust',
      'inventory.read',
      'player.read',
      'batch.preview',
      'batch.execute.low_risk',
    ],
  },
  {
    command: '/adm visto Pikachu para @jogador | motivo',
    title: 'Registrar Pokémon visto',
    description:
      'Adiciona registro de visto na Pokédex sem precisar editar banco ou ficha manualmente.',
    section: 'ADM',
    required: [
      'pokedex.seen.grant',
      'pokedex.read',
      'player.read',
      'batch.preview',
      'batch.execute.low_risk',
    ],
  },
  {
    command: '/adm confirmar',
    title: 'Confirmar prévia administrativa',
    description: 'Aplica um lote previamente preparado.',
    section: 'ADM',
    required: ['batch.execute.low_risk'],
    note: 'Tem que ser resposta direta à prévia gerada pelo próprio administrador.',
  },
  {
    command: '/verficha',
    title: 'Abrir ficha para revisão',
    description: 'Mostra novamente a ficha de cadastro que chegou à Recepção.',
    section: 'RECEPÇÃO',
    required: ['player.registration.read'],
    note: 'Use respondendo diretamente à notificação da ficha.',
  },
  {
    command: '/aprovar',
    title: 'Aprovar cadastro',
    description: 'Aprova a ficha e inicia o provisionamento do treinador.',
    section: 'RECEPÇÃO',
    required: ['player.registration.approve'],
    note: 'Use respondendo diretamente à notificação da ficha.',
  },
  {
    command: '/ajustes',
    title: 'Pedir ajustes',
    description: 'Devolve a ficha para edição preservando o que o jogador já enviou.',
    section: 'RECEPÇÃO',
    required: ['player.registration.request_changes'],
    note: 'Use respondendo diretamente à notificação da ficha.',
  },
  {
    command: '/rejeitar',
    title: 'Rejeitar cadastro',
    description: 'Encerra a revisão atual como rejeitada.',
    section: 'RECEPÇÃO',
    required: ['player.registration.reject'],
    note: 'Use respondendo diretamente à notificação da ficha.',
  },
  {
    command: '/spawn @treinador',
    title: 'Gerar encontro selvagem',
    description:
      'Cria um encontro para o treinador marcado e confere os Pokémon da equipe que estão no mesmo lugar.',
    section: 'NARRAÇÃO',
    required: ['encounter.support'],
    note: 'Use em grupo habilitado para batalhas contra selvagens.',
  },
  {
    command: '/iniciarbatalha @treinador',
    title: 'Transformar encontro em batalha',
    description: 'Avança o encontro atual do treinador para a batalha contra o selvagem.',
    section: 'NARRAÇÃO',
    required: ['encounter.support'],
  },
  {
    command: '/assumir',
    title: 'Narrador assume o selvagem',
    description:
      'Transfere o controle do Pokémon selvagem da automação para o narrador autorizado.',
    section: 'NARRAÇÃO',
    required: ['encounter.support'],
  },
  {
    command: '/automatico',
    title: 'Devolver selvagem à IA',
    description: 'Retorna o controle do oponente selvagem para o automático.',
    section: 'NARRAÇÃO',
    required: ['encounter.support'],
  },
  {
    command: '/grupo jogo Nome do grupo',
    title: 'Habilitar grupo de jogo',
    description: 'Registra o grupo atual como grupo de jogo do RPG.',
    section: 'CONFIGURAÇÃO',
    required: ['community.group.manage'],
    note: 'Envie dentro do próprio grupo.',
  },
  {
    command: '/grupo recepcao Nome do grupo',
    title: 'Habilitar Recepção',
    description: 'Registra o grupo atual como Recepção de cadastro e revisão.',
    section: 'CONFIGURAÇÃO',
    required: ['community.group.manage'],
    note: 'Envie dentro do próprio grupo.',
  },
  {
    command: '/teste',
    title: 'Central de testes',
    description: 'Abre o menu de preparação e diagnóstico de testes.',
    section: 'CONFIGURAÇÃO',
    required: ['UAT_BOOTSTRAP'],
  },
  {
    command: '/teste eu',
    title: 'Diagnóstico do próprio jogador',
    description:
      'Mostra acesso, área, equipe, coleção e se está pronto para batalhar contra selvagens e contra jogadores.',
    section: 'CONFIGURAÇÃO',
    required: ['UAT_BOOTSTRAP'],
  },
  {
    command: '/teste preparar @jogador',
    title: 'Preparar jogador para testes',
    description: 'Cria ou prepara o estado mínimo necessário para testes mecânicos.',
    section: 'CONFIGURAÇÃO',
    required: ['UAT_BOOTSTRAP'],
  },
  {
    command: '/hub',
    title: 'Abrir Hub',
    description:
      'Gera um link pessoal de acesso ao Hub. O link expira e só pode ser usado uma vez.',
    section: 'CONFIGURAÇÃO',
  },
];

const PLAYER_COMMANDS: readonly GuideCommand[] = [
  {
    command: '/menu',
    aliases: ['/ajuda', '/comandos'],
    title: 'Menu geral',
    description: 'Mostra os atalhos principais do jogo.',
    section: 'JOGADOR',
  },
  {
    command: '/registrar',
    title: 'Cadastro',
    description: 'Começa ou retoma o cadastro do treinador.',
    section: 'JOGADOR',
  },
  {
    command: '/modo guiado',
    title: 'Modo de cadastro',
    description: 'Alterna o cadastro para o modo guiado ou completo.',
    section: 'JOGADOR',
  },
  {
    command: '/iniciais',
    title: 'Iniciais',
    description: 'Mostra as opções de Pokémon inicial durante o cadastro.',
    section: 'JOGADOR',
  },
  {
    command: '/ficha',
    title: 'Ficha',
    description: 'Mostra a ficha atual do cadastro.',
    section: 'JOGADOR',
  },
  {
    command: '/salvar',
    title: 'Salvar cadastro',
    description: 'Salva o rascunho atual da ficha.',
    section: 'JOGADOR',
  },
  {
    command: '/continuar',
    title: 'Continuar cadastro',
    description: 'Retoma um rascunho salvo.',
    section: 'JOGADOR',
  },
  {
    command: '/editar',
    title: 'Editar cadastro',
    description: 'Reabre edição quando permitido.',
    section: 'JOGADOR',
  },
  {
    command: '/confirmar',
    title: 'Confirmar cadastro',
    description: 'Confirma o envio da ficha quando o fluxo pedir.',
    section: 'JOGADOR',
  },
  {
    command: '/perfil',
    title: 'Perfil',
    description: 'Mostra o treinador e informações básicas.',
    section: 'JOGADOR',
  },
  {
    command: '/equipe',
    aliases: ['/time'],
    title: 'Equipe',
    description: 'Mostra e administra a equipe atual.',
    section: 'JOGADOR',
  },
  {
    command: '/colecao',
    aliases: ['/pokemonbox'],
    title: 'Coleção',
    description: 'Lista todos os Pokémon do jogador.',
    section: 'JOGADOR',
  },
  {
    command: '/box',
    aliases: ['/boxes'],
    title: 'Box',
    description: 'Lista os Pokémon armazenados.',
    section: 'JOGADOR',
  },
  {
    command: '/pokemon #1',
    aliases: ['/pkm #1'],
    title: 'Ficha do Pokémon',
    description: 'Abre a ficha individual pelo número da coleção ou referência aceita.',
    section: 'JOGADOR',
  },
  {
    command: '/inventario',
    aliases: ['/inv', '/mochila'],
    title: 'Inventário',
    description: 'Mostra os itens do jogador.',
    section: 'JOGADOR',
  },
  {
    command: '/pokedex',
    aliases: ['/dex'],
    title: 'Pokédex',
    description: 'Mostra registros vistos e capturados.',
    section: 'JOGADOR',
  },
  {
    command: '/onde',
    aliases: ['/local'],
    title: 'Localização',
    description: 'Mostra área atual, serviços e rotas disponíveis.',
    section: 'JOGADOR',
  },
  {
    command: '/ir 1',
    title: 'Viajar',
    description: 'Segue uma das rotas numeradas mostradas por /onde.',
    section: 'JOGADOR',
  },
  {
    command: '/encontro',
    title: 'Encontro',
    description: 'Mostra o encontro selvagem atual.',
    section: 'JOGADOR',
  },
  {
    command: '/batalha',
    title: 'Batalha',
    description: 'Mostra o estado do combate e as opções do turno.',
    section: 'JOGADOR',
  },
  {
    command: '/combate',
    title: 'Guia de combate',
    description: 'Mostra comandos e regras mecânicas de combate.',
    section: 'JOGADOR',
  },
  {
    command: '/movimento 2',
    title: 'Usar movimento',
    description: 'Escolhe um golpe por slot ou nome durante a batalha.',
    section: 'JOGADOR',
  },
  {
    command: '/trocar 2',
    title: 'Trocar Pokémon',
    description: 'Troca o Pokémon ativo pelo slot informado.',
    section: 'JOGADOR',
  },
  {
    command: '/capturar',
    title: 'Capturar',
    description: 'Tenta capturar o Pokémon selvagem; pode receber o nome da Poké Ball.',
    section: 'JOGADOR',
  },
  {
    command: '/fugir',
    title: 'Fugir',
    description: 'Tenta encerrar um encontro ou batalha contra selvagem fugindo.',
    section: 'JOGADOR',
  },
  {
    command: '/desistir',
    title: 'Desistir da batalha contra jogador',
    description: 'Encerra a própria participação numa batalha contra outro jogador.',
    section: 'JOGADOR',
  },
  {
    command: '/desafiar @jogador',
    title: 'Desafiar',
    description: 'Cria um desafio de batalha para a pessoa mencionada.',
    section: 'JOGADOR',
  },
  {
    command: '/aceitar',
    title: 'Aceitar desafio',
    description: 'Aceita o desafio de batalha pendente.',
    section: 'JOGADOR',
  },
  {
    command: '/recusar',
    title: 'Recusar desafio',
    description: 'Recusa o desafio de batalha pendente.',
    section: 'JOGADOR',
  },
  {
    command: '/cancelar',
    title: 'Cancelar desafio',
    description: 'Cancela o desafio antes da resposta.',
    section: 'JOGADOR',
  },
  {
    command: '/golpes',
    aliases: ['/movimentos'],
    title: 'Golpes pendentes',
    description: 'Mostra decisões de aprendizado de movimentos.',
    section: 'JOGADOR',
  },
  {
    command: '/aprender 1 3',
    title: 'Aprender golpe',
    description: 'Resolve uma decisão pendente escolhendo slot 1–4 ou pular.',
    section: 'JOGADOR',
  },
  {
    command: '/evolucao #1',
    aliases: ['/evolucoes #1'],
    title: 'Evolução',
    description: 'Mostra evoluções possíveis e requisitos do Pokémon.',
    section: 'JOGADOR',
  },
  {
    command: '/evoluir #1 1',
    title: 'Evoluir',
    description: 'Executa uma opção de evolução disponível.',
    section: 'JOGADOR',
  },
  {
    command: '/pokemart',
    title: 'Poké Mart',
    description: 'Entra no fluxo da loja quando o local possui esse serviço.',
    section: 'JOGADOR',
  },
  {
    command: '/comprar',
    title: 'Comprar',
    description: 'Abre ou continua o fluxo de compra dentro do Poké Mart.',
    section: 'JOGADOR',
  },
  {
    command: '/itens',
    title: 'Itens da loja',
    description: 'Mostra itens disponíveis no Poké Mart.',
    section: 'JOGADOR',
  },
  {
    command: '/vender',
    title: 'Vender',
    description: 'Abre ou continua o fluxo de venda no Poké Mart.',
    section: 'JOGADOR',
  },
  {
    command: '/centropokemon',
    title: 'Centro Pokémon',
    description: 'Entra no Centro Pokémon quando disponível na área.',
    section: 'JOGADOR',
  },
  {
    command: '/curar',
    title: 'Curar',
    description: 'Recupera a equipe dentro do Centro Pokémon.',
    section: 'JOGADOR',
  },
  {
    command: '/pc',
    title: 'PC',
    description: 'Abre o PC e as caixas dentro do Centro Pokémon.',
    section: 'JOGADOR',
  },
  {
    command: '/caixas',
    title: 'Caixas do PC',
    description: 'Mostra as caixas disponíveis durante a sessão do PC.',
    section: 'JOGADOR',
  },
  {
    command: '/depositar',
    title: 'Depositar',
    description: 'Move Pokémon da equipe para o PC no fluxo ativo.',
    section: 'JOGADOR',
  },
  {
    command: '/retirar',
    title: 'Retirar',
    description: 'Move Pokémon do PC para a equipe no fluxo ativo.',
    section: 'JOGADOR',
  },
  {
    command: '/organizar',
    title: 'Organizar PC',
    description: 'Abre o fluxo de organização das caixas.',
    section: 'JOGADOR',
  },
  {
    command: '/conversar',
    title: 'Conversar',
    description: 'Interage com o NPC do serviço quando disponível.',
    section: 'JOGADOR',
  },
  {
    command: '/pescar',
    title: 'Pescar',
    description: 'Inicia pesca em um ponto elegível.',
    section: 'JOGADOR',
  },
  {
    command: '/sair',
    title: 'Sair do serviço',
    description: 'Sai do Poké Mart, Centro Pokémon ou outro serviço ativo.',
    section: 'JOGADOR',
  },
];

const ALL_COMMANDS: readonly GuideCommand[] = [...ADMIN_COMMANDS, ...PLAYER_COMMANDS];

const MODULES: readonly GuideModule[] = [
  {
    title: 'JOGADORES · PLAYER 360',
    href: '/admin/players',
    detail: 'Procure um treinador e abra toda a ficha operacional em um só lugar.',
    prefixes: ['player.', 'progression.', 'pokedex.'],
    steps: [
      'Abra Jogadores e pesquise pelo nome do treinador.',
      'Clique no resultado correto.',
      'Confira status, localização, equipe, inventário e atividade antes de alterar qualquer coisa.',
      'Use as ações da própria ficha; não copie identificadores técnicos para fora da Central.',
    ],
  },
  {
    title: 'POKéMON',
    href: '/admin/players',
    detail: 'Dar Pokémon, editar dados, movimentos, treino, efeitos e lugar no Time ou na Box.',
    prefixes: ['pokemon.', 'effect.', 'effects.'],
    steps: [
      'Abra o jogador pelo Player 360.',
      'Na área de Pokémon, escolha o Pokémon existente ou use Dar Pokémon.',
      'Preencha os campos humanos exibidos na tela: espécie, forma, nível, habilidade, natureza e destino.',
      'Revise o resumo de confirmação antes de aplicar.',
    ],
  },
  {
    title: 'RECOMPENSAS',
    href: '/admin/rewards',
    detail: 'Dinheiro, progressão, itens e outras recompensas em lote com prévia.',
    prefixes: ['wallet.', 'inventory.', 'progression.', 'batch.', 'reward.', 'economy.'],
    steps: [
      'Escolha os jogadores ou o filtro de público.',
      'Escolha o tipo de recompensa e a quantidade.',
      'Escreva um motivo claro.',
      'Gere a prévia e confira a amostra e a quantidade de alvos.',
      'Só então confirme a execução.',
    ],
  },
  {
    title: 'MUNDO E BATALHA',
    href: '/admin/players',
    detail: 'Diagnóstico e correções operacionais de encontro, batalha e estado do jogador.',
    prefixes: ['world.', 'encounter.', 'battle.'],
    steps: [
      'Abra o jogador afetado no Player 360.',
      'Confira encontro e batalha ativos antes de agir.',
      'Use as ações de suporte/correção apresentadas na ficha.',
      'Depois da correção, releia o estado e confira a atividade recente.',
    ],
  },
  {
    title: 'CONTEÚDO',
    href: '/admin/content',
    detail: 'Rascunho, validação e publicação das versões do conteúdo do RPG.',
    prefixes: ['content.'],
    steps: [
      'Escolha a versão.',
      'Para mudanças de catálogo, trabalhe numa versão em rascunho.',
      'Valide antes de publicar.',
      'Preencha o motivo administrativo sempre que a tela pedir.',
      'Se a operação exigir outro administrador, aguarde a aprovação em vez de tentar contornar.',
    ],
  },
  {
    title: 'AUDITORIA',
    href: '/admin/audit',
    detail: 'Veja quem fez o quê, quando, em qual alvo e com qual justificativa.',
    prefixes: ['audit.', 'admin_operation.'],
    steps: [
      'Use a busca por ação, administrador ou motivo.',
      'Filtre pelo estado quando investigar uma operação.',
      'Use a trilha para confirmar que uma ação realmente foi aplicada.',
    ],
  },
  {
    title: 'EQUIPE ADMINISTRATIVA',
    href: '/admin/team',
    detail: 'Adicionar administradores, Recepção e poderes individuais.',
    prefixes: ['admin.', 'admin_', 'community.'],
    ownerOnly: true,
    steps: [
      'Pesquise o treinador que entrará para a equipe.',
      'Adicione com um motivo.',
      'Marque somente os poderes necessários para a função.',
      'Use Recepção apenas para quem realmente atenderá fichas.',
      'Salve a alteração com justificativa.',
    ],
  },
];

const SECTIONS: readonly { value: GuideSection; label: string }[] = [
  { value: 'TODOS', label: 'Todas as áreas' },
  { value: 'ADM', label: 'Administração' },
  { value: 'RECEPÇÃO', label: 'Recepção' },
  { value: 'NARRAÇÃO', label: 'Narração' },
  { value: 'CONFIGURAÇÃO', label: 'Configuração e testes' },
  { value: 'JOGADOR', label: 'Comandos de jogador' },
];

/** O nome da seção (o mesmo do filtro), nunca a chave. */
export function sectionName(section: GuideCommand['section']): string {
  return SECTIONS.find((entry) => entry.value === section)?.label ?? 'Outros';
}

export const COPY_OK = 'Comando copiado.';
export const COPY_FAILED = 'Não deu para copiar; selecione o texto.';

function hasCapabilities(current: readonly string[], required: readonly string[] | undefined) {
  return required === undefined || required.every((capability) => current.includes(capability));
}

function matchesPrefixes(current: readonly string[], prefixes: readonly string[]) {
  return current.some((capability) => prefixes.some((prefix) => capability.startsWith(prefix)));
}

/** COPIAR: diz se deu certo (a falha deixa de ser silenciosa, decisão 10). */
export async function copyCommand(command: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(command);
    return true;
  } catch {
    // sem área de transferência (navegador restrito): o comando continua à vista para selecionar
    return false;
  }
}

/** O filtro de hoje: seção, "só os meus" por `hasCapabilities` e a busca no comando, nos textos e nos atalhos. */
export function guideCommands({
  capabilities,
  query,
  section,
  onlyMine,
}: {
  capabilities: readonly string[];
  query: string;
  section: GuideSection;
  onlyMine: boolean;
}): GuideCommand[] {
  const needle = query.trim().toLocaleLowerCase('pt-BR');
  return ALL_COMMANDS.filter((entry) => {
    if (section !== 'TODOS' && entry.section !== section) return false;
    if (onlyMine && entry.section !== 'JOGADOR' && !hasCapabilities(capabilities, entry.required)) {
      return false;
    }
    if (!needle) return true;
    return [
      entry.command,
      entry.title,
      entry.description,
      entry.note ?? '',
      ...(entry.aliases ?? []),
    ].some((value) => value.toLocaleLowerCase('pt-BR').includes(needle));
  });
}

/** Os módulos de hoje: por prefixo de capacidade; a Equipe só para o dono. */
export function guideModules({
  owner,
  capabilities,
}: {
  owner: boolean;
  capabilities: readonly string[];
}): GuideModule[] {
  return MODULES.filter((module) =>
    module.ownerOnly ? owner : matchesPrefixes(capabilities, module.prefixes),
  );
}

/* ── COMO COMEÇAR ────────────────────────────────────────────────────────── */

const START_STEPS: readonly { title: string; detail: string }[] = [
  { title: 'Entre pelo /hub', detail: 'Use o link pessoal enviado pelo bot.' },
  {
    title: 'Abra a Central do Professor',
    detail: 'Você só verá os módulos permitidos para sua conta.',
  },
  { title: 'Confira antes de aplicar', detail: 'A prévia, o alvo e o motivo devem fazer sentido.' },
  { title: 'Cheque a Auditoria', detail: 'Use o histórico para confirmar ações importantes.' },
];

export function GuideIntro({ powers }: { powers: number }) {
  return (
    <DeskPanel title="COMO COMEÇAR">
      <p className="pd-guide-kicker">
        <span className="pd-seal">
          <PlateText text="SEM CÓDIGO NEM ID" />
        </span>
        <span className="pd-hint">
          {powers === 1
            ? '1 poder administrativo ativo'
            : `${powers} poderes administrativos ativos`}
        </span>
      </p>
      <p className="pd-guide-text">
        Pesquise uma tarefa e siga o passo a passo. O manual mostra o que a sua conta pode usar
        agora.
      </p>
      <ol className="pd-guide-start">
        {START_STEPS.map((step, index) => (
          <li key={step.title} className="pd-guide-step">
            <span className="pd-guide-step-n" aria-hidden="true">
              <PlateText text={String(index + 1)} />
            </span>
            <span className="pd-guide-step-text">
              <strong>{step.title}</strong>
              <span className="pd-hint">{step.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </DeskPanel>
  );
}

/* ── COMO USAR O SITE ────────────────────────────────────────────────────── */

export function GuideModules({ modules }: { modules: readonly GuideModule[] }) {
  return (
    <DeskPanel
      title="COMO USAR O SITE"
      note={
        modules.length === 1
          ? '1 módulo disponível para você'
          : `${modules.length} módulos disponíveis para você`
      }
    >
      {modules.length === 0 ? (
        <p className="pd-empty">Nenhum módulo liberado para a sua conta ainda.</p>
      ) : (
        <ul className="pd-guide-modules">
          {modules.map((module) => (
            <li key={module.title} className="pd-guide-module">
              <h3 className="pd-guide-module-title">
                <PlateText text={module.title} />
              </h3>
              <p className="pd-guide-text">{module.detail}</p>
              <ol className="pd-guide-steps">
                {module.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {module.href ? (
                <a className="pd-btn pd-btn-go pd-guide-open" href={module.href}>
                  <PlateText text="ABRIR MÓDULO" />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </DeskPanel>
  );
}

/* ── COMANDOS DO BOT ─────────────────────────────────────────────────────── */

export type GuideCommandsProps = {
  commands: readonly GuideCommand[];
  capabilities: readonly string[];
  query: string;
  section: GuideSection;
  onlyMine: boolean;
  /** o último COPIAR: o resultado aparece no cartão daquele comando */
  copied: { command: string; ok: boolean } | null;
  onQuery(query: string): void;
  onSection(section: GuideSection): void;
  onOnlyMine(on: boolean): void;
  onCopy(command: string): void;
};

export function GuideCommands({
  commands,
  capabilities,
  query,
  section,
  onlyMine,
  copied,
  onQuery,
  onSection,
  onOnlyMine,
  onCopy,
}: GuideCommandsProps) {
  return (
    <DeskPanel
      title="COMANDOS DO BOT"
      note={
        commands.length === 1
          ? '1 comando neste filtro'
          : `${commands.length} comandos neste filtro`
      }
    >
      <div className="pd-guide-tools">
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="BUSCAR" />
          </span>
          <input
            className="pd-input"
            type="search"
            value={query}
            maxLength={80}
            placeholder="Dinheiro, ficha, batalha, inventário…"
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="SEÇÃO" />
          </span>
          <select
            className="pd-input"
            value={section}
            onChange={(event) => onSection(event.target.value as GuideSection)}
          >
            {SECTIONS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <label className="pd-batch-player pd-guide-mine">
          <input
            type="checkbox"
            checked={onlyMine}
            onChange={(event) => onOnlyMine(event.target.checked)}
          />
          <span className="pd-batch-player-text">
            <span className="pd-field-label">
              <PlateText text="SÓ OS MEUS" />
            </span>
            <span className="pd-batch-player-note">Só o que a sua conta pode usar</span>
          </span>
        </label>
      </div>

      {commands.length === 0 ? (
        <p className="pd-empty pd-guide-none">Nenhum comando com esse filtro.</p>
      ) : (
        <ul className="pd-guide-commands">
          {commands.map((entry) => {
            const allowed =
              entry.section === 'JOGADOR' || hasCapabilities(capabilities, entry.required);
            const result = copied?.command === entry.command ? copied : null;
            return (
              <li key={`${entry.section}:${entry.command}`} className="pd-guide-command">
                <div className="pd-guide-seals">
                  <span className="pd-seal">
                    <PlateText text={sectionName(entry.section).toLocaleUpperCase('pt-BR')} />
                  </span>
                  <span className="pd-seal" data-tone={allowed ? undefined : 'attention'}>
                    <PlateText text={allowed ? 'DISPONÍVEL' : 'SEM ACESSO'} />
                  </span>
                </div>
                <h3 className="pd-guide-command-title">{entry.title}</h3>
                <p className="pd-guide-text">{entry.description}</p>
                {entry.aliases?.length ? (
                  <p className="pd-hint pd-wrap">Também aceita: {entry.aliases.join(' · ')}</p>
                ) : null}
                {entry.note ? <p className="pd-hint pd-wrap">{entry.note}</p> : null}
                <div className="pd-guide-copy">
                  <code className="pd-guide-code">{entry.command}</code>
                  <button type="button" className="pd-btn" onClick={() => onCopy(entry.command)}>
                    <PlateText text="COPIAR" />
                  </button>
                </div>
                {result ? (
                  <p className="pd-guide-copied" data-tone={result.ok ? 'success' : 'error'}>
                    {result.ok ? COPY_OK : COPY_FAILED}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </DeskPanel>
  );
}

/* ── a página ────────────────────────────────────────────────────────────── */

/** Mora dentro da mesa para anunciar o COPIAR na região única dela. */
function GuideDesk({ owner, capabilities }: { owner: boolean; capabilities: readonly string[] }) {
  const announce = useDeskAnnounce();
  const [query, setQuery] = useState('');
  const [section, setSection] = useState<GuideSection>('TODOS');
  const [onlyMine, setOnlyMine] = useState(true);
  const [copied, setCopied] = useState<{ command: string; ok: boolean } | null>(null);

  const commands = guideCommands({ capabilities, query, section, onlyMine });
  const modules = guideModules({ owner, capabilities });

  const copy = async (command: string) => {
    const ok = await copyCommand(command);
    setCopied({ command, ok });
    announce(ok ? COPY_OK : COPY_FAILED);
  };

  return (
    <>
      <GuideIntro powers={capabilities.length} />
      <GuideModules modules={modules} />
      <GuideCommands
        commands={commands}
        capabilities={capabilities}
        query={query}
        section={section}
        onlyMine={onlyMine}
        copied={copied}
        onQuery={setQuery}
        onSection={setSection}
        onOnlyMine={setOnlyMine}
        onCopy={(command) => void copy(command)}
      />
      <DeskPanel title="REGRA SIMPLES" tone="attention">
        <p className="pd-guide-text">
          Se você não souber exatamente o que uma ação vai alterar, pare na prévia. Não precisa
          entender banco, código ou identificadores internos para administrar o RPG.
        </p>
      </DeskPanel>
    </>
  );
}

export function AdminGuidePage() {
  const { state: admin, trainerName } = useDeskAccess();

  return (
    <DeskGate state={admin} allowed={admin.status === 'admin'} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk module="guide" title="MANUAL" access={admin.admin} trainerName={trainerName}>
          <GuideDesk owner={admin.admin.owner} capabilities={admin.admin.capabilities} />
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
