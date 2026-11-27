import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlayerResults } from '../../features/admin/AdminPlayersPage';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { BattleTab } from './BattleTab';
import { InventoryTab } from './InventoryTab';
import { PlayerBackLink, PlayerHero, SheetPhrase } from './PlayerHero';
import { PlayerTabs } from './PlayerTabs';
import { PokemonTab } from './PokemonTab';
import { ProfileTab } from './ProfileTab';
import { EMPTY_PLAYER, FULL_PLAYER } from './player360Fixtures';
import { RepairTab } from './RepairTab';
import { WalletTab } from './WalletTab';

const pages = import.meta.glob(
  ['/src/features/admin/AdminPlayersPage.tsx', '/src/features/admin/AdminPlayerDetailPage.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const listPage = pages['/src/features/admin/AdminPlayersPage.tsx'] ?? '';
const detailPage = pages['/src/features/admin/AdminPlayerDetailPage.tsx'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ENUMS =
  /\b(ACTIVE|SUSPENDED|ARCHIVED|COMPLETED|PVE|PVP|TEAM|BOX|IN_PROGRESS|WALLET|INVENTORY|CAPTURE|ADMIN_ADJUSTMENT)\b/;

/** O texto que se vê (sem as marcas e sem os atributos). */
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

function sheet(player: AdminPlayer360) {
  return renderToStaticMarkup(
    <>
      <PlayerBackLink />
      <PlayerHero player={player} />
      <PlayerTabs
        player={player}
        panels={{
          perfil: <ProfileTab player={player} />,
          carteira: <WalletTab player={player}>{null}</WalletTab>,
          inventario: <InventoryTab player={player}>{null}</InventoryTab>,
          pokemon: <PokemonTab player={player}>{null}</PokemonTab>,
          batalha: <BattleTab player={player}>{null}</BattleTab>,
          reparos: <RepairTab>{null}</RepairTab>,
        }}
      />
    </>,
  );
}

describe('a ficha Player 360', () => {
  const html = sheet(FULL_PLAYER);

  it('volta para a lista no topo e o nome é o h1', () => {
    expect(html.indexOf('href="/admin/players"')).toBeLessThan(html.indexOf('<h1'));
    expect(html).toMatch(/<h1[^>]*>.*Aurora Vento.*<\/h1>/);
    expect(visible(html)).toContain('JOGADORES');
  });

  it('o herói: situação e os 4 quadros', () => {
    const text = visible(html);
    expect(text).toContain('Suspenso');
    for (const term of ['Nível', 'Local', 'Pokédex', 'Agora']) expect(text).toContain(term);
    expect(text).toContain('Rota 12');
    expect(text).toContain('Em batalha');
  });

  it('as 6 abas na ordem, Perfil aberta e as outras só escondidas', () => {
    const tabs = [...html.matchAll(/role="tab"[\s\S]*?<\/button>/g)].map((m) => visible(m[0]));
    expect(tabs).toHaveLength(6);
    const order = ['PERFIL', 'CARTEIRA', 'INVENTÁRIO', 'POKéMON', 'BATALHA', 'REPAROS'];
    for (const [index, tab] of tabs.entries()) expect(tab).toContain(order[index]);
    expect(tabs[2]).toContain('6');
    expect(tabs[3]).toContain('4');
    expect(tabs[4]).toContain('AO VIVO');
    expect(html.match(/role="tabpanel"/g)).toHaveLength(6);
    expect(html.match(/role="tabpanel"[^>]*hidden=""/g)).toHaveLength(5);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });

  it('Perfil: rótulos humanos, efeitos e atividade recente sem UUID nem sourceId', () => {
    const text = visible(html);
    for (const term of ['Treinador', 'Idioma', 'Região de origem', 'Cadastro', 'Concluído em']) {
      expect(text).toContain(term);
    }
    expect(text).toContain('Português do Brasil');
    expect(text).toContain('Kanto');
    expect(text).toContain('Bônus leve de XP');
    expect(text).toContain('Proteção de batalha');
    expect(text).not.toMatch(/Efeito desconhecido|Protecao/);
    expect(text).toContain('ATIVIDADE RECENTE');
    expect(text).toContain('Reembolso combinado');
    expect(text).toContain('Sem motivo registrado');
    expect(html).not.toMatch(UUID);
    for (const activity of FULL_PLAYER.recentActivity)
      expect(html).not.toContain(activity.sourceId);
  });

  it('nenhum número com zero à esquerda nem enum cru', () => {
    expect(html).not.toContain('#0');
    expect(html).not.toMatch(ENUMS);
    expect(visible(html)).toContain('Nº 1');
  });

  it('o selo da aba diz ao leitor de tela o que conta ("6 itens", "4 Pokémon")', () => {
    const badges = [
      ...html.matchAll(/<span class="pd-tab-badge">([\s\S]*?)<\/span><\/button>/g),
    ].map((m) => m[1] ?? '');
    expect(badges.some((b) => /<span class="pd-sr"> itens<\/span>/.test(b))).toBe(true);
    expect(badges.some((b) => /<span class="pd-sr"> Pokémon<\/span>/.test(b))).toBe(true);
  });

  it('o nome no topo da ficha é texto comum (não placa) e as notas dos quadros continuam no HTML', () => {
    const h1 = html.slice(html.indexOf('<h1'), html.indexOf('</h1>'));
    expect(h1).not.toContain('<span');
    expect(html).toContain('pd-stat-note');
  });

  it('ficha vazia: frases de vazio, sem selos nas abas', () => {
    const empty = sheet(EMPTY_PLAYER);
    const text = visible(empty);
    expect(text).toContain('Nenhum efeito ativo.');
    expect(text).toContain('Nenhuma atividade recente registrada.');
    expect(text).toContain('Nenhuma carteira registrada.');
    expect(text).toContain('Inventário vazio.');
    expect(text).toContain('Nenhum Pokémon nesta ficha.');
    expect(text).toContain('Nenhuma batalha agora.');
    expect(empty).not.toContain('AO VIVO');
    expect(empty).not.toContain('pd-tab-badge');
    expect(empty).not.toMatch(ENUMS);
  });

  it('caixa de frase dos estados da ficha', () => {
    const phrase = renderToStaticMarkup(<SheetPhrase text="Jogador não encontrado." />);
    expect(phrase).toContain('Jogador não encontrado.');
    expect(phrase).not.toContain('role="status"');
    expect(phrase).not.toContain('aria-live');
  });

  it('nada de role="status" nem aria-live dentro da ficha', () => {
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
  });
});

describe('lista: CARREGAR MAIS', () => {
  const results = (searchState: 'idle' | 'loading' | 'error') =>
    renderToStaticMarkup(
      <PlayerResults
        players={[]}
        searchState={searchState}
        nextCursor="x"
        onMore={() => undefined}
      />,
    );
  it('some enquanto a busca está em erro', () => {
    expect(results('error')).not.toContain('CARREGAR MAIS');
    expect(results('error')).toContain('Não foi possível consultar os jogadores.');
    expect(results('idle')).toContain('CARREGAR MAIS');
  });
});

describe('contrato das páginas de Jogadores', () => {
  it('a lista faz as mesmas buscas de hoje', () => {
    expect(listPage).toContain('searchAdminPlayers({ limit: 25 })');
    expect(listPage).toMatch(
      /searchAdminPlayers\(\{\s*query,\s*status,\s*cursor,\s*limit: 25,?\s*\}\)/,
    );
    expect(listPage).toContain("capabilities.includes('player.read')");
    expect(listPage).toContain('maxLength={80}');
    for (const value of [
      "value: ''",
      "value: 'ACTIVE'",
      "value: 'SUSPENDED'",
      "value: 'ARCHIVED'",
    ]) {
      expect(listPage).toContain(value);
    }
    expect(listPage).toContain('runSearch(true, nextCursor)');
  });

  it('a lista: textos pedidos e região única', () => {
    for (const text of [
      'ENCONTRAR JOGADOR',
      'NOME',
      'SITUAÇÃO',
      "'Todos'",
      "'Ativos'",
      "'Suspensos'",
      "'Arquivados'",
      'BUSCAR',
      'CARREGAR MAIS',
      'Nenhum jogador encontrado. Ajuste a busca ou a situação.',
      'Não foi possível consultar os jogadores. Nada foi alterado.',
      'jogadores na lista.',
      'useDeskAnnounce',
      'playerRow(',
    ]) {
      expect(listPage, text).toContain(text);
    }
  });

  it('a ficha anuncia só não achado, erro e sem nome (carregando não)', () => {
    expect(detailPage).toContain("announce={state !== 'loading'}");
    expect(detailPage).toContain(
      'title="FICHA INCONSISTENTE" text={NO_NAME} tone="error" announce',
    );
  });

  it('a ficha faz a mesma leitura de hoje e passa as capacidades às 5 peças (ajustes nas abas Carteira e Inventário)', () => {
    expect(detailPage).toContain('getAdminPlayer(playerId)');
    expect(detailPage).toContain('new AbortController()');
    expect(detailPage).toContain('controller.abort()');
    expect(detailPage).toContain("capabilities.includes('player.read')");
    const caps = "capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}";
    expect(detailPage.split(caps).length - 1).toBe(6);
    expect(detailPage.match(/<AdminPlayerAdjustments/g)).toHaveLength(2);
    expect(detailPage).toContain("kinds={['PROGRESSION', 'WALLET']}");
    expect(detailPage).toContain("kinds={['INVENTORY']}");
    for (const piece of [
      '<AdminPlayerAdjustments',
      '<AdminPokemonOperations',
      '<AdminPokemonGrantAndEffects',
      '<AdminRepairOperations',
      '<AdminBattleCorrection',
    ]) {
      expect(detailPage).toContain(piece);
    }
    // 6 onApplied + o TENTAR DE NOVO da recarga que falhou (portão r1; no r2 ele espera a resposta: ATUALIZANDO…)
    expect(detailPage.match(/void loadPlayer\(\);/g)).toHaveLength(6);
    expect(detailPage).toMatch(/void loadPlayer\(\)\.finally\(\(\) => \{[^}]*setRetrying\(false\)/);
    expect(detailPage).toContain('<PlayerTabs');
  });

  it('nenhuma das duas usa CSS antigo nem o gatilho do menu do Hub', () => {
    for (const source of [listPage, detailPage]) {
      expect(source).not.toMatch(/import '\.\/admin-[^']*\.css'/);
      expect(source).not.toContain('HubMenuTrigger');
      expect(source).not.toContain('role="status"');
      expect(source).not.toContain('aria-live');
    }
  });

  it('a aba fica só em useState (não vai ao endereço)', () => {
    const tabs =
      (
        import.meta.glob('/src/professor/player360/PlayerTabs.tsx', {
          query: '?raw',
          import: 'default',
          eager: true,
        }) as Record<string, string>
      )['/src/professor/player360/PlayerTabs.tsx'] ?? '';
    expect(tabs).toContain('useState');
    expect(tabs).not.toMatch(/location|history|navigate|searchParams/);
  });
});

describe('admin.css — jogadores e ficha', () => {
  const css =
    (
      import.meta.glob('/src/professor/admin.css', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>
    )['/src/professor/admin.css'] ?? '';
  const body = (selector: string) => {
    const at = css.indexOf(`\n${selector} {`);
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
  };

  it('o nome do herói é Atkinson 700 (portão r1: nada de Press Start com minúsculas) e quebra em qualquer ponto', () => {
    const hero = body('.pd-hero-name');
    expect(hero).toContain('var(--font-work)');
    expect(hero).toContain('font-weight: 700');
    expect(hero).toContain('overflow-wrap: anywhere');
  });

  it('celular: os 4 quadros em 2 colunas, baixos e sem a nota', () => {
    const phone = css.slice(css.indexOf('/* ── celular (< 900px): jogadores e ficha'));
    expect(phone).toMatch(
      /\.pd-hero-stats \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);[^}]*gap: 8px/,
    );
    expect(phone).toMatch(/\.pd-stat \{[^}]*padding: 8px 10px/);
    expect(phone).toMatch(/\.pd-stat-note \{[^}]*display: none/);
  });

  it('as seções novas estão comentadas e a lista vira cartão no celular', () => {
    expect(css).toContain('/* ── jogadores (/admin/players)');
    expect(css).toContain('/* ── ficha do jogador (Player 360)');
    const phone = css.slice(css.lastIndexOf('@media (max-width: 899px)'));
    expect(phone).toContain('.pd-rows-head');
    expect(phone).toMatch(/\.pd-row \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  });
});
